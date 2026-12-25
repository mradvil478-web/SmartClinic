/** Choix proposés pour le champ Sexe dans les formulaires patients. */
export const PATIENT_SEX_OPTIONS = ["Femme", "Homme"] as const;
export function isPatientSex(value: string | undefined): value is (typeof PATIENT_SEX_OPTIONS)[number] {
  return PATIENT_SEX_OPTIONS.some(option => option === value);
}
