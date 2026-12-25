import assert from 'node:assert/strict';
import { REASON_CATALOG, specialtyOf, specialtyReasonOptions } from '../lib/clinical-catalog';
for (const unit of ['Cardiologie','Dermatologie','Pneumologie','Médecine générale']) {
 const specialty = specialtyOf(unit)!;
 const options = specialtyReasonOptions(unit,['Motif personnel sans spécialité','Suivi de l’asthme']);
 assert(options.length > 0, unit);
 for (const option of options) assert(REASON_CATALOG.some(entry=>entry.label===option.label && entry.active && entry.specialties.includes(specialty)),`${unit}: ${option.label}`);
}
assert(specialtyReasonOptions('Cardiologie',[]).some(x=>x.label==='Palpitations'));
assert(!specialtyReasonOptions('Cardiologie',['Suivi de l’asthme']).some(x=>x.label==='Suivi de l’asthme'));
assert(specialtyReasonOptions('Dermatologie',[]).some(x=>x.label==='Poussée d’eczéma'));
assert.equal(specialtyReasonOptions('inconnue',['Mon motif']).length,0);
console.log('OK motifs filtrés par spécialité, sans repli général');
