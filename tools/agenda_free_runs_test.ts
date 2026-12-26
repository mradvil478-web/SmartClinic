import assert from 'node:assert/strict';
import { dayListItems, isSummarisedRun, MAX_RUN_GAP_MINUTES, RUN_SUMMARY_THRESHOLD } from '../lib/agenda-free-runs';
import type { ScheduleSlot } from '../lib/mock-data';

/**
 * Les plages libres de la vue Jour : trente lignes « Créneau libre » doivent devenir quelques
 * plages, sans perdre une seule heure réservable ni résumer par-dessus un trou.
 */

const slot = (time: string, doctorId = 'm-1'): ScheduleSlot => ({
  id: `s-${doctorId}-${time}`,
  date: '2026-12-10',
  time,
  doctorId,
});

const build = (
  slots: ScheduleSlot[],
  options: { booked?: string[]; unbookable?: string[]; doctor?: Record<string, string> } = {},
) => {
  const booked = new Set(options.booked ?? []);
  const unbookable = new Set(options.unbookable ?? []);
  return dayListItems(
    slots,
    'morning',
    (item) => booked.has(item.id),
    (item) => !unbookable.has(item.id),
    (item) => options.doctor?.[item.id] ?? item.doctorId,
  );
};

const quarterHours = (from: string, count: number) => {
  const [hours, minutes] = from.split(':').map(Number);
  return Array.from({ length: count }, (_, index) => {
    const total = hours * 60 + minutes + index * 15;
    return slot(`${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`);
  });
};

/** 1. Une matinée entièrement libre tient en une seule plage, chaque heure conservée. */
const morning = quarterHours('08:00', 16);
const freeMorning = build(morning);
assert.equal(freeMorning.length, 1, 'une matinée libre = une plage');
assert.equal(freeMorning[0].kind, 'run');
assert.equal(freeMorning[0].kind === 'run' && freeMorning[0].run.slots.length, 16, 'les 16 heures restent dans la plage');
assert.equal(freeMorning[0].kind === 'run' && freeMorning[0].run.slots[15].time, '11:45', 'la dernière heure est conservée');
assert.ok(freeMorning[0].kind === 'run' && isSummarisedRun(freeMorning[0].run), 'la plage est résumée');

/** 2. Un rendez-vous coupe la plage : avant, le rendez-vous, après. */
const cut = build(morning, { booked: ['s-m-1-10:00', 's-m-1-10:15'] });
assert.deepEqual(
  cut.map((item) => (item.kind === 'slot' ? item.slot.time : `plage:${item.run.slots.length}`)),
  ['plage:8', '10:00', '10:15', 'plage:6'],
  'le rendez-vous reste une ligne, la plage se coupe autour',
);

/** 3. Deux créneaux libres ne méritent pas un résumé : la ligne ordinaire reste plus claire. */
const pair = build(quarterHours('08:00', 2));
assert.equal(pair.length, 1);
assert.equal(pair[0].kind === 'run' && isSummarisedRun(pair[0].run), false, 'deux créneaux : pas de résumé');
assert.equal(RUN_SUMMARY_THRESHOLD, 3);

/** 4. Une cadence de 30 minutes reste une plage ; au-delà, une nouvelle plage s'ouvre. */
const halfHourly = build([slot('09:00'), slot('09:30')]);
assert.equal(halfHourly.length, 1, 'deux créneaux à 30 minutes forment une plage');
const gap = build([slot('09:00'), slot('09:15'), slot('10:00'), slot('10:15'), slot('10:30')]);
assert.deepEqual(
  gap.map((item) => (item.kind === 'run' ? item.run.slots.length : 0)),
  [2, 3],
  'un trou de 45 minutes coupe la plage',
);
assert.equal(MAX_RUN_GAP_MINUTES, 30);

/** 5. Deux médecins ne partagent jamais une plage. */
const twoDoctors = build(
  [slot('09:00', 'm-1'), slot('09:15', 'm-1'), slot('09:30', 'm-2'), slot('09:45', 'm-2'), slot('10:00', 'm-2')],
  { doctor: {} },
);
assert.equal(twoDoctors.length, 2, 'un changement de médecin coupe la plage');
assert.deepEqual(
  twoDoctors.map((item) => (item.kind === 'run' ? `${item.run.slots.length}:${item.run.slots[0].doctorId}` : 'ligne')),
  ['2:m-1', '3:m-2'],
);

/** 6. Un créneau libre non proposable n'est pas résumé par-dessus : il ferme la plage. */
const hole = build(quarterHours('09:00', 6), { unbookable: ['s-m-1-09:30'] });
assert.deepEqual(
  hole.map((item) => (item.kind === 'run' ? item.run.slots.length : 0)),
  [2, 3],
  'le créneau hors horaires coupe la plage au lieu d’être absorbé',
);
assert.equal(
  hole.flatMap((item) => (item.kind === 'run' ? item.run.slots : [])).some((item) => item.time === '09:30'),
  false,
  'le créneau non proposable n’est jamais dans une plage',
);

/** 7. Les clés de plage sont stables, préfixées par la période. */
assert.match(String(freeMorning[0].kind === 'run' && freeMorning[0].run.key), /^morning:s-m-1-08:00$/);
assert.equal(build(quarterHours('08:00', 3), { booked: ['s-m-1-08:00', 's-m-1-08:15', 's-m-1-08:30'] })
  .every((item) => item.kind === 'slot'), true, 'un jour plein ne produit aucune plage');
assert.deepEqual(build([]), [], 'une période vide reste vide');

console.log('OK plages libres : une plage par suite contiguë, rendez-vous et trous respectés, chaque heure conservée');
