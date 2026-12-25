import source from "@/data/lab-catalog-import.json";

/** Les valeurs proviennent exclusivement du CSV fourni ; aucune validation clinique implicite. */
export type LabTestItem = {
  id: string;
  name: string;
  category: string;
  abbreviation: string;
  sourceLabel: string;
  fastingLabel: string;
  note: string;
  synonyms: string[];
  unit: string;
  resultType: string;
};
export type LabCategory = string;
export const LAB_CATALOG_SOURCE_SHA256 = source.sha256;
export const LAB_CATALOGUE: LabTestItem[] = source.rows.map(row => ({
  id: row.id,
  name: row.analyse,
  category: row.catégorie,
  abbreviation: row.abréviation_non_officielle,
  sourceLabel: row.libellé_du_fichier,
  fastingLabel: row.jeûne_indiqué_dans_le_catalogue,
  note: row.note,
  unit: row.unité,
  resultType: row.type_résultat,
  synonyms: row.synonymes.split("|").map(s => s.trim()).filter(Boolean),
}));
export const LAB_CATEGORIES: LabCategory[] = ["Tous", ...Array.from(new Set(LAB_CATALOGUE.map(item => item.category))).sort((a, b) => a.localeCompare(b, "fr"))];
export function normalizeLabSearch(text: string) {
  return text.toLocaleLowerCase("fr").replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\p{P}\p{S}]+/gu, " ");
}
export function matchesLabSearch(item: LabTestItem, query: string) {
  const haystack = normalizeLabSearch([item.id, item.name, item.abbreviation, item.sourceLabel, item.category, item.unit, item.resultType, ...item.synonyms].join(" "));
  return normalizeLabSearch(query).trim().split(/\s+/).filter(Boolean).every(term => haystack.includes(term));
}
