"use client";
import { SearchSelect } from "./SearchSelect";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useDashboard } from '@/lib/dashboard-context';
import { absenceError, absenceOverlaps, absencesOverlap, type DoctorAbsence } from '@/lib/doctor-absence';
import { doctorSchedule, resolveAgendaSlot } from '@/lib/agenda-slots';
import { localAgendaStamp } from '@/lib/record-appointment';
import { DatePicker } from './DatePicker';
import { Modal } from './Modal';
import { PILL_BASE, PILL_TONE } from "@/components/ui/pill";

const REASONS: Record<DoctorAbsence['reason'], string> = { unspecified: 'Non renseigné', leave: 'Congé', training: 'Formation médicale', other: 'Autre indisponibilité' };
const FIELD = 'clinical-touch min-h-[40px] w-full rounded-field border border-input bg-white px-3 py-2 text-[16px] text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-body';
const displayDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

export function DoctorAbsences({ doctorId }: { doctorId: string }) {
  const { state, dispatch, can } = useDashboard();
  const today = localAgendaStamp().slice(0, 10);
  const [open, setOpen] = useState(false);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('12:00');
  const [reason, setReason] = useState<DoctorAbsence['reason']>('unspecified');
  const [message, setMessage] = useState('');
  const actor = state.members.find(item => item.id === state.signedInId);
  const editable = actor?.id === doctorId && actor.role === 'doctor' && !actor.archived;
  // Motifs are only presented in the doctor's own profile; the board receives only availability.
  if (!editable) return null;
  const draft: DoctorAbsence = { id: 'draft', doctorId, startDate, endDate, allDay, ...(allDay ? {} : { startTime, endTime }), reason, status: 'active' };
  const error = absenceError(draft) || (startDate < today ? 'La date de début ne peut pas être passée.' : null) || (state.doctorAbsences.some(item => absencesOverlap(item, draft)) ? 'Cette période chevauche une indisponibilité déjà enregistrée.' : null);
  const affected = !error && can('schedule.view') ? state.scheduleBookings.filter(booking => {
    const slot = resolveAgendaSlot(booking.slotId);
    return booking.doctorId === doctorId && slot && absenceOverlaps(draft, slot.date, slot.time, booking.durationMinutes ?? doctorSchedule(state, doctorId).slotMinutes);
  }).length : 0;
  const own = state.doctorAbsences.filter(item => item.doctorId === doctorId).slice().sort((a,b) => b.startDate.localeCompare(a.startDate));
  const add = (event: React.FormEvent) => {
    event.preventDefault();
    if (error || !can('schedule.view')) return;
    dispatch({ type: 'doctorAbsenceAdd', absence: { ...draft, id: crypto.randomUUID() } });
    setMessage('Indisponibilité enregistrée pour cette session. Les rendez-vous existants ne sont ni annulés ni déplacés.');
    setOpen(false);
  };

  return <section aria-label="Absences et indisponibilités" className="rounded-card bg-[#f7f9fb] p-3 sm:p-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <h3 className="font-text text-body font-semibold text-[#050515]">Absences et indisponibilités</h3>
      <Button type="button" variant={null} size={null} onClick={() => { setOpen(true); setMessage(''); }} className="clinical-touch min-h-[40px] rounded-full bg-primary px-4 text-label font-semibold text-white hover:bg-[#34425f]">Déclarer une indisponibilité</Button>
    </div>
    <p className="mt-1 text-label leading-[1.5] text-ink-soft">Congés, formations ou autres indisponibilités. Données de démonstration en session uniquement ; aucune notification n’est envoyée. Les motifs restent dans votre profil et ne sont pas affichés dans l’Agenda ou la salle d’attente.</p>
    {message && <p role="status" className="mt-2 text-label text-success-ink">{message}</p>}
    <h4 className="mt-4 text-meta font-semibold uppercase tracking-wide text-ink-soft">Mes indisponibilités</h4>
    {!own.length
      ? <p className="mt-2 text-label text-ink-soft">Aucune indisponibilité enregistrée dans cette session.</p>
      : <ul className="mt-2 space-y-2">{own.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-field bg-white p-3 text-label text-navy">
          <div>
            <p className="font-semibold">{displayDate(item.startDate)}{item.endDate !== item.startDate ? ` – ${displayDate(item.endDate)}` : ''} · {item.allDay ? 'Journée entière' : `${item.startTime}–${item.endTime} chaque jour`}</p>
            <p className="mt-1 text-meta text-ink-soft">{REASONS[item.reason]} · {item.status === 'active' ? 'Enregistrée' : 'Annulée'}</p>
          </div>
          {item.status === 'active' && <Button type="button" variant="outline" size={null} onClick={() => { dispatch({ type: 'doctorAbsenceCancel', id: item.id }); setMessage('Indisponibilité annulée pour cette session.'); }} className="clinical-touch min-h-[40px] rounded-full border-[#cbd5e1] bg-white px-3 text-label font-semibold text-navy" aria-label={`Annuler l’indisponibilité du ${displayDate(item.startDate)}`}>Annuler l’indisponibilité</Button>}
        </li>)}</ul>}

    <Modal
      open={open}
      draft
      onClose={() => setOpen(false)}
      onSubmit={add}
      labelledBy="absence-form-title"
      title="Déclarer une indisponibilité"
      subtitle="Les champs marqués d’un astérisque sont obligatoires."
      footer={<div className="ml-auto flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        <Button type="button" variant={null} size={null} onClick={() => setOpen(false)} className="clinical-touch min-h-[40px] w-full rounded-full bg-secondary px-4 text-label font-semibold text-[#34415a] hover:bg-secondary-hover sm:w-auto">Annuler</Button>
        <Button type="submit" size={null} disabled={!!error || !can('schedule.view')} className={`${PILL_BASE} ${PILL_TONE.primary} min-h-[40px] w-full px-4 text-label disabled:opacity-40 sm:w-auto`}>Enregistrer l’indisponibilité</Button>
      </div>}
    >
      <div className="space-y-3 px-5 py-4">
        {!can('schedule.view') && <p className="text-label text-[#805827]">L’autorisation de consulter l’Agenda est nécessaire pour vérifier les rendez-vous concernés avant l’enregistrement.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="absence-start" className="mb-1 block text-meta font-semibold text-[#344054]">Du *</label><DatePicker id="absence-start" label="date de début d’indisponibilité" value={startDate} onChange={value => { setStartDate(value); if (endDate < value) setEndDate(value); setMessage(''); }} min={today} max="2100-12-31" required /></div>
          <div><label htmlFor="absence-end" className="mb-1 block text-meta font-semibold text-[#344054]">Au * · inclus</label><DatePicker id="absence-end" label="date de fin d’indisponibilité" value={endDate} onChange={value => { setEndDate(value); setMessage(''); }} min={startDate || today} max="2100-12-31" required /></div>
        </div>
        <label className="flex min-h-[40px] items-center gap-2 text-label font-semibold text-navy"><input type="checkbox" checked={allDay} onChange={event => { setAllDay(event.target.checked); setMessage(''); }} className="size-4 accent-navy" /> Journée entière</label>
        {!allDay && <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-meta font-semibold text-[#344054]">De *<input aria-label="Heure de début de l’indisponibilité" type="time" value={startTime} onChange={event => { setStartTime(event.target.value); setMessage(''); }} className={`${FIELD} mt-1`} required /></label>
            <label className="text-meta font-semibold text-[#344054]">À *<input aria-label="Heure de fin de l’indisponibilité" type="time" value={endTime} onChange={event => { setEndTime(event.target.value); setMessage(''); }} className={`${FIELD} mt-1`} required /></label>
          </div>
          <p className="text-meta leading-[1.45] text-ink-soft">Cette même plage horaire s’applique chaque jour de la période, fin exclue. Les horaires de nuit ne sont pas pris en charge.</p>
        </>}
        <label className="block text-meta font-semibold text-[#344054]">Motif facultatif<SearchSelect aria-label="Motif de l’indisponibilité" value={reason} onChange={event => { setReason(event.target.value as DoctorAbsence['reason']); setMessage(''); }} className={`${FIELD} mt-1`}>{Object.entries(REASONS).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</SearchSelect></label>
        {error
          ? <p role="status" className="text-label text-destructive">{error}</p>
          : can('schedule.view') && <p role="status" className="rounded-field bg-[#fff8e9] p-3 text-label leading-[1.45] text-[#705018]"><strong>{affected} rendez-vous concerné{affected === 1 ? '' : 's'}.</strong> Ils resteront réservés et seront signalés à vérifier. Aucun déplacement ni annulation automatique.</p>}
      </div>
    </Modal>
  </section>;
}
