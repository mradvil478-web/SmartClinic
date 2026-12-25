import { LAB_CATALOGUE } from './lab-catalog';
import { localCalendarDay } from './patient-age';

export type LabComparisonValue = {
  id: string; testId: string; testName: string; value: string; unit: string;
  kind: 'numeric' | 'qualitative'; performedOn: string; enteredBy: string; enteredAt: string;
  corrections?: LabComparisonSnapshot[];
};
export type LabComparisonSnapshot = Omit<LabComparisonValue, 'corrections'>;
export type LabComparisonInput = Pick<LabComparisonValue, 'id' | 'testId' | 'value' | 'unit' | 'kind' | 'performedOn'>;

// Une seule unité source n'est proposée que lorsqu'elle est explicite et non composite.
export const suggestedLabUnits = (testId: string) => {
  const unit = LAB_CATALOGUE.find(item => item.id === testId)?.unit.trim() ?? '';
  return unit && !/^multiple\b/i.test(unit) ? [unit] : [];
};
export const consultationLabTest = (id: string) => LAB_CATALOGUE.find(item => item.id === id);
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01' || value > localCalendarDay()) return false;
  const [year, month, day] = value.split('-').map(Number); const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}
export function labComparisonError(input: LabComparisonInput): string | null {
  if (!input.id || input.id.length > 100 || !consultationLabTest(input.testId)) return 'Choisissez une analyse du catalogue.';
  if (input.kind !== 'numeric' && input.kind !== 'qualitative') return 'Choisissez le type de résultat.';
  const value = input.value.trim();
  if (!value || value.length > 120) return 'Saisissez un résultat de 120 caractères au maximum.';
  if (input.kind === 'numeric' && !/^(?:<=|>=|<|>|≤|≥)?\s*[+-]?\d+(?:[.,]\d+)?$/.test(value)) return 'Saisissez un nombre, éventuellement précédé de <, >, ≤ ou ≥.';
  if (input.unit.trim().length > 40) return 'Unité trop longue.';
  if (!validDate(input.performedOn)) return 'Choisissez une date de réalisation valide, non future.';
  return null;
}

/** Only manually entered observations for this patient; no matching by patient or analyte name. */
export function patientLabComparisonRows(consultations: { id: string; patientId: string; labComparisons?: LabComparisonValue[] }[], patientId: string) {
  return consultations.filter(item => item.patientId === patientId).flatMap(item => (item.labComparisons ?? []).map(row => ({row, consultationId: item.id}))).sort((a,b) => b.row.performedOn.localeCompare(a.row.performedOn) || b.row.enteredAt.localeCompare(a.row.enteredAt));
}
