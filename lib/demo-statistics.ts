import { DEMO_PRODUCTS } from './demo-medicine-products';
import type { ConsultLike } from './learning';

/** Consultations synthétiques destinées exclusivement aux statistiques de démonstration.
 * Elles ne sont ni des dossiers patients ni des recommandations de traitement. */
type DemoVisit = ConsultLike & { id: string; tests: string[] };
const medicine = (product: { id: string; name: string }, posology: string, quantity = '30 jours') => ({ medicineId: product.id, name: product.name, posology, quantity });
const visit = (id: string, doctorId: string, date: string, reason: string, diagnoses: string[], meds: DemoVisit['meds'], tests: string[] = []): DemoVisit => ({ id: `demo-stat-${id}`, doctorId, date, reason, diagnoses, meds, tests, patientId: `demo-stat-patient-${id}`, vitals: { weight: '' } });
export const DEMO_STAT_VISITS: DemoVisit[] = [
  visit('1','m-1','2026-01-12','Contrôle de la tension artérielle',['DIA-0001'],[medicine(DEMO_PRODUCTS.amlodipine,'1 gélule le matin')]),
  visit('2','m-1','2026-02-05','Contrôle de la tension artérielle',['DIA-0001'],[medicine(DEMO_PRODUCTS.amlodipine,'1 gélule le matin')]),
  visit('3','m-1','2026-03-09','Contrôle de la tension artérielle',['DIA-0001'],[medicine(DEMO_PRODUCTS.perindopril5,'1 comprimé le matin')]),
  visit('4','m-1','2026-04-16','Suivi du diabète',['DIA-0005'],[medicine(DEMO_PRODUCTS.metformin,'1 comprimé matin et soir')],['Glycémie à jeun']),
  visit('5','m-1','2026-05-11','Suivi du diabète',['DIA-0005'],[medicine(DEMO_PRODUCTS.metformin,'1 comprimé matin et soir')],['Glycémie à jeun']),
  visit('6','m-1','2026-06-08','Suivi du diabète',['DIA-0005','DIA-0001'],[medicine(DEMO_PRODUCTS.metformin,'1 comprimé le matin'),medicine(DEMO_PRODUCTS.amlodipine,'1 gélule le matin')]),
  visit('7','m-1','2026-07-13','Suivi thyroïdien',['DIA-0006'],[medicine(DEMO_PRODUCTS.levothyroxine,'1 comprimé le matin')],['TSH']),
  visit('8','m-1','2026-08-03','Contrôle de la tension artérielle',['DIA-0001'],[]),
  visit('9','m-2','2026-03-12','Suivi du psoriasis',['DIA-0025'],[medicine(DEMO_PRODUCTS.calcipotriol,'Application locale')]),
  visit('10','m-3','2026-04-14','Suivi de l’asthme',['DIA-0009'],[medicine(DEMO_PRODUCTS.salbutamol,'2 bouffées si besoin')]),
];
