import type { Pathology } from './mock-data';

/** Explicit clinical status, not the separate question of whether care/follow-up is ongoing. */
export const CLINICAL_STATUSES = ['active', 'recurrence', 'relapse', 'inactive', 'remission', 'resolved', 'unknown'] as const;
export type ClinicalStatus = typeof CLINICAL_STATUSES[number];
export type RecordedClinicalStatus = ClinicalStatus | 'legacy-cured';
export const CLINICAL_STATUS_LABELS: Record<RecordedClinicalStatus, string> = {
  active: 'Active', recurrence: 'Récidive', relapse: 'Rechute', inactive: 'Inactive', remission: 'En rémission', resolved: 'Résolue', unknown: 'Statut inconnu', 'legacy-cured': 'Guérie (ancien statut)',
};
export const CLINICAL_STATUS_DESCRIPTIONS: Record<ClinicalStatus, string> = {
  active: 'La pathologie est actuellement présente.',
  recurrence: 'La pathologie réapparaît après une résolution.',
  relapse: 'La pathologie revient après une amélioration ou une rémission.',
  inactive: 'La pathologie n’est plus active, sans préciser rémission ou résolution.',
  remission: 'La pathologie n’est pas actuellement manifeste, mais peut revenir.',
  resolved: 'La pathologie est résolue selon l’évaluation clinique.',
  unknown: 'Le statut clinique n’est pas connu.',
};
export const isActiveClinicalStatus = (status: RecordedClinicalStatus) => status === 'active' || status === 'recurrence' || status === 'relapse';
export function clinicalStatusOf(pathology: Pathology): RecordedClinicalStatus {
  // Existing entries with no events were historically considered active.
  let status: RecordedClinicalStatus = 'active';
  let explicit = false;
  for (const event of pathology.events) {
    if (event.kind === 'status-changed' && event.clinicalStatus && CLINICAL_STATUSES.includes(event.clinicalStatus)) { status = event.clinicalStatus; explicit = true; }
    else if (event.kind === 'diagnosed' || event.kind === 'reactivated') { status = 'active'; explicit = false; }
    else if (event.kind === 'cured') { status = 'legacy-cured'; explicit = false; }
    else if (event.kind === 'treated' && !explicit) status = 'active';
  }
  return status;
}
