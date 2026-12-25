/** Valeurs déclarées : vide signifie inconnu, jamais zéro ni absence. */
export type GynecoObstetricFields = {
  gestations: string; deliveries: string;
  /** Notes saisies dans l’ancienne version, conservées en lecture seule. */
  gynecology: string; obstetrics: string;
  lastPeriod?: string; cycle?: string; menopause?: string; contraception?: string;
  miscarriages?: string; terminations?: string; livingChildren?: string; cesareans?: string;
};
export type GynecoObstetricEntry = GynecoObstetricFields & { patientId: string; authorId: string; recordedAt: string; revision: number };
