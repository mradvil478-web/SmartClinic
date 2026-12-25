/** Compare exact labels apart from casing and whitespace; do not guess clinical synonyms. */
export const reasonKey = (value: string) => value.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("fr");

type Visit = { doctorId: string; reason: string };
type SessionVisit = Visit & { finishedAt?: string };
export type FrequentReason = { name: string; count: number; share: number; demo: number; session: number };

/** Each completed visit counts once; fictive examples are counted separately and remain identifiable. */
export function frequentReasons(doctorId: string, session: SessionVisit[], examples: Visit[]): FrequentReason[] {
  if (!doctorId) return [];
  const finished = session.filter(item => item.doctorId === doctorId && !!item.finishedAt);
  const demo = examples.filter(item => item.doctorId === doctorId);
  const rows = new Map<string, FrequentReason>();
  const add = (visit: Visit, source: "session" | "demo") => {
    const name = visit.reason.trim().replace(/\s+/g, " ");
    const key = reasonKey(name);
    if (!key) return;
    const row = rows.get(key) ?? { name, count: 0, share: 0, demo: 0, session: 0 };
    row.count++; row[source]++; rows.set(key, row);
  };
  demo.forEach(visit => add(visit, "demo"));
  finished.forEach(visit => add(visit, "session"));
  const total = demo.length + finished.length;
  return [...rows.values()].map(row => ({ ...row, share: total ? row.count / total : 0 })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "fr"));
}
