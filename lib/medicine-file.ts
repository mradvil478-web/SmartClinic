/** Champs recopiés du fichier utilisateur, sans interprétation réglementaire. */
export type MedicineFileEntry = {
  id: string; reg_no: string; code: string; dci: string; dci_key: string; dci_base_key: string;
  brand: string; brand_key: string; form: string; form_key: string; dosage: string; dose_key: string;
  packaging: string; liste: string; p1: string; p2: string; obs: string; lab: string; country: string;
  date_start: string; date_end: string; type: string; statut: string; shelf_life: string;
  availability: string; withdrawn_at: string; withdrawn_reason: string;
};
export type MedicineFile = { source: string; sha256: string; products: MedicineFileEntry[] };
export const fileStatus = (status: string) => ({ active: "Actif selon le fichier", withdrawn: "Retiré selon le fichier", not_renewed: "Non renouvelé selon le fichier" } as Record<string, string>)[status] ?? (status ? `Statut du fichier : ${status}` : "Statut non renseigné");
