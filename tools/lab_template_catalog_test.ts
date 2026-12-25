import assert from 'node:assert/strict';
import { LAB_TEMPLATES } from '../lib/mock-data';
import { LAB_CATALOGUE } from '../lib/lab-catalog';
import { initialState, reducer } from '../lib/dashboard-context';
const names = new Set(LAB_CATALOGUE.map(row => row.name));
for (const model of LAB_TEMPLATES) {
 assert(model.example); assert(model.tests.length); assert.equal(new Set(model.tests).size,model.tests.length);
 for (const name of model.tests) assert(names.has(name),`${model.title}: ${name}`);
}
const hta=LAB_TEMPLATES.find(m=>m.id==='lt-1')!;
for (const test of ['Cholestérol total','Cholestérol HDL','Cholestérol LDL','Triglycérides','Sodium sanguin','Potassium sanguin']) assert(hta.tests.includes(test));
assert(!hta.tests.includes('Bilan lipidique')); assert(!hta.tests.includes('Ionogramme sanguin'));
const custom={type:'labTemplateAdd' as const,doctorId:initialState.signedInId,title:'Mon modèle conservé',tests:['Bilan lipidique']};
const state=reducer(initialState,custom);assert.deepEqual(state.labTemplates[0].tests,['Bilan lipidique']); assert(!state.labTemplates[0].example);
console.log('OK modèles exemples, catalogue exact et données personnelles inchangées');
