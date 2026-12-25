import { adultReferenceEligible, recordedLocalDay } from './patient-age';
import { numberOf, type VitalKey } from './vitals';
import type { Patient } from './mock-data';

// Repères moyens adultes au repos, MedlinePlus ; non diagnostiques. Pas de seuil
// glycémique sans contexte de jeûne, ni de référence pour les mesures non datées.
const BANDS: Partial<Record<VitalKey, {low: number; high: number}>> = {
  temp: {low: 36.5, high: 37.3}, pulse: {low: 60, high: 100}, resp: {low: 12, high: 18},
};
export function timelineVitalReference(patient: Patient, measurementDay: string | undefined, key: VitalKey, raw: string): 'au-dessus du repère adulte' | 'en dessous du repère adulte' | null {
  const band = BANDS[key];
  const value = numberOf(raw);
  if (!band || !adultReferenceEligible(patient, measurementDay) || value === null || value <= 0) return null;
  return value > band.high ? 'au-dessus du repère adulte' : value < band.low ? 'en dessous du repère adulte' : null;
}
/** Une mesure reprise de préconsultation utilise sa date connue, jamais celle de la visite. */
export function timelineVitalDay(consult: {date: string; vitalsFromPreconsult?: boolean; vitalsAt?: string; vitalsBy?: string; vitalsRecordedAt?: string}): string | undefined {
  return consult.vitalsFromPreconsult || consult.vitalsAt || consult.vitalsBy ? recordedLocalDay(consult.vitalsRecordedAt) : consult.date;
}
