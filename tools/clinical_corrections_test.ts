import assert from 'node:assert/strict';
import { initialState, reducer } from '../lib/dashboard-context';
import { fileOf } from '../lib/mock-data';
import { DIAGNOSIS_CATALOG } from '../lib/clinical-catalog';

const doctor = initialState.members.find(m => m.principal)!;
const nurse = initialState.members.find(m => m.role === 'nurse')!;
const patient = initialState.patients.find(p => fileOf(p).allergies.length && fileOf(p).pathologies.length)!;
const allergy = fileOf(patient).allergies[0], pathology = fileOf(patient).pathologies[0];
const state = { ...initialState, signedInId: doctor.id };

const correctedState = reducer(state, { type: 'allergyCorrect', patientId: patient.id, id: allergy.id, name: 'Correction test', kind: allergy.kind, reaction: 'Réaction test', reason: 'Erreur de saisie' });
const corrected = fileOf(correctedState.patients.find(p => p.id === patient.id)!).allergies.find(x => x.id === allergy.id)!;
assert.equal(corrected.name, 'Correction test');
assert.equal(corrected.since, allergy.since);
assert.equal(corrected.doctorId, allergy.doctorId);
assert.equal(corrected.reaction, 'Réaction test');
assert.equal(corrected.audit?.at(-1)?.reason, 'Erreur de saisie');
assert.equal(corrected.audit?.at(-1)?.action, 'correction');

/* Le diagnostic doit exister au catalogue : la correction ne fabrique pas de nom libre. */
const taken = new Set(fileOf(patient).pathologies.flatMap(item => [item.diagnosisId, item.name.toLocaleLowerCase('fr')]));
const diagnosis = DIAGNOSIS_CATALOG.find(item => !taken.has(item.id) && !taken.has(item.label.toLocaleLowerCase('fr')))!;
const pathologyState = reducer(state, { type: 'pathologyCorrect', patientId: patient.id, id: pathology.id, diagnosisId: diagnosis.id, reason: 'Précision du diagnostic' });
const correctedPathology = fileOf(pathologyState.patients.find(item => item.id === patient.id)!).pathologies.find(item => item.id === pathology.id)!;
assert.equal(correctedPathology.name, diagnosis.label);
assert.equal(correctedPathology.diagnosisId, diagnosis.id);
assert.deepEqual(correctedPathology.events, pathology.events);
assert.equal(correctedPathology.audit?.at(-1)?.after, diagnosis.label);
assert.strictEqual(reducer(state, { type: 'pathologyCorrect', patientId: patient.id, id: pathology.id, diagnosisId: 'inconnu', reason: 'Test' }), state);

/* Un motif vide, une correction absente ou un profil non autorisé ne changent rien — sans lever. */
assert.strictEqual(reducer(state, { type: 'allergyCorrect', patientId: patient.id, id: allergy.id, name: 'Sans motif', kind: allergy.kind, reaction: '', reason: '   ' }), state);
assert.strictEqual(reducer(state, { type: 'pathologyCorrect', patientId: patient.id, id: pathology.id, diagnosisId: diagnosis.id, reason: '' }), state);
assert.strictEqual(reducer(state, { type: 'allergyCorrect', patientId: patient.id, id: allergy.id, name: 'Sans motif' } as never), state);
assert.strictEqual(reducer(state, { type: 'pathologyCorrect', patientId: patient.id, id: pathology.id, diagnosisId: diagnosis.id } as never), state);

const denied = { ...state, signedInId: nurse.id };
assert.strictEqual(reducer(denied, { type: 'allergyCorrect', patientId: patient.id, id: allergy.id, name: 'Refus', kind: 'allergy', reaction: '', reason: 'Test' }), denied);
assert.strictEqual(reducer(denied, { type: 'pathologyCorrect', patientId: patient.id, id: pathology.id, diagnosisId: diagnosis.id, reason: 'Test' }), denied);
console.log('OK corrections : auteur/date, journal, diagnostic du catalogue, permissions et robustesse');
