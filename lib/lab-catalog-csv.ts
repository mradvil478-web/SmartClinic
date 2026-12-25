import source from "@/data/lab-catalog-import.json";
/** Export de l'intégralité du fichier importé, avec protection contre les formules de tableur. */
export function labCatalogCsv(): string {
  const headers = ["id", "analyse", "catégorie", "abréviation_non_officielle", "libellé_du_fichier", "jeûne_indiqué_dans_le_catalogue", "note", "synonymes", "unité", "type_résultat"] as const;
  const cell = (value: string) => `"${(/^[\s\u0000-\u001f]*[=+@\-]/.test(value) ? "'" + value : value).replace(/"/g, '""')}"`;
  return "\uFEFF" + [headers, ...source.rows.map(row => headers.map(key => row[key]))].map(row => row.map(cell).join(";")).join("\r\n") + "\r\n";
}
