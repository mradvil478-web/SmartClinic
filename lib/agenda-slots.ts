import { dashboard, clockOf, minutesOf, weekdayIndex, type ClinicHours, type Member, type ScheduleSlot } from './mock-data';
import { doctorUnavailable, type DoctorAbsence } from './doctor-absence';
import type { DoctorAvailability } from './doctor-availability';

export type AgendaSettings = { hours: ClinicHours; slotMinutes: number; doctorAvailability: Record<string, DoctorAvailability>; doctorAbsences?: DoctorAbsence[]; members: Member[] };

/** IDs are deterministic and independent of subsequent changes to working hours. */
export function resolveAgendaSlot(id: string): ScheduleSlot | undefined {
  const historical = dashboard.schedule.slots.find(slot => slot.id === id);
  if (historical) return historical;
  const match = /^g~(\d{4}-\d{2}-\d{2})~([01]\d|2[0-3])([0-5]\d)~([^~]+)$/.exec(id);
  if (!match) return undefined;
  let doctorId: string; try { doctorId = decodeURIComponent(match[4]); } catch { return undefined; }
  const parsed = new Date(`${match[1]}T12:00:00`);
  if (Number.isNaN(parsed.getTime()) || `${parsed.getFullYear()}-${String(parsed.getMonth()+1).padStart(2,'0')}-${String(parsed.getDate()).padStart(2,'0')}` !== match[1] || !doctorId) return undefined;
  return { id, date: match[1], time: `${match[2]}:${match[3]}`, doctorId };
}
export function doctorSchedule(settings: AgendaSettings, doctorId: string): DoctorAvailability {
  return settings.doctorAvailability[doctorId] ?? { days: settings.hours.days, slotMinutes: settings.slotMinutes };
}
export function addDays(date: string, amount: number): string {
  const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate()+amount);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
export function generateAgendaSlots(date: string, settings: AgendaSettings): ScheduleSlot[] {
  const index = weekdayIndex(date), clinic = settings.hours.days[index];
  if (!clinic?.on) return [];
  return settings.members.filter(m => m.role === 'doctor' && !m.archived).flatMap(doctor => {
    const pref = doctorSchedule(settings, doctor.id), day = pref.days[index], duration = pref.slotMinutes;
    if (!day?.on || !Number.isInteger(duration) || duration <= 0) return [];
    const start = Math.max(minutesOf(clinic.open), minutesOf(day.open));
    const end = Math.min(minutesOf(clinic.close), minutesOf(day.close));
    const result: ScheduleSlot[] = [];
    for (let at = start; at + duration <= end; at += duration) {
      const time = clockOf(at);
      if (doctorUnavailable(settings.doctorAbsences, doctor.id, date, time, duration)) continue;
      result.push({ id: `g~${date}~${time.replace(':','')}~${encodeURIComponent(doctor.id)}`, date, time, doctorId: doctor.id });
    }
    return result;
  });
}
/** Existing reservations remain visible even if their original slots no longer match settings. */
export function agendaSlotsForDates(dates: string[], settings: AgendaSettings, bookings: {slotId:string}[]): ScheduleSlot[] {
  const dateSet = new Set(dates);
  const reserved = bookings.flatMap(booking => { const slot = resolveAgendaSlot(booking.slotId); return slot && dateSet.has(slot.date) ? [slot] : []; });
  const ids = new Set(reserved.map(slot => slot.id));
  const generated = dates.flatMap(date => generateAgendaSlots(date, settings)).filter(slot => !ids.has(slot.id));
  return [...reserved, ...generated].sort((a,b) => `${a.date} ${a.time} ${a.doctorId}`.localeCompare(`${b.date} ${b.time} ${b.doctorId}`));
}

export function withinDoctorHours(slot: ScheduleSlot, doctorId: string, duration: number, settings: AgendaSettings): boolean {
  const doctor = settings.members.find(item => item.id === doctorId && item.role === 'doctor' && !item.archived);
  if (!doctor) return false;
  const index = weekdayIndex(slot.date), clinic = settings.hours.days[index], day = doctorSchedule(settings, doctorId).days[index];
  const start = minutesOf(slot.time);
  return !doctorUnavailable(settings.doctorAbsences, doctorId, slot.date, slot.time, duration) && !!clinic?.on && !!day?.on && start >= Math.max(minutesOf(clinic.open), minutesOf(day.open)) && start + duration <= Math.min(minutesOf(clinic.close), minutesOf(day.close));
}
