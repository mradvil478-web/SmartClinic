/** Dimensions des zones sur le modèle A5, en pixels CSS à 96 ppp.
 * Les dimensions conseillées des fichiers correspondent à un rendu à 192 ppp. */
export const PRESCRIPTION_IMAGE_LAYOUT = {
  header: { width: 493, height: 109, top: 25, recommendedWidth: 986, recommendedHeight: 218 },
  footer: { width: 493, height: 52, top: 704, recommendedWidth: 986, recommendedHeight: 104 },
} as const;
