import assert from 'node:assert/strict';
import { DEMS_SPECIALTIES, matchesDemsSpecialty } from '../lib/dems-specialties';
import { REASON_CATALOG, DIAGNOSIS_CATALOG } from '../lib/clinical-catalog';
import imported from '../data/clinical-catalog-import.json';

/* La liste DEMS : cinq groupes, 55 intitulés, aucun doublon d’identifiant. */
const counts = (group: string) => DEMS_SPECIALTIES.filter(x => x.group === group).length;
assert.equal(counts('Médicales'), 28);
assert.equal(counts('Chirurgicales'), 10);
assert.equal(counts('Fondamentales et biologiques'), 12);
assert.equal(counts('Médecine dentaire'), 5);
assert.equal(new Set(DEMS_SPECIALTIES.map(x => x.id)).size, 55);

const find = (id: string) => DEMS_SPECIALTIES.find(x => x.id === `dems:${id}`)!;
/* Les correspondances réelles du fichier importé, et les règles prudentes. */
assert(REASON_CATALOG.some(x => matchesDemsSpecialty(find('cardiology'), x)));
assert(DIAGNOSIS_CATALOG.some(x => matchesDemsSpecialty(find('dermatology'), x)));
assert(REASON_CATALOG.some(x => matchesDemsSpecialty(find('pulmonology'), x)));
assert(!matchesDemsSpecialty(find('pediatric-anesthesia'), { specialties: ['anesthesiology'], sourceSpecialties: 'Anesthésie-réanimation' }));
assert(!matchesDemsSpecialty(find('orthodontics'), { specialties: [], sourceSpecialties: 'Médecine dentaire' }));
assert(matchesDemsSpecialty(find('orthodontics'), { specialties: [], sourceSpecialties: 'Orthodontie' }));
assert(matchesDemsSpecialty(find('digestive-surgery'), { specialties: ['general-surgery'] }));
/* Une spécialité dentaire n’a pas d’entrée clinique : le catalogue ne l’alimente pas. */
assert(![...REASON_CATALOG, ...DIAGNOSIS_CATALOG].some(x => matchesDemsSpecialty(find('periodontology'), x)));
console.log('OK 55 spécialités DEMS par groupe, filtres et correspondances prudentes');

import { CLINICAL_DEMS_SPECIALTIES, clinicalDemsLabels } from '../lib/dems-specialties';
assert.equal(CLINICAL_DEMS_SPECIALTIES.length, 38);
assert(CLINICAL_DEMS_SPECIALTIES.every(x => x.group === 'Médicales' || x.group === 'Chirurgicales'));
const allowed = new Set(CLINICAL_DEMS_SPECIALTIES.map(x => x.label));
for (const item of [...REASON_CATALOG, ...DIAGNOSIS_CATALOG]) for (const label of clinicalDemsLabels(item)) assert(allowed.has(label), label);
/* Le catalogue garde toutes les lignes du fichier, qu’elles aient ou non une spécialité DEMS. */
assert.equal(REASON_CATALOG.length, imported.rows.filter(row => row.type === 'Motif').length);
assert.equal(DIAGNOSIS_CATALOG.length, imported.rows.filter(row => row.type === 'Diagnostic').length);
console.log('OK catalogue limité aux 38 spécialités sans supprimer les entrées');
