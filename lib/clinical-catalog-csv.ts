import source from "@/data/clinical-catalog-import.json";
/** Six colonnes du fichier importé, sans données de patients ; formules tableur neutralisées. */
export function clinicalCatalogCsv(): string {
  const headers = ["type", "identifiant", "libellé", "groupe", "spécialités_indicatives", "synonymes"] as const;
  const cell = (value: string) => `"${(/^[\s\u0000-\u001f]*[=+@\-]/.test(value) ? "'" + value : value).replace(/"/g, '""')}"`;
  return "\uFEFF" + [headers, ...source.rows.map(row => headers.map(key => row[key]))].map(row => row.map(cell).join(";")).join("\r\n") + "\r\n";
}
