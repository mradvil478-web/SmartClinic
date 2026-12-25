"use client";
import { SearchSelect } from "./SearchSelect";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useDashboard } from '@/lib/dashboard-context';
import { absenceError, absenceOverlaps, absencesOverlap, type DoctorAbsence } from '@/lib/doctor-absence';
import { doctorSchedule, resolveAgendaSlot } from '@/lib/agenda-slots';
import { localAgendaStamp } from '@/lib/record-appointment';
import { DatePicker } from './DatePicker';

const REASONS: Record<DoctorAbsence['reason'], string> = { unspecified: 'Non renseigné', leave: 'Congé', training: 'Formation médicale', other: 'Autre indisponibilité' };
const FIELD = 'clinical-touch min-h-[40px] w-full rounded-[8px] border border-[#75808f] bg-white px-3 py-2 text-[16px] text-[#232c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] sm:text-[14px]';
const displayDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

export function DoctorAbsences({ doctorId }: { doctorId: string }) {
  const { state, dispatch, can } = useDashboard();
  const today = localAgendaStamp().slice(0, 10);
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
  };
  return <section aria-label="Absences et indisponibilités" className="rounded-[10px] bg-[#f7f9fb] p-3 sm:p-4">
    <h3 className="font-text text-[14px] font-semibold text-[#050515]">Absences et indisponibilités</h3>
    <p className="mt-1 text-[13px] leading-[1.5] text-[#59626e]">Congés, formations ou autres indisponibilités. Données de démonstration en session uniquement ; aucune notification n’est envoyée. Les motifs restent dans votre profil et ne sont pas affichés dans l’Agenda ou la salle d’attente.</p>
    {!can('schedule.view') && <p className="mt-2 text-[13px] text-[#805827]">L’autorisation de consulter l’Agenda est nécessaire pour vérifier les rendez-vous concernés avant l’enregistrement.</p>}
    <form onSubmit={add} className="mt-3 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label htmlFor="absence-start" className="mb-1 block text-[12px] font-semibold text-[#344054]">Du *</label><DatePicker id="absence-start" label="date de début d’indisponibilité" value={startDate} onChange={value => { setStartDate(value); if (endDate < value) setEndDate(value); setMessage(''); }} min={today} max="2100-12-31" required /></div>
        <div><label htmlFor="absence-end" className="mb-1 block text-[12px] font-semibold text-[#344054]">Au * · inclus</label><DatePicker id="absence-end" label="date de fin d’indisponibilité" value={endDate} onChange={value => { setEndDate(value); setMessage(''); }} min={startDate || today} max="2100-12-31" required /></div>
      </div>
      <label className="flex min-h-[40px] items-center gap-2 text-[13px] font-semibold text-[#232c44]"><input type="checkbox" checked={allDay} onChange={event => { setAllDay(event.target.checked); setMessage(''); }} className="size-4 accent-[#232c44]" /> Journée entière</label>
      {!allDay && <><div className="grid gap-3 sm:grid-cols-2"><label className="text-[12px] font-semibold text-[#344054]">De *<input aria-label="Heure de début de l’indisponibilité" type="time" value={startTime} onChange={event => { setStartTime(event.target.value); setMessage(''); }} className={`${FIELD} mt-1`} required /></label><label className="text-[12px] font-semibold text-[#344054]">À *<input aria-label="Heure de fin de l’indisponibilité" type="time" value={endTime} onChange={event => { setEndTime(event.target.value); setMessage(''); }} className={`${FIELD} mt-1`} required /></label></div><p className="text-[12px] leading-[1.45] text-[#59626e]">Cette même plage horaire s’applique chaque jour de la période, fin exclue. Les horaires de nuit ne sont pas pris en charge.</p></>}
      <label className="block text-[12px] font-semibold text-[#344054]">Motif facultatif<SearchSelect aria-label="Motif de l’indisponibilité" value={reason} onChange={event => { setReason(event.target.value as DoctorAbsence['reason']); setMessage(''); }} className={`${FIELD} mt-1`}>{Object.entries(REASONS).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</SearchSelect></label>
      {error ? <p role="status" className="text-[13px] text-[#9b1c1c]">{error}</p> : can('schedule.view') && <p role="status" className="rounded-lg bg-[#fff8e9] p-3 text-[13px] leading-[1.45] text-[#705018]"><strong>{affected} rendez-vous concerné{affected === 1 ? '' : 's'}.</strong> Ils resteront réservés et seront signalés à vérifier. Aucun déplacement ni annulation automatique.</p>}
      <Button type="submit" size={null} disabled={!!error || !can('schedule.view')} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white disabled:opacity-40">Enregistrer l’indisponibilité</Button>
      {message && <p role="status" className="text-[13px] text-[#315610]">{message}</p>}
    </form>
    <h4 className="mt-4 text-[12px] font-semibold uppercase tracking-wide text-[#59626e]">Mes indisponibilités</h4>
    {!own.length ? <p className="mt-2 text-[13px] text-[#59626e]">Aucune indisponibilité enregistrée dans cette session.</p> : <ul className="mt-2 space-y-2">{own.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 text-[13px] text-[#232c44]"><div><p className="font-semibold">{displayDate(item.startDate)}{item.endDate !== item.startDate ? ` – ${displayDate(item.endDate)}` : ''} · {item.allDay ? 'Journée entière' : `${item.startTime}–${item.endTime} chaque jour`}</p><p className="mt-1 text-[12px] text-[#59626e]">{REASONS[item.reason]} · {item.status === 'active' ? 'Enregistrée' : 'Annulée'}</p></div>{item.status === 'active' && <Button type="button" variant="outline" size={null} onClick={() => { dispatch({ type: 'doctorAbsenceCancel', id: item.id }); setMessage('Indisponibilité annulée pour cette session.'); }} className="clinical-touch min-h-[40px] rounded-full border-[#cbd5e1] bg-white px-3 text-[13px] font-semibold text-[#232c44]" aria-label={`Annuler l’indisponibilité du ${displayDate(item.startDate)}`}>Annuler l’indisponibilité</Button>}</li>)}</ul>}
  </section>;
}
