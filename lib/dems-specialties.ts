/** Liste de l'utilisateur : planning DEMS Sidi Bel-Abbès 2025/2026, non exhaustif pour l'Algérie.
 * Les correspondances sont indicatives et ne sont pas une preuve de compétence ou de disponibilité. */
export type DemsSpecialty = { id: string; label: string; group: 'Médicales' | 'Chirurgicales' | 'Fondamentales et biologiques' | 'Médecine dentaire'; catalogIds?: string[]; sourceLabels?: string[] };
const medical: [string, string, string[]?][] = [
 ['anesthesiology','Anesthésie-réanimation'], ['pediatric-anesthesia','Anesthésie-réanimation pédiatrique', []], ['cardiology','Cardiologie'], ['dermatology','Dermatologie et vénéréologie'], ['endocrinology','Endocrinologie, diabétologie et maladies métaboliques'], ['epidemiology','Épidémiologie et médecine préventive'], ['gynecology','Gynécologie-obstétrique',['gynecology','obstetrics']], ['hematology','Hématologie'], ['gastroenterology','Hépato-gastroentérologie'], ['infectious-diseases','Infectiologie'], ['internal-medicine','Médecine interne'], ['forensic-medicine','Médecine légale, droit médical et éthique'], ['nuclear-medicine','Médecine nucléaire et imagerie moléculaire'], ['physical-medicine','Médecine physique et réadaptation'], ['sports-medicine','Médecine du sport'], ['occupational-medicine','Médecine du travail'], ['nephrology','Néphrologie'], ['neurology','Neurologie'], ['oncology','Oncologie médicale'], ['ophthalmology','Ophtalmologie'], ['ent','Oto-rhino-laryngologie (ORL)'], ['pediatrics','Pédiatrie'], ['pediatric-psychiatry','Pédopsychiatrie'], ['pulmonology','Pneumo-phtisiologie (pneumo-allergologie)',['pulmonology']], ['psychiatry','Psychiatrie'], ['radiotherapy','Radiothérapie-oncologie'], ['medical-intensive-care','Réanimation médicale'], ['rheumatology','Rhumatologie'],
];
const surgical: [string, string, string[]?][] = [
 ['cardiac-surgery','Chirurgie cardiaque'], ['maxillofacial-surgery','Chirurgie maxillo-faciale'], ['neurosurgery','Chirurgie neurologique (neurochirurgie)'], ['orthopedic-surgery','Chirurgie orthopédique et traumatologie'], ['pediatric-surgery','Chirurgie pédiatrique'], ['plastic-surgery','Chirurgie plastique, reconstructrice, esthétique et brûlologie'], ['thoracic-surgery','Chirurgie thoracique'], ['urology','Chirurgie urologique'], ['vascular-surgery','Chirurgie vasculaire'], ['digestive-surgery','Chirurgie viscérale et digestive',['digestive-surgery','general-surgery']],
];
const fundamental: [string, string, string[]?][] = [
 ['anatomy','Anatomie générale'], ['pathology','Anatomie et cytologie pathologique'], ['biochemistry','Biochimie'], ['transfusion-medicine','Hémobiologie et transfusion sanguine'], ['histo-embryology','Histologie-embryologie et génétique clinique',['histo-embryology','medical-genetics']], ['radiology','Imagerie médicale et radiologie'], ['immunology','Immunologie'], ['microbiology','Microbiologie'], ['neurophysiology','Neurophysiologie clinique',[]], ['parasitology','Parasitologie-mycologie'], ['physiology-cardio','Physiologie clinique cardio-respiratoire et de l’exercice',[]], ['physiology-metabolic','Physiologie clinique métabolique et nutrition',[]],
];
const dental: [string,string,string[]?][] = [ ['odontology','Odontologie conservatrice',[]], ['orthodontics','Orthopédie dento-faciale',[]], ['periodontology','Parodontologie',[]], ['oral-surgery','Pathologie et chirurgie buccales',[]], ['prosthodontics','Prothèse',[]] ];
function group(rows: [string,string,string[]?][], name: DemsSpecialty['group']): DemsSpecialty[] {
 return rows.map(([id,label,ids])=>({ id:`dems:${id}`, label, group:name, catalogIds:ids ?? [id], sourceLabels:[label] }));
}
export const DEMS_SPECIALTIES: DemsSpecialty[] = [...group(medical,'Médicales'),...group(surgical,'Chirurgicales'),...group(fundamental,'Fondamentales et biologiques'),...group(dental,'Médecine dentaire')];
const aliases: Record<string,string[]> = { 'dems:orthodontics': ['Orthodontie'], 'dems:pulmonology': ['Pneumo-allergologie'] };
for (const specialty of DEMS_SPECIALTIES) specialty.sourceLabels?.push(...(aliases[specialty.id] ?? []));
const norm = (value: string) => value.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
export function matchesDemsSpecialty(filter: DemsSpecialty, item: { specialties: string[]; sourceSpecialties?: string }): boolean {
 return !!filter.catalogIds?.some(id=>item.specialties.includes(id)) || (item.sourceSpecialties ?? '').split('|').some(label => filter.sourceLabels?.some(source => norm(label) === norm(source)));
}

/** Catalogue clinique : seules les 38 spécialités médicales et chirurgicales demandées. */
export const CLINICAL_DEMS_SPECIALTIES = DEMS_SPECIALTIES.filter(item => item.group === 'Médicales' || item.group === 'Chirurgicales');
export function clinicalDemsLabels(item: { specialties: string[]; sourceSpecialties?: string }): string[] {
 return CLINICAL_DEMS_SPECIALTIES.filter(filter => matchesDemsSpecialty(filter, item)).map(filter => filter.label);
}
