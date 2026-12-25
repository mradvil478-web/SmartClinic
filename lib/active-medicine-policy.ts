import index from '@/data/active-medicine-ids.json';

/** Internal file IDs, not an assertion of current market authorisation or availability. */
const active = new Set(index.ids.map(id => `csv:${id}`));
export const ACTIVE_MEDICINE_SOURCE_SHA256 = index.sourceSha256;
export function isActiveFileMedicine(id: string | undefined): boolean {
  return !!id && active.has(id);
}
/** Historical rows may remain in place but may not be inserted again as new choices. */
export function prescriptionLinesAllowed<T extends { id: string; medicineId?: string }>(previous: T[], next: T[]): boolean {
  return next.every(line => isActiveFileMedicine(line.medicineId) || previous.some(old => old.id === line.id && old.medicineId === line.medicineId));
}
export function templateLinesAllowed<T extends {medicineId: string}>(previous: T[], next: T[]): boolean {
  return next.every(line => isActiveFileMedicine(line.medicineId) || previous.some(old => old.medicineId === line.medicineId));
}
