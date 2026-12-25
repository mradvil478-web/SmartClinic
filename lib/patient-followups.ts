import {fileOf, statusOf, type Patient} from './mock-data';

/** Les dossiers antérieurs n'avaient qu'un seul libellé, qui reste une seule valeur. */
export function patientFollowUps(patient: Pick<Patient, 'condition' | 'followUps'>): string[] {
  if (Array.isArray(patient.followUps)) return patient.followUps;
  const legacy = patient.condition?.trim();
  return legacy && legacy !== 'Non renseigné' ? [legacy] : [];
}
/** Suivi explicitement choisi, ou statut actif par défaut pour les anciens dossiers. */
export function activePatientPathologies(patient: Patient) {
  return (fileOf(patient).pathologies ?? []).filter(pathology => pathology.careFollowUp ?? statusOf(pathology) === 'active');
}
export function patientFollowUpLabel(patient: Patient, compact = false): string {
  const items = activePatientPathologies(patient).map(pathology => pathology.name);
  if (!items.length) return 'Aucune pathologie active renseignée';
  return compact && items.length > 2 ? `${items.slice(0, 2).join(' · ')} · +${items.length - 2}` : items.join(' · ');
}
