export type PersonalMedicine = { id: string; doctorId: string; brand: string; dci: string; dosage: string; form: string; packaging: string; archived: boolean };
export function personalMedicineName(item: PersonalMedicine) {
  return [item.brand, item.dci && `DCI ${item.dci}`, item.dosage, item.form, item.packaging].filter(Boolean).join(' · ');
}
export function personalMedicineValid(item: PersonalMedicine) {
  return /^personal:[a-zA-Z0-9-]{8,}$/.test(item.id) && !!(item.brand.trim() || item.dci.trim()) && !!item.dosage.trim() && !!item.form.trim() && [item.brand,item.dci,item.dosage,item.form,item.packaging].every(x=>x.length <= 150 && !/[\r\n]/.test(x));
}
