import { minutesOf } from './mock-data';

export type DoctorAbsence = {
  id: string;
  doctorId: string;
  startDate: string;
  endDate: string;
  allDay: boolean;
  startTime?: string;
  endTime?: string;
  reason: 'leave' | 'training' | 'other' | 'unspecified';
  status: 'active' | 'cancelled';
};

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}` === value;
}
const validTime = (value: string | undefined) => !!value && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
export function absenceError(value: DoctorAbsence): string | null {
  if (!value.id || !value.doctorId || !validDate(value.startDate) || !validDate(value.endDate) || value.startDate > value.endDate) return 'Choisissez une période valide : la fin ne peut pas précéder le début.';
  if (typeof value.allDay !== 'boolean' || !['leave','training','other','unspecified'].includes(value.reason) || !['active','cancelled'].includes(value.status)) return 'Renseignez une indisponibilité valide.';
  if (!value.allDay && (!validTime(value.startTime) || !validTime(value.endTime) || minutesOf(value.startTime!) >= minutesOf(value.endTime!))) return 'Choisissez des heures valides : la fin doit suivre le début.';
  return null;
}
/** Inclusive calendar dates; partial-day intervals repeat each day and end exclusively. */
export function absenceOverlaps(absence: DoctorAbsence, date: string, time: string, duration: number): boolean {
  if (absence.status !== 'active' || date < absence.startDate || date > absence.endDate || !Number.isFinite(duration) || duration <= 0) return false;
  if (absence.allDay) return true;
  const start = minutesOf(time);
  return start < minutesOf(absence.endTime!) && minutesOf(absence.startTime!) < start + duration;
}
export function doctorUnavailable(absences: DoctorAbsence[] | undefined, doctorId: string, date: string, time: string, duration = 1): boolean {
  return !!absences?.some(item => item.doctorId === doctorId && absenceOverlaps(item, date, time, duration));
}
export function absencesOverlap(a: DoctorAbsence, b: DoctorAbsence): boolean {
  if (a.doctorId !== b.doctorId || a.status !== 'active' || b.status !== 'active' || a.endDate < b.startDate || b.endDate < a.startDate) return false;
  return a.allDay || b.allDay || (minutesOf(a.startTime!) < minutesOf(b.endTime!) && minutesOf(b.startTime!) < minutesOf(a.endTime!));
}
