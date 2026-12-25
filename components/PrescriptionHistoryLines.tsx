import { prescriptionMedicineDisplayName } from "@/lib/medicine-display";

type Line = { name: string; medicineId?: string; posology: string; quantity: string };

/** Prefix only an explicit duration; a quantity of boxes is not a duration. */
export function prescriptionSupply(value: string): string {
  const text = value.trim();
  if (!text || /^qsp\b/i.test(text)) return text;
  return /^\d+(?:[.,]\d+)?\s*(?:jours?|mois|semaines?|ans?|days?|months?|weeks?|years?)$/i.test(text) ? `Qsp ${text}` : text;
}

/** Shared presentation for historical prescription lines; underlying data stays unchanged. */
export function PrescriptionHistoryLines({ lines, label = "Médicaments de l’ordonnance" }: { lines: Line[]; label?: string }) {
  return <ol aria-label={label} className="space-y-2 pl-5 [list-style-type:decimal] marker:font-semibold">{lines.map((line, index) => <li key={`${line.medicineId ?? line.name}-${index}`} className="break-words pl-1"><div className="flex flex-wrap items-baseline justify-between gap-x-3 font-semibold"><span className="min-w-0 break-words">{prescriptionMedicineDisplayName(line.name, line.medicineId) || "Médicament non renseigné"}</span><span className="break-words">{prescriptionSupply(line.quantity) || "Durée ou quantité non renseignée"}</span></div><p className="mt-0.5 whitespace-pre-wrap break-words">{line.posology || "Posologie non renseignée"}</p></li>)}</ol>;
}
