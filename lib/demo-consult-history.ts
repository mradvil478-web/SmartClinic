/** Données synthétiques ajoutées uniquement aux consultations de démonstration, jamais extraites d'un compte rendu. */
export type DemoLabComparison = { id: string; patientId: string; consultId: string; testId: string; value: string; unit: string; performedOn: string; consultDay: string };
export const DEMO_LAB_COMPARISONS: DemoLabComparison[] = [
  {id:'demo-hba1c-p1-20260608',patientId:'p-1',consultId:'demo-consult-p1-20260612',testId:'AN0045',value:'6,9',unit:'%',performedOn:'2026-06-08',consultDay:'2026-06-12'},
  {id:'demo-hba1c-p1-20251103',patientId:'p-1',consultId:'demo-consult-p1-20251107',testId:'AN0045',value:'7,4',unit:'%',performedOn:'2025-11-03',consultDay:'2025-11-07'},
];
/** Dates fictives attribuées aux mesures des quatre exemples uniquement, non déduites des notes. */
export const DEMO_VITAL_MEASUREMENT_DAYS: Record<string, string> = {
  'demo-consult-p1-20260612': '2026-06-12',
  'demo-consult-p1-20260403': '2026-04-03',
  'demo-consult-p1-20260218': '2026-02-18',
  'demo-consult-p1-20251107': '2025-11-07',
};
export const demoLabResultsFor = (patientId: string, throughDay: string) => DEMO_LAB_COMPARISONS.filter(row => row.patientId === patientId && row.performedOn <= throughDay && row.consultDay <= throughDay).sort((a,b) => b.performedOn.localeCompare(a.performedOn));
