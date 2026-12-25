/** Search only: keep persistent identifiers and stored values unchanged. */
export function normalizeSearchTerm(value: string): string {
  return value.toLocaleLowerCase("fr").replace(/œ/g, "oe").replace(/æ/g, "ae")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[µμ]/g, "u")
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}

/** All query terms may occur in different fields, but never across a field boundary. */
export function matchesSearchFields(query: string, fields: (string | undefined)[]): boolean {
  const terms = query.trim().split(/\s+/).map(normalizeSearchTerm).filter(Boolean);
  if (!terms.length) return true;
  const values = fields.filter((value): value is string => !!value).map(normalizeSearchTerm);
  return terms.every(term => values.some(value => value.includes(term)));
}

/** Rank medicine matches by brand first; terms can match different, genuinely separate fields. */
export function medicineSearchScore(query: string, brand: string, fields: (string | undefined)[]): number | null {
  if (!matchesSearchFields(query, [brand, ...fields])) return null;
  const q = normalizeSearchTerm(query.trim());
  const b = normalizeSearchTerm(brand);
  if (!q) return 0;
  if (b === q) return 0;
  if (b.startsWith(q)) return 1;
  if (b.includes(q)) return 2;
  const first = query.trim().split(/\s+/)[0];
  const term = normalizeSearchTerm(first);
  if (term && b === term) return 3;
  if (term && b.startsWith(term)) return 4;
  return 5;
}
