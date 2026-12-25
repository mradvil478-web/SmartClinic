import assert from 'node:assert/strict';
import { CLINICAL_SPECIALTIES, DIAGNOSIS_CATALOG, REASON_CATALOG, diagnosisOptions, reasonOptions, specialtyOf } from '../lib/clinical-catalog';
assert.equal(specialtyOf('Cardiologie'),'cardiology');
assert.equal(specialtyOf('Dermatologie'),'dermatology');
assert.equal(specialtyOf('spécialité inconnue'),undefined);
assert.equal(specialtyOf('Pédiatrie'),'pediatrics');assert.equal(specialtyOf('ORL'),'ent');
assert(DIAGNOSIS_CATALOG.some(x=>x.code==='J01.9' && x.specialties.includes('ent')));
assert(DIAGNOSIS_CATALOG.some(x=>x.code==='N20.0' && x.specialties.includes('urology')));
assert.equal(new Set(REASON_CATALOG.map(x=>x.id)).size,REASON_CATALOG.length);
assert.equal(new Set(DIAGNOSIS_CATALOG.map(x=>x.id)).size,DIAGNOSIS_CATALOG.length);
assert(REASON_CATALOG.length >= 150);assert(DIAGNOSIS_CATALOG.length >= 45);
assert(REASON_CATALOG.every(x => new Set(x.specialties).size === x.specialties.length));
assert.equal(new Set(DIAGNOSIS_CATALOG.map(x=>x.code)).size,DIAGNOSIS_CATALOG.length);
assert(REASON_CATALOG.some(x=>x.label==='Essoufflement' && x.specialties.includes('cardiology') && x.specialties.includes('pulmonology')));
assert(DIAGNOSIS_CATALOG.some(x=>x.code==='L70.0' && x.label==='Acné vulgaire'));
assert(DIAGNOSIS_CATALOG.every(x=>['demonstration','enrichissement'].includes(x.source) && (x.code.startsWith('local-dx:') ? x.codeSystem==='local-sans-codage' : x.codeSystem==='historique-non-verifie')));
const reasons=reasonOptions('Cardiologie',['Mon motif personnel','Suivi de l’hypertension']);
assert.equal(reasons[0].label,'Mon motif personnel');assert.equal(reasons[1].label,'Suivi de l’hypertension');
assert.equal(reasons.filter(x=>x.label==='Suivi de l’hypertension').length,1);
assert(reasons.some(x=>x.label==='Suivi de l’asthme'));
assert(reasonOptions(undefined,[]).length===REASON_CATALOG.length);
const diagnoses=diagnosisOptions('Dermatologie',['Psoriasis']);assert.equal(diagnoses[0].id,'L40.9');assert(diagnoses.some(x=>x.id==='I10' && x.keywords.includes('HTA')));
assert.equal(diagnosisOptions('inconnue',[]).length,DIAGNOSIS_CATALOG.length);
console.log('OK catalogue démo, priorités, synonymes, identité et accès global');

// Les spécialités supplémentaires sont proposées même si leur contenu reste à enrichir.
assert(CLINICAL_SPECIALTIES.some(item => item.label === 'Chirurgie générale'));
assert.equal(specialtyOf('Chirurgie générale'), 'general-surgery');
assert.equal(new Set(CLINICAL_SPECIALTIES.map(item => item.id)).size, CLINICAL_SPECIALTIES.length);
assert(DIAGNOSIS_CATALOG.some(item => item.code === 'J30.4' && item.specialties.includes('ent')));

assert.equal(specialtyOf('Gynécologie obstétrique'), 'gynecology');
assert.equal(specialtyOf('Pneumo-phtisiologie'), 'pulmonology');
assert.equal(specialtyOf('Hépato gastro'), 'gastroenterology');
assert.equal(specialtyOf('Épidémiologie et médecine préventive'), 'epidemiology');
assert.equal(specialtyOf('Infectiologie'), 'infectious-diseases');
assert.equal(specialtyOf('Chirurgie neurologique'), 'neurosurgery');
assert(CLINICAL_SPECIALTIES.some(item => item.id === 'thoracic-surgery'));

const cystitis = diagnosisOptions('Urologie', []).find(item => item.id === 'local-dx:cystitis');
assert(cystitis && cystitis.meta.includes('identifiant du fichier local-dx:cystitis'));
assert(!cystitis.meta.includes('sans code médical'));
assert(DIAGNOSIS_CATALOG.some(item => item.label === 'Otite moyenne' && item.specialties.includes('ent')));
assert(REASON_CATALOG.some(item => item.label === 'Fièvre chez l’enfant' && item.specialties.includes('pediatrics')));
assert.equal(new Set(REASON_CATALOG.map(x => x.label.toLocaleLowerCase('fr'))).size, REASON_CATALOG.length);

// Dermatologie : entrées locales distinctes, synonymes et priorités du sélecteur.
const skinReasons = REASON_CATALOG.filter(item => item.specialties.includes('dermatology'));
const skinDiagnoses = DIAGNOSIS_CATALOG.filter(item => item.specialties.includes('dermatology'));
assert(skinReasons.length >= 50 && skinDiagnoses.length >= 35);
for (const label of ['Rougeur de la peau', 'Contrôle après biopsie cutanée', 'Ongle épaissi ou déformé']) assert(skinReasons.some(item => item.label === label));
for (const code of ['local-dx:impetigo', 'local-dx:scabies', 'local-dx:onychomycosis', 'local-dx:hidradenitis']) assert(skinDiagnoses.some(item => item.code === code && item.codeSystem === 'local-sans-codage'));
const dermatologyOptions = diagnosisOptions('Dermatologie et vénéréologie', []);
assert(dermatologyOptions.find(item => item.id === 'local-dx:hidradenitis')?.keywords.includes('Verneuil'));
assert(dermatologyOptions.find(item => item.id === 'local-dx:onychomycosis')?.keywords.includes('mycose'));
assert(dermatologyOptions.findIndex(item => item.id === 'local-dx:impetigo') < dermatologyOptions.findIndex(item => item.id === 'I10'));
assert(reasonOptions('Dermatologie', []).some(item => item.label === 'Lésion cutanée qui saigne'));

// Les nouveaux termes restent partagés, sans code officiel et sans exclure les autres spécialités.
for (const label of ['Soif inhabituelle', 'Douleur abdominale chez l’enfant', 'Écoulement de l’oreille', 'Sang dans les selles']) assert(REASON_CATALOG.some(item => item.label === label));
for (const code of ['local-dx:gastroenteritis', 'local-dx:venous-thrombosis', 'local-dx:gestational-diabetes']) assert(DIAGNOSIS_CATALOG.some(item => item.code === code && item.codeSystem === 'local-sans-codage'));
const gastro = DIAGNOSIS_CATALOG.find(item => item.code === 'local-dx:gastroenteritis');
assert(gastro?.specialties.includes('pediatrics') && gastro.specialties.includes('gastroenterology'));
assert(diagnosisOptions('Chirurgie vasculaire', []).find(item => item.id === 'local-dx:venous-thrombosis')?.keywords.includes('phlébite'));
assert(reasonOptions('Pneumologie', []).find(item => item.label === 'Expectoration de sang')?.keywords?.includes('hémoptysie'));
assert(reasonOptions('Pneumologie', []).some(item => item.label === 'Sang dans les selles'));
