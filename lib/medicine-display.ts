/** Lowercase the identified form for display only; never change the underlying snapshot. */
export const medicineFormDisplay = (form: string) => form.toLocaleLowerCase('fr');

/** Separate a displayed product's strength from its pharmaceutical form without changing data. */
const withDoseFormComma = (label: string) => label.replace(
  /(\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ug|g|ml|ui|%)(?:\s*\/\s*[a-z0-9µ]+)?(?:\s*\([^)]*\))?)\s+(?=(?:comprim(?:e|é)|gelule|gélule|capsule|solution|suspension|poudre|sirop|injectable|granule|sachet|spray|aerosol|aérosol|collyre|creme|crème|suppositoire|ovule|patch|goutte|gel|pommade|mousse|cp)\b)/i,
  "$1, ",
);

/** Render a full stored snapshot, preserving brand, dose, DCI and packaging. */
export function medicineFullDisplayName(name: string, medicineId?: string): string {
  const parts = name.split(' · ');
  let formIndex = -1;
  if (medicineId?.startsWith('csv:') && parts.length === 5 && parts[1].startsWith('DCI ') && parts[0] && parts[2] && parts[3]) formIndex = 3;
  // Personal snapshots are created from brand/DCI, dosage, form and optional packaging.
  // Leave unrecognised or incomplete historical strings intact rather than guessing.
  if (medicineId?.startsWith('personal:') && parts.every(Boolean)) {
    if (parts.length === 5 && parts[1].startsWith('DCI ')) formIndex = 3;
    else if (parts.length === 4) formIndex = parts[1].startsWith('DCI ') ? 3 : 2;
    else if (parts.length === 3) formIndex = 2;
  }
  if (formIndex < 0) return name;
  parts[formIndex] = medicineFormDisplay(parts[formIndex]);
  return parts.join(' · ');
}

/** Short presentation for known CSV snapshots; personal and unknown names retain their structure. */
export function medicineDisplayName(name: string, medicineId?: string): string {
  const full = medicineFullDisplayName(name, medicineId);
  if (medicineId?.startsWith('personal:')) {
    const parts = name.split(' · ');
    // Snapshots have an optional brand, prefixed DCI, required dose/form, then optional packaging.
    if (parts.some(part => !part) || parts.length < 3 || parts.length > 5) return full;
    const hasBrand = !parts[0].startsWith('DCI ');
    const dciIndex = hasBrand && parts[1]?.startsWith('DCI ') ? 1 : !hasBrand ? 0 : -1;
    const doseIndex = dciIndex >= 0 ? dciIndex + 1 : 1;
    if (!parts[doseIndex] || !parts[doseIndex + 1] || parts.length > doseIndex + 3) return full;
    // If no brand was recorded, retain the DCI as the only identifying name.
    const identity = hasBrand ? parts[0] : parts[0].slice(4);
    return `${identity} ${parts[doseIndex]}, ${medicineFormDisplay(parts[doseIndex + 1])}`;
  }
  if (!medicineId?.startsWith('csv:')) return withDoseFormComma(full);
  const parts = full.split(' · ');
  if (parts.length !== 5 || !parts[1].startsWith('DCI ') || !parts[0] || !parts[2] || !parts[3]) return full;
  const dose = parts[2].replace(/(\d)\s*(MG|MCG|µG|UG)(?=\b|\/)/gi, (_, number: string, unit: string) => `${number} ${unit.toLowerCase()}`);
  return `${parts[0]} ${dose}, ${parts[3]}`;
}
export const prescriptionMedicineDisplayName = medicineDisplayName;
