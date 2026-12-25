import source from "@/data/clinical-catalog-import.json";
import { DEMS_SPECIALTIES } from "./dems-specialties";
/** Catalogue local de démonstration : incomplet, non officiel et non validé cliniquement.
 * Les codes historiques sont conservés tels quels ; ils ne constituent pas une version CIM vérifiée. */

export type Specialty = "general" | "cardiology" | "dermatology" | "pulmonology" | "endocrinology" | "neurology" | "rheumatology" | "nephrology" | "gastroenterology" | "hematology" | "ophthalmology" | "mental-health" | "ent" | "gynecology" | "pediatrics" | "urology" | "allergology" | "anesthesiology" | "geriatrics" | "infectious-diseases" | "internal-medicine" | "emergency-medicine" | "occupational-medicine" | "physical-medicine" | "oncology" | "psychiatry" | "radiology" | "general-surgery" | "orthopedic-surgery" | "cardiac-surgery" | "vascular-surgery" | "digestive-surgery" | "neurosurgery" | "pediatric-surgery" | "plastic-surgery" | "maxillofacial-surgery" | "obstetrics" | "neonatology" | "nuclear-medicine" | "pathology" | "medical-genetics" | "public-health" | "addictology" | "palliative-care" | "epidemiology" | "forensic-medicine" | "sports-medicine" | "radiotherapy" | "thoracic-surgery" | "pediatric-psychiatry" | "medical-intensive-care" | "anatomy" | "biochemistry" | "medical-biophysics" | "transfusion-medicine" | "histo-embryology" | "immunology" | "microbiology" | "parasitology" | "clinical-pharmacology" | "physiology" | "angiology" | "medical-biology" | "stomatology";
export const CLINICAL_SPECIALTIES: { id: Specialty; label: string }[] = [
  { id: "general", label: "Médecine générale" },
  { id: "cardiology", label: "Cardiologie" },
  { id: "dermatology", label: "Dermatologie" },
  { id: "pulmonology", label: "Pneumologie" },
  { id: "endocrinology", label: "Endocrinologie" },
  { id: "neurology", label: "Neurologie" },
  { id: "rheumatology", label: "Rhumatologie" },
  { id: "nephrology", label: "Néphrologie" },
  { id: "gastroenterology", label: "Gastroentérologie" },
  { id: "hematology", label: "Hématologie" },
  { id: "ophthalmology", label: "Ophtalmologie" },
  { id: "mental-health", label: "Santé mentale" },
  { id: "ent", label: "ORL" },
  { id: "gynecology", label: "Gynécologie" },
  { id: "pediatrics", label: "Pédiatrie" },
  { id: "urology", label: "Urologie" },
  { id: "addictology", label: "Addictologie" },
  { id: "allergology", label: "Allergologie" },
  { id: "anesthesiology", label: "Anesthésie-réanimation" },
  { id: "cardiac-surgery", label: "Chirurgie cardiaque" },
  { id: "digestive-surgery", label: "Chirurgie digestive" },
  { id: "general-surgery", label: "Chirurgie générale" },
  { id: "maxillofacial-surgery", label: "Chirurgie maxillo-faciale" },
  { id: "orthopedic-surgery", label: "Chirurgie orthopédique et traumatologie" },
  { id: "pediatric-surgery", label: "Chirurgie pédiatrique" },
  { id: "plastic-surgery", label: "Chirurgie plastique et reconstructrice" },
  { id: "vascular-surgery", label: "Chirurgie vasculaire" },
  { id: "medical-genetics", label: "Génétique médicale" },
  { id: "geriatrics", label: "Gériatrie" },
  { id: "infectious-diseases", label: "Maladies infectieuses" },
  { id: "emergency-medicine", label: "Médecine d’urgence" },
  { id: "occupational-medicine", label: "Médecine du travail" },
  { id: "internal-medicine", label: "Médecine interne" },
  { id: "nuclear-medicine", label: "Médecine nucléaire" },
  { id: "physical-medicine", label: "Médecine physique et de réadaptation" },
  { id: "neonatology", label: "Néonatologie" },
  { id: "neurosurgery", label: "Neurochirurgie" },
  { id: "obstetrics", label: "Obstétrique" },
  { id: "oncology", label: "Oncologie" },
  { id: "pathology", label: "Anatomie et cytologie pathologiques" },
  { id: "psychiatry", label: "Psychiatrie" },
  { id: "radiology", label: "Radiologie et imagerie médicale" },
  { id: "public-health", label: "Santé publique" },
  { id: "palliative-care", label: "Soins palliatifs" },
  { id: "epidemiology", label: "Épidémiologie et médecine préventive" },
  { id: "forensic-medicine", label: "Médecine légale" },
  { id: "sports-medicine", label: "Médecine du sport" },
  { id: "radiotherapy", label: "Radiothérapie" },
  { id: "thoracic-surgery", label: "Chirurgie thoracique" },
  { id: "pediatric-psychiatry", label: "Pédopsychiatrie" },
  { id: "medical-intensive-care", label: "Réanimation médicale" },
  { id: "anatomy", label: "Anatomie générale" },
  { id: "biochemistry", label: "Biochimie" },
  { id: "medical-biophysics", label: "Biophysique médicale" },
  { id: "transfusion-medicine", label: "Hémobiologie et transfusion sanguine" },
  { id: "histo-embryology", label: "Histo-embryologie" },
  { id: "immunology", label: "Immunologie" },
  { id: "microbiology", label: "Microbiologie" },
  { id: "parasitology", label: "Parasitologie" },
  { id: "clinical-pharmacology", label: "Pharmacologie clinique" },
  { id: "physiology", label: "Physiologie et explorations fonctionnelles" },
  { id: "angiology", label: "Angiologie" },
  { id: "medical-biology", label: "Biologie médicale" },
  { id: "stomatology", label: "Stomatologie" },
];
export const CATALOG_VERSION = "import" as const;
export type CatalogEntry = { id: string; label: string; group: string; specialties: Specialty[]; synonyms: string[]; active: boolean; sourceSpecialties: string; };
export type DiagnosisEntry = CatalogEntry & { code: string };
export const CLINICAL_CATALOG_SOURCE_SHA256 = source.sha256;
const norm = (text: string) => text.toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

