import assert from 'node:assert/strict';
import { initialState, reducer } from '../lib/dashboard-context';
import type { Action } from '../lib/dashboard-context';
import { reduceContext } from '../lib/reducer/context';
import { shellReducer } from '../lib/reducer/shell';
import { patientsReducer } from '../lib/reducer/patients';
import { consultReducer } from '../lib/reducer/consult';
import { staffReducer } from '../lib/reducer/staff';
import { clinicReducer } from '../lib/reducer/clinic';

const ctx = reduceContext(initialState);
const slices = { shell: shellReducer, patients: patientsReducer, consult: consultReducer, staff: staffReducer, clinic: clinicReducer };

/* Chaque action appartient à une seule tranche : les quatre autres doivent la laisser passer. */
const sample: Record<string, Action> = {
  shell: { type: 'nav', index: 0 },
  patients: { type: 'history', patientId: initialState.patients[0].id },
  consult: { type: 'consultPatch', id: 'x', patch: {} } as Action,
  staff: { type: 'memberDialog', open: true },
  clinic: { type: 'workday', index: 0, on: false },
};
for (const [owner, action] of Object.entries(sample)) {
  for (const [name, slice] of Object.entries(slices)) {
    const result = slice(ctx, action);
    if (name === owner) assert.notEqual(result, null, `${name} doit traiter ${action.type}`);
    else assert.equal(result, null, `${name} ne doit pas traiter ${action.type}`);
  }
}

/* Le réducteur complet couvre ces cinq familles : une action inconnue rend l’état tel quel. */
assert.strictEqual(reducer(initialState, { type: 'actionInexistante' } as unknown as Action), initialState);
assert.notStrictEqual(reducer(initialState, sample.staff), initialState);
assert.notStrictEqual(reducer(initialState, sample.shell), initialState);

/* Le contexte porte les gardes partagées : un profil non médecin ne peut pas éditer une consultation. */
const nurse = initialState.members.find(member => member.role === 'nurse')!;
const nurseCtx = reduceContext({ ...initialState, signedInId: nurse.id });
assert.equal(nurseCtx.editableConsult('consult-inexistante'), undefined);
assert.equal(nurseCtx.canPrescribe('consult-inexistante'), false);
const doctorCtx = reduceContext({ ...initialState, signedInId: initialState.members.find(m => m.principal)!.id });
assert.equal(doctorCtx.canPrescribe('consult-inexistante'), false);

console.log('OK tranches du réducteur : partition des actions, délégation et gardes partagées');
