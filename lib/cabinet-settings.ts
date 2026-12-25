import type { Practice } from "./mock-data";
import { normalizeSearchTerm } from "./search-normalization";

export const CABINET_FIELDS = ["name", "city", "address", "mobile", "email"] as const;
export type CabinetField = (typeof CABINET_FIELDS)[number];
export const CABINET_FIELD_LIMITS: Record<CabinetField, number> = { name: 120, city: 100, address: 200, mobile: 30, email: 254 };
export const CABINET_SPECIALITY_LIMIT = 80;
export const ROOM_NAME_LIMIT = 60;

export function cabinetFieldError(field: CabinetField, value: string): string | undefined {
  if (typeof value !== "string") return "Saisissez une valeur valide.";
  if (value.length > CABINET_FIELD_LIMITS[field]) return `Saisissez au maximum ${CABINET_FIELD_LIMITS[field]} caractères.`;
  const clean = value.trim();
  if (field === "email" && clean && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) return "Saisissez une adresse e-mail valide ou laissez le champ vide.";
  if (field === "mobile" && clean) {
    const digits = clean.replace(/\D/g, "");
    if (!/^\+?[\d\s().-]+$/.test(clean) || digits.length < 7 || digits.length > 15) return "Saisissez un numéro de 7 à 15 chiffres ou laissez le champ vide.";
  }
  return undefined;
}

export function cabinetSpecialityName(value: string): string {
  return value.trim().replace(/\s+/gu, " ");
}

export function cabinetSpecialityKey(value: string): string {
  return normalizeSearchTerm(cabinetSpecialityName(value));
}

export function cabinetSpecialityError(value: string): string | undefined {
  const clean = cabinetSpecialityName(value);
  if (!clean || !cabinetSpecialityKey(clean)) return "Saisissez une spécialité contenant des lettres ou des chiffres.";
  if (clean.length > CABINET_SPECIALITY_LIMIT) return `Une spécialité ne peut pas dépasser ${CABINET_SPECIALITY_LIMIT} caractères.`;
  return undefined;
}

export function cabinetSpecialities(values: string[]): string[] {
  const seen = new Set<string>();
  return values.flatMap(value => {
    const clean = cabinetSpecialityName(value);
    const key = cabinetSpecialityKey(clean);
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [clean];
  });
}

/** Ne remplace que les champs connus et valides ; les valeurs enregistrées restent normalisées. */
export function cabinetPatch(patch: Partial<Practice>): Partial<Practice> | null {
  const result: Partial<Practice> = {};
  for (const key of Object.keys(patch) as (keyof Practice)[]) {
    if (key === "specialities") {
      const values = patch.specialities;
      if (!Array.isArray(values) || values.some(value => typeof value !== "string" || cabinetSpecialityError(value))) return null;
      result.specialities = cabinetSpecialities(values);
    } else if (CABINET_FIELDS.includes(key as CabinetField)) {
      const field = key as CabinetField;
      const value = patch[field];
      if (typeof value !== "string" || cabinetFieldError(field, value)) return null;
      result[field] = value.trim();
    } else return null;
  }
  return result;
}

export function roomNameError(value: string): string | undefined {
  if (typeof value !== "string" || /[\u0000-\u001f\u007f]/u.test(value)) return "Saisissez un nom de salle valide.";
  if (value.length > ROOM_NAME_LIMIT) return `Le nom ne peut pas dépasser ${ROOM_NAME_LIMIT} caractères.`;
  return undefined;
}