/** Only recognized labels are mapped. An unknown specialty never hides the common catalogue. */
const specialties: Record<string, Specialty> = {
  urgencesmedicochirurgicales:"emergency-medicine", reanimation:"medical-intensive-care", chirurgieplastiqueetbrulologie:"plastic-surgery", chirurgieplastiquereconstructriceesthetiqueetbrulologie:"plastic-surgery", medecinelegaledroitmedicaletethique:"forensic-medicine", dermatologieetvenereologie:"dermatology", endocrinologiediabetologieetnutrition:"endocrinology", diabetologieendocrinologie:"endocrinology", endocrinologieetdiabetologie:"endocrinology", gastroenterologieethepatologie:"gastroenterology", chirurgiepediatrique:"pediatric-surgery", chirurgieinfantile:"pediatric-surgery", chirurgievisceraleetdigestive:"digestive-surgery", chirurgieplastiquereconstructriceetesthetique:"plastic-surgery", gynecologiemedicale:"gynecology", otorhinolaryngologieorl:"ent", immunologieclinique:"immunology", medecinephysiqueetreadaptation:"physical-medicine", medecinepreventiveetsantepublique:"epidemiology", oncologieradiotherapie:"radiotherapy", radiotherapieoncologie:"radiotherapy", medecinenucleaireetimageriemoleculaire:"nuclear-medicine", imageriemedicaleetradiologie:"radiology", biophysique:"medical-biophysics", physiologie:"physiology", gynecologieobstetrique:"gynecology", pneumophtisiologie:"pulmonology", hepatogastro:"gastroenterology", hepatogastroenterologie:"gastroenterology", infectiologie:"infectious-diseases", oncologiemedicale:"oncology", chirurgieneurologique:"neurosurgery", chirurgieorthopedique:"orthopedic-surgery", chirurgiecardiovasculaire:"cardiac-surgery", chirurgieurologique:"urology", reeducationfonctionnelle:"physical-medicine", anatomiepathologique:"pathology", generalmedicine:"general", cardiologie:"cardiology", cardiology:"cardiology", dermatologie:"dermatology", dermatology:"dermatology", pneumologie:"pulmonology", pulmonology:"pulmonology", endocrinologie:"endocrinology", neurologie:"neurology", rhumatologie:"rheumatology", nephrologie:"nephrology", gastroenterologie:"gastroenterology", hematologie:"hematology", ophtalmologie:"ophthalmology", santementale:"mental-health", medecinegenerale:"general", orl:"ent", otorhinolaryngologie:"ent", gynecologie:"gynecology", pediatrie:"pediatrics", urologie:"urology" };
