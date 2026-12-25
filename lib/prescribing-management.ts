import type { LearningCase } from "./learning";

export type PrescribedMedicine = { id: string; name: string; count: number };
/** Prescription lines may be expanded once per diagnosis; count each source line once. */
export function rankedPrescribedMedicines(cases: LearningCase[], doctorId: string, diagnosisId?: string): PrescribedMedicine[] {
  const seen = new Set<string>();
  const counts = new Map<string, PrescribedMedicine>();
  for (const item of cases) {
    if (item.doctorId !== doctorId || !item.medicineId.trim() || (diagnosisId !== undefined && item.diagnosis !== diagnosisId)) continue;
    const line = item.prescriptionId ?? item.id;
    if (seen.has(line)) continue;
    seen.add(line);
    const current = counts.get(item.medicineId);
    if (current) current.count++;
    else counts.set(item.medicineId, { id: item.medicineId, name: item.medicineName?.trim() || item.medicineId, count: 1 });
  }
  return [...counts.values()].sort((a,b) => b.count - a.count || a.name.localeCompare(b.name, 'fr') || a.id.localeCompare(b.id));
}
