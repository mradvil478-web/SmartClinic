import { DIAGNOSES } from "./mock-data";

/** Libellé exact du catalogue importé ou du registre historique ; aucune équivalence n'est déduite. */
export function diagnosisDisplayLabel(id: string): string {
  return DIAGNOSES.find(item => item.code === id)?.label ?? "Diagnostic non reconnu — libellé indisponible";
}
