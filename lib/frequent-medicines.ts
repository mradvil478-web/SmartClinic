import type { LearningCase } from "./learning";

/** Count each prescription line once, as in profile statistics; never substitute a different product. */
export function frequentActiveMedicines<T extends { id: string }>(cases: LearningCase[], doctorId: string, activeProducts: T[], limit = 10): { product: T; count: number }[] {
  const products = new Map(activeProducts.map(item => [item.id, item]));
  const lines = new Set<string>();
  const counts = new Map<string, number>();
  for (const item of cases) {
    if (item.doctorId !== doctorId) continue;
    const key = item.prescriptionId ?? item.id;
    if (lines.has(key)) continue;
    lines.add(key);
    if (products.has(item.medicineId)) counts.set(item.medicineId, (counts.get(item.medicineId) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([id, count]) => ({ product: products.get(id)!, count }));
}

/** Count distinct source lines for this doctor and exact product; retain the recorded wording. */
export function frequentPosologies(cases: LearningCase[], doctorId: string, medicineId: string, limit = 5): { text: string; count: number }[] {
  if (!doctorId || !medicineId) return [];
  const seen = new Set<string>();
  const counts = new Map<string, number>();
  for (const item of cases) {
    if (item.doctorId !== doctorId || item.medicineId !== medicineId) continue;
    const text = item.posology.trim().replace(/\s+/g, " ");
    if (!text) continue;
    const key = item.prescriptionId ?? item.id;
    if (seen.has(key)) continue;
    seen.add(key);
    counts.set(text, (counts.get(text) ?? 0) + 1);
  }
  return [...counts].map(([text, count]) => ({ text, count })).sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, "fr")).slice(0, limit);
}
