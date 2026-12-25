export const PRESCRIPTION_SERIAL_MAX = Number.MAX_SAFE_INTEGER - 1;

/** Le dernier entier sûr sert de sentinelle après émission du dernier numéro configurable. */
export function prescriptionSequenceExhausted(next: number, highestIssued: number): boolean {
  return next > PRESCRIPTION_SERIAL_MAX || highestIssued >= PRESCRIPTION_SERIAL_MAX;
}

export function nextPrescriptionSerial(next: number, highestIssued: number): number | null {
  const candidate = Math.max(next, highestIssued + 1);
  return Number.isSafeInteger(candidate) && candidate >= 1 && candidate <= PRESCRIPTION_SERIAL_MAX ? candidate : null;
}
