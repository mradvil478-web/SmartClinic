import type { Consult } from "./dashboard-context";
import type { Result } from "./mock-data";

/** Count once per test per completed consultation or filed express order, for one doctor. */
export function labOrderCounts(
  doctorId: string,
  consults: Consult[],
  results: Result[],
): Map<string, number> {
  const counts = new Map<string, number>();
  const count = (tests: string[]) => {
    for (const name of new Set(tests))
      counts.set(name, (counts.get(name) ?? 0) + 1);
  };
  for (const consult of consults) {
    if (consult.doctorId === doctorId && consult.finishedAt)
      count(consult.tests);
  }
  for (const result of results) {
    if (
      result.kind === "lab" &&
      result.labOrder?.status === "prescribed" &&
      result.labOrder.doctorId === doctorId
    )
      count(result.labOrder.tests.map((test) => test.name));
  }
  return counts;
}

/** Same sources as profile statistics: fictitious examples and activity recorded in this session. */
export function rankedLabOrders(
  doctorId: string,
  consults: Consult[],
  sessionResults: Result[],
  examples: { doctorId: string; tests: string[] }[],
): { name: string; count: number; demo: number; session: number }[] {
  if (!doctorId) return [];
  const counts = labOrderCounts(doctorId, consults, sessionResults);
  const demoCounts = new Map<string, number>();
  for (const visit of examples) {
    if (visit.doctorId !== doctorId) continue;
    for (const name of new Set(visit.tests)) demoCounts.set(name, (demoCounts.get(name) ?? 0) + 1);
  }
  const names = new Set([...counts.keys(), ...demoCounts.keys()]);
  return [...names].map(name => ({name, session: counts.get(name) ?? 0, demo: demoCounts.get(name) ?? 0, count: (counts.get(name) ?? 0) + (demoCounts.get(name) ?? 0)}))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'));
}
