import { fileOf, type Patient } from "@/lib/mock-data";

/** Local calendar date, independent of the fixed dates used for the demo agenda. */
export function localCalendarDay(now = new Date()): string {
  return `${String(now.getFullYear()).padStart(4, "0")}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function parts(day: string): { year: number; month: number; date: number; utc: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith("0000-")) return null;
  const parsed = new Date(`${day}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) return null;
  return { year: parsed.getUTCFullYear(), month: parsed.getUTCMonth() + 1, date: parsed.getUTCDate(), utc: parsed.getTime() };
}

/** Completed calendar months and elapsed calendar days, never age a future or invalid birth. */
export function ageAt(born: string, day: string): { days: number; months: number; years: number } | null {
  const start = parts(born), end = parts(day);
  if (!start || !end || start.utc > end.utc) return null;
  const months = (end.year - start.year) * 12 + end.month - start.month - (end.date < start.date ? 1 : 0);
  return { days: (end.utc - start.utc) / 86400000, months, years: Math.floor(months / 12) };
}

/** Days before one completed month, months before two years, then completed years. */
export function patientAgeLabel(patient: Patient, day = localCalendarDay()): string {
  const born = fileOf(patient).born;
  if (born) {
    const age = ageAt(born, day);
    if (!age) return "Âge non disponible";
    if (age.months < 1) return `${age.days} ${age.days === 1 ? "jour" : "jours"}`;
    if (age.months < 24) return `${age.months} mois`;
    return `${age.years} ${age.years === 1 ? "an" : "ans"}`;
  }
  return Number.isFinite(patient.age) && patient.age >= 0 ? `${patient.age} ${patient.age === 1 ? "an" : "ans"}` : "Âge non disponible";
}

/** Numeric completed years for age-dependent checks, not a replacement for pediatric dosing. */
export function patientAgeYears(patient: Patient, day = localCalendarDay()): number | null {
  const born = fileOf(patient).born;
  if (born) return ageAt(born, day)?.years ?? null;
  return Number.isFinite(patient.age) && patient.age >= 0 ? patient.age : null;
}

/** Adult demo bands only when the date of birth and measurement date are known and valid. */
export function adultReferenceEligible(patient: Patient | undefined, measurementDay: string | undefined): boolean {
  if (!patient || !measurementDay || measurementDay > localCalendarDay()) return false;
  const born = fileOf(patient).born;
  if (!born) return false;
  const age = ageAt(born, measurementDay);
  return age !== null && age.years >= 18;
}

/** Convert a recorded instant to its local calendar day; do not invent a date for historical samples. */
export function recordedLocalDay(recordedAt?: string): string | undefined {
  if (!recordedAt || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(recordedAt)) return undefined;
  const time = new Date(recordedAt);
  return Number.isNaN(time.getTime()) || time.toISOString().slice(0, 10) !== recordedAt.slice(0, 10) ? undefined : localCalendarDay(time);
}

/** Explanatory reason only; never infers a missing measurement date or age. */
export function unavailableAdultReferenceReason(patient: Patient | undefined, recordedAt?: string): string {
  const day = recordedLocalDay(recordedAt);
  if (!recordedAt) return "date de mesure non renseignée";
  if (!day || day > localCalendarDay()) return "date de mesure invalide ou future";
  if (!patient) return "patient non identifié";
  const born = fileOf(patient).born;
  if (!born) return "date de naissance non renseignée";
  const age = ageAt(born, day);
  if (!age) return "âge à la mesure non déterminable";
  if (age.years < 18) return "aucune référence pédiatrique disponible";
  return "références non disponibles";
}
