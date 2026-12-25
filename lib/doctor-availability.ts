import { SLOT_CHOICES, minutesOf, type ClinicDay } from "./mock-data";

export type DoctorAvailability = { days: ClinicDay[]; slotMinutes: number };

/** Weekly daytime windows only. Overnight shifts and multiple windows are not supported. */
export function availabilityError(value: DoctorAvailability): string | null {
  if (
    !Array.isArray(value.days) ||
    value.days.length !== 7 ||
    !SLOT_CHOICES.some((n) => n === value.slotMinutes)
  )
    return "Choisissez une semaine et une durée de rendez-vous valides.";
  for (const day of value.days) {
    if (
      typeof day.on !== "boolean" ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(day.open) ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(day.close)
    )
      return "Saisissez des heures de début et de fin valides pour chaque jour.";
    if (day.on && minutesOf(day.open) >= minutesOf(day.close))
      return "L’heure de fermeture doit suivre l’heure d’ouverture chaque jour ; les horaires de nuit ne sont pas pris en charge.";
    if (
      day.on &&
      minutesOf(day.close) - minutesOf(day.open) < value.slotMinutes
    )
      return "La durée d’ouverture de chaque jour doit permettre au moins un rendez-vous."
  }
  return null;
}
