/** Count each diagnosis once per completed visit and retain provenance. */
export function frequentDiagnoses(doctorId: string, session: {doctorId: string; finishedAt?: string; diagnoses: string[]}[], examples: {doctorId: string; diagnoses: string[]}[]) {
  const counts = new Map<string, { id: string; session: number; demo: number }>();
  const add = (diagnoses: string[], origin: 'session' | 'demo') => {
    for (const id of new Set(diagnoses.map(value => value.trim()).filter(Boolean))) {
      const row = counts.get(id) ?? { id, session: 0, demo: 0 };
      row[origin]++; counts.set(id, row);
    }
  };
  examples.filter(item => item.doctorId === doctorId).forEach(item => add(item.diagnoses, 'demo'));
  session.filter(item => item.doctorId === doctorId && !!item.finishedAt).forEach(item => add(item.diagnoses, 'session'));
  return [...counts.values()].sort((a,b) => (b.session+b.demo)-(a.session+a.demo) || a.id.localeCompare(b.id));
}
