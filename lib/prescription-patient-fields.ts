import { padSex } from './format';

/** Omit missing/placeholder fields; never infer their content. */
export function prescriptionPatientFields(file: {sex?: string; address?: string} | undefined, options: {sex: boolean; address: boolean} = {sex:true, address:true}) {
  const sex = file?.sex?.trim() ?? '';
  const validSex = /^(?:femme|homme|feminin|féminin|masculin|female|male)$/i.test(sex);
  const address = file?.address?.trim() ?? '';
  const unavailable = /^(?:non renseign[ée]e?|non indiqu[ée]e?|inconnue?|n\/?a|none|unknown|—|-)$/i.test(address);
  return {sex: options.sex && validSex ? padSex(sex) : '', address: options.address && !unavailable ? address : ''};
}

/** Only the explicit weight stored on this consultation, displayed in its recorded unit (kg). */
export function prescriptionConsultWeight(raw: string | undefined, enabled: boolean): string {
  const value = raw?.trim() ?? '';
  if (!enabled || !/^\d+(?:[.,]\d+)?$/.test(value)) return '';
  const numeric = Number(value.replace(',', '.'));
  return Number.isFinite(numeric) && numeric > 0 ? value : '';
}
