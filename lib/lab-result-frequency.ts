import { LAB_CATALOGUE } from './lab-catalog';

type EnteredResult = { id: string; testId: string; enteredBy: string };
type ResultConsult = { id: string; labComparisons?: EnteredResult[] };

/** Count saved manual results, not prescriptions or correction snapshots, by author and exact catalogue ID. */
export function frequentEnteredLabs(doctorId: string, consults: ResultConsult[]) {
  if (!doctorId) return [];
  const catalogue = new Map(LAB_CATALOGUE.map(item => [item.id, item]));
  const counts = new Map<string, number>();
  for (const consult of consults) {
    const seen = new Set<string>();
    for (const result of consult.labComparisons ?? []) {
      if (result.enteredBy !== doctorId || !catalogue.has(result.testId) || seen.has(result.id)) continue;
      seen.add(result.id);
      counts.set(result.testId, (counts.get(result.testId) ?? 0) + 1);
    }
  }
  return [...counts].map(([id, count]) => ({item: catalogue.get(id)!, count}))
    .sort((a, b) => b.count - a.count || a.item.name.localeCompare(b.item.name, 'fr') || a.item.id.localeCompare(b.item.id));
}
