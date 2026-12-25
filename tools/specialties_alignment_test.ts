import assert from 'node:assert/strict';
import { CLINICAL_SPECIALTIES, specialtyOf } from '../lib/clinical-catalog';
import { SPECIALTIES } from '../lib/specialties';
for (const item of CLINICAL_SPECIALTIES) assert(SPECIALTIES.some(option => specialtyOf(option.id) === item.id), `Spécialité absente des sélecteurs : ${item.label}`);
for (const label of ['Pédopsychiatrie', 'Réanimation médicale', 'Anatomie générale', 'Hémobiologie et transfusion sanguine', 'Pharmacologie clinique']) assert(CLINICAL_SPECIALTIES.some(item => item.label === label));
for (const [label, id] of [['Chirurgie infantile', 'pediatric-surgery'], ['Gynécologie-obstétrique', 'gynecology'], ['Dermatologie et vénéréologie', 'dermatology'], ['Oto-rhino-laryngologie (ORL)', 'ent'], ['Chirurgie viscérale et digestive', 'digestive-surgery']]) assert.equal(specialtyOf(label), id);
assert(SPECIALTIES.every(item => specialtyOf(item.id)), 'Tout libellé proposé doit être reconnu par le catalogue');
assert.equal(new Set(SPECIALTIES.map(item => item.id)).size, SPECIALTIES.length);
console.log('OK spécialités clinique, cabinet et médecin ; anciens libellés et alias');