export const specialtyOf = (unit?: string): Specialty | undefined => {
  const key = norm(unit ?? "");
  const mapped = specialties[key] ?? CLINICAL_SPECIALTIES.find(item => norm(item.label) === key)?.id;
  if (mapped) return mapped;
  const listed = DEMS_SPECIALTIES.find(item => item.sourceLabels?.some(label => norm(label) === key));
  return listed?.catalogIds?.find((id): id is Specialty => CLINICAL_SPECIALTIES.some(specialty => specialty.id === id));
};

/** Associations de spécialité issues des libellés du fichier ; aucune entrée n'est enrichie. */
const idsForSource = (value: string): Specialty[] => {
  const ids = value.split("|").flatMap(label => {
    const trimmed = label.trim(); if (!trimmed) return [];
    const direct = specialtyOf(trimmed);
    const fromList = DEMS_SPECIALTIES.find(s => s.sourceLabels?.some(sourceLabel => norm(sourceLabel) === norm(trimmed)));
    const unambiguous = fromList?.catalogIds?.length === 1 ? fromList.catalogIds : [];
    return (direct ? [direct] : unambiguous).filter((id): id is Specialty => CLINICAL_SPECIALTIES.some(item => item.id === id));
  });
  return [...new Set(ids)];
};
const convert = (row: typeof source.rows[number]): CatalogEntry => ({
  id: row.identifiant, label: row.libellé, group: row.groupe, specialties: idsForSource(row.spécialités_indicatives),
  sourceSpecialties: row.spécialités_indicatives, synonyms: row.synonymes.split("|").map(s => s.trim()).filter(Boolean), active: true,
});
export const REASON_CATALOG: CatalogEntry[] = source.rows.filter(row => row.type === "Motif").map(convert);
export const DIAGNOSIS_CATALOG: DiagnosisEntry[] = source.rows.filter(row => row.type === "Diagnostic").map(row => ({ ...convert(row), code: row.identifiant }));
/** Ancienne note historique, utilisée uniquement pour les données historiques déjà enregistrées. */
export const diagnosisNotes: Record<string, string> = { "K21.0": "Association historique à vérifier : le libellé ne précise pas la présence d’une œsophagite." };
export function patientFollowUpOptions() {
  const seen = new Set<string>();
  return DIAGNOSIS_CATALOG.flatMap(item => {
    const key = norm(item.label); if (!key || seen.has(key)) return []; seen.add(key);
    return [{ id: item.label, label: item.label, meta: `${item.group} · diagnostic du catalogue`, keywords: [item.id, ...item.synonyms].join(" ") }];
  });
}
export function reasonOptions(unit: string | undefined, personal: string[]): {id:string; label:string; meta:string; keywords?:string}[] {
  const specialty = specialtyOf(unit); const favorite = new Set(personal.map(norm));
  return REASON_CATALOG.map((item,index)=>({item,index})).sort((a,b)=>Number(favorite.has(norm(b.item.label)))-Number(favorite.has(norm(a.item.label))) || Number(!!specialty && b.item.specialties.includes(specialty))-Number(!!specialty && a.item.specialties.includes(specialty)) || a.index-b.index)
    .map(({item})=>({id:item.label,label:item.label,meta:`${item.group} · ${item.id}`,keywords:[item.id,...item.synonyms].join(" ")}));
}
export function specialtyReasonOptions(unit: string | undefined, personal: string[]): {id:string; label:string; meta:string; keywords?:string}[] {
  const specialty = specialtyOf(unit); if (!specialty) return [];
  const allowed = new Set(REASON_CATALOG.filter(item => item.specialties.includes(specialty)).map(item => norm(item.label)));
  return reasonOptions(unit, personal).filter(item => allowed.has(norm(item.label)));
}
export function diagnosisOptions(unit: string | undefined, personal: string[]) {
  const specialty = specialtyOf(unit); const favorite = new Set(personal.map(norm));
  return DIAGNOSIS_CATALOG.map((item,index)=>({item,index})).sort((a,b)=>{
    const rank=(item:DiagnosisEntry)=>favorite.has(norm(item.id)) || favorite.has(norm(item.label)) ? 0 : specialty && item.specialties.includes(specialty) ? 1 : 2;
    return rank(a.item)-rank(b.item) || a.index-b.index;
  }).map(({item})=>({id:item.id,label:item.label,meta:`${item.group} · identifiant du fichier ${item.id}`,keywords:[item.id,...item.synonyms].join(" ")}));
}
