import { resolveAgendaSlot, withinDoctorHours, type AgendaSettings } from "./agenda-slots";
import { minutesOf, weekdayIndex, type ClinicHours, type ScheduleSlot } from "./mock-data";

type Booking = { slotId: string; patientId: string; doctorId: string; durationMinutes?: number };

/** Date et heure locales, sans conversion UTC. */
export function localAgendaStamp(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}
export function slotIsFuture(slot: ScheduleSlot, now = localAgendaStamp()): boolean {
  return `${slot.date} ${slot.time}` >= now;
}

/** Validation commune des créneaux de démonstration (fin exclusive). */
export function recordSlotAvailable(
  slot: ScheduleSlot,
  patientId: string,
  bookings: Booking[],
  hours: ClinicHours,
  duration: number,
  doctorId = slot.doctorId,
  excludeSlotId?: string,
  now = localAgendaStamp(),
  settings?: AgendaSettings,
): boolean {
  if (settings && !withinDoctorHours(slot, doctorId, duration, settings)) return false;
  const day = hours.days[weekdayIndex(slot.date)];
  const start = minutesOf(slot.time);
  if (!slotIsFuture(slot, now) || !day?.on || !Number.isFinite(duration) || duration <= 0 || start < minutesOf(day.open) || start + duration > minutesOf(day.close)) return false;
  return !bookings.some((booking) => {
    if (booking.slotId === excludeSlotId) return false;
    if (booking.slotId === slot.id) return true;
    const other = resolveAgendaSlot(booking.slotId);
    if (!other || other.date !== slot.date || (booking.doctorId !== doctorId && booking.patientId !== patientId)) return false;
    const otherStart = minutesOf(other.time);
    return start < otherStart + (booking.durationMinutes ?? duration) && otherStart < start + duration;
  });
}

/** Libellé dérivé des réservations futures selon l'horloge locale réelle. */
export function nextAppointmentLabel(patientId: string, bookings: Booking[], stamp = localAgendaStamp()): string {
  const next = bookings.filter(item => item.patientId === patientId).flatMap(item => {
    const slot = resolveAgendaSlot(item.slotId);
    return slot && `${slot.date} ${slot.time}` >= stamp ? [slot] : [];
  }).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))[0];
  return next ? new Date(`${next.date}T00:00:00`).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" }) : "Non planifié";
}
