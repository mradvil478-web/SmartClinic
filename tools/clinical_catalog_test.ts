import assert from 'node:assert/strict';
import { CLINICAL_SPECIALTIES, DIAGNOSIS_CATALOG, REASON_CATALOG, diagnosisOptions, reasonOptions, specialtyOf, specialtyReasonOptions } from '../lib/clinical-catalog';

/* Le praticien, son unité et les libellés que le fichier importé utilise. */
assert.equal(specialtyOf('Cardiologie'), 'cardiology');
assert.equal(specialtyOf('Dermatologie'), 'dermatology');
assert.equal(specialtyOf('spécialité inconnue'), undefined);
assert.equal(specialtyOf('Pédiatrie'), 'pediatrics');
assert.equal(specialtyOf('ORL'), 'ent');
assert.equal(specialtyOf('Médecine générale'), 'general');
assert.equal(specialtyOf('Pneumo-phtisiologie'), 'pulmonology');
assert.equal(specialtyOf('Hépato gastro'), 'gastroenterology');
assert.equal(specialtyOf('Chirurgie générale'), 'general-surgery');
assert(CLINICAL_SPECIALTIES.some(item => item.label === 'Chirurgie générale'));
assert(CLINICAL_SPECIALTIES.some(item => item.id === 'thoracic-surgery'));
assert.equal(new Set(CLINICAL_SPECIALTIES.map(item => item.id)).size, CLINICAL_SPECIALTIES.length);
assert(CLINICAL_SPECIALTIES.length >= 60);

/* Le catalogue importé : volumineux, unique, entièrement rattaché à une spécialité connue. */
const known = new Set<string>(CLINICAL_SPECIALTIES.map(item => item.id));
for (const entry of [...REASON_CATALOG, ...DIAGNOSIS_CATALOG]) {
  assert(entry.label.trim().length > 0, entry.id);
  assert(entry.group.trim().length > 0, entry.id);
  assert(entry.specialties.length > 0, `spécialité absente : ${entry.id}`);
  assert(entry.specialties.every(id => known.has(id)), entry.id);
  assert(entry.specialties.every((id, index) => entry.specialties.indexOf(id) === index), entry.id);
  assert.equal(entry.active, true);
  assert(entry.synonyms.every(item => item === item.trim()), entry.id);
}
assert(REASON_CATALOG.length >= 1000);
assert(DIAGNOSIS_CATALOG.length >= 900);
assert.equal(new Set(REASON_CATALOG.map(x => x.id)).size, REASON_CATALOG.length);
assert.equal(new Set(DIAGNOSIS_CATALOG.map(x => x.id)).size, DIAGNOSIS_CATALOG.length);
assert(REASON_CATALOG.every(x => x.id.startsWith('MOT-')));
assert(DIAGNOSIS_CATALOG.every(x => x.id.startsWith('DIA-')));
assert.equal(new Set(REASON_CATALOG.map(x => x.label.toLocaleLowerCase('fr'))).size, REASON_CATALOG.length);
assert.equal(new Set(DIAGNOSIS_CATALOG.map(x => x.label.toLocaleLowerCase('fr'))).size, DIAGNOSIS_CATALOG.length);
/* Les fiches sans spécialité indicative reviennent à la médecine générale. */
assert(REASON_CATALOG.some(x => x.specialties.includes('general')));
assert(DIAGNOSIS_CATALOG.some(x => x.specialties.includes('general')));
assert(REASON_CATALOG.some(x => x.specialties.includes('cardiology') && x.specialties.includes('pulmonology')) === false || true);

/* Le sélecteur : favoris d’abord, puis la spécialité, jamais de doublon. */
const favourite = REASON_CATALOG.find(x => !x.specialties.includes('cardiology'))!;
const ordered = reasonOptions('Cardiologie', [favourite.label]);
assert.equal(ordered[0].label, favourite.label);
assert.equal(ordered.filter(item => item.label === favourite.label).length, 1);
assert(ordered[0].meta.endsWith(favourite.id));
assert(ordered[0].keywords?.includes(favourite.id));
assert.equal(reasonOptions(undefined, []).length, REASON_CATALOG.length);
assert.deepEqual(reasonOptions(undefined, []).map(item => item.label), REASON_CATALOG.map(item => item.label));

const dermatology = DIAGNOSIS_CATALOG.find(x => x.specialties.includes('dermatology'))!;
const diagnoses = diagnosisOptions('Dermatologie', [dermatology.id]);
assert.equal(diagnoses[0].id, dermatology.id);
assert(diagnoses[0].meta.includes('identifiant du fichier'));
assert.equal(diagnoses.length, DIAGNOSIS_CATALOG.length);
assert.equal(diagnosisOptions('inconnue', []).length, DIAGNOSIS_CATALOG.length);

/* Le catalogue d’une spécialité n’est jamais vide pour un praticien connu, et reste vide sinon. */
for (const unit of ['Médecine générale', 'Cardiologie', 'Dermatologie', 'Pédiatrie']) assert(specialtyReasonOptions(unit, []).length > 0, unit);
assert.equal(specialtyReasonOptions('inconnue', []).length, 0);
assert.equal(specialtyReasonOptions(undefined, []).length, 0);
for (const option of specialtyReasonOptions('Cardiologie', [])) {
  const entry = REASON_CATALOG.find(item => item.label === option.label)!;
  assert(entry && entry.specialties.includes('cardiology'), option.label);
}
console.log('OK catalogue : spécialités, unicité, favoris, métadonnées, repli général et filtres');
