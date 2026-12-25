import type { MedicineFileEntry } from "./medicine-file";

// Export the source columns, including empty values, for every matching product (not just the page).
const COLUMNS: (keyof MedicineFileEntry)[] = [
  "id", "reg_no", "code", "dci", "dci_key", "dci_base_key", "brand", "brand_key",
  "form", "form_key", "dosage", "dose_key", "packaging", "liste", "p1", "p2", "obs",
  "lab", "country", "date_start", "date_end", "type", "statut", "shelf_life",
  "availability", "withdrawn_at", "withdrawn_reason",
];

function csvCell(value: string): string {
  // Prevent spreadsheet formula execution for externally supplied text.
  const safe = /^[\s\u0000-\u001f]*[=+@\-\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function medicineResultsCsv(products: MedicineFileEntry[]): string {
  return '\ufeff' + [COLUMNS.map(csvCell).join(';'), ...products.map(item => COLUMNS.map(key => csvCell(String(item[key] ?? ""))).join(';'))].join('\r\n') + '\r\n';
}

/** Combined visible catalogue export: keep file fields intact and label personal entries separately. */
export function combinedMedicineCsv(rows: ({kind:'file'; item:MedicineFileEntry} | {kind:'personal'; item:import('./personal-medicine').PersonalMedicine})[]): string {
  const headers = ['provenance', ...COLUMNS];
  const records = rows.map(row => {
    if (row.kind === 'file') return ['Fichier fourni', ...COLUMNS.map(key => String(row.item[key] ?? ''))];
    const {item} = row;
    const fields: Partial<Record<keyof MedicineFileEntry,string>> = {id:item.id,brand:item.brand,dci:item.dci,dosage:item.dosage,form:item.form,packaging:item.packaging,availability:'non vérifié'};
    return ['Ajout personnel non vérifié', ...COLUMNS.map(key => fields[key] ?? '')];
  });
  return '\ufeff' + [headers, ...records].map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
}
