import assert from 'node:assert/strict';
import {initialState,reducer} from '../lib/dashboard-context';
const consultation={serial:42} as (typeof initialState.consults)[number];
const state={...initialState,consults:[{...consultation,serial:42}],prescription:{...initialState.prescription,next:43}};
for(const next of [0,-1,1,42,2.5,NaN,Infinity,Number.MAX_SAFE_INTEGER])assert.strictEqual(reducer(state,{type:'prescriptionSetup',patch:{next}}),state);
const updated=reducer(state,{type:'prescriptionSetup',patch:{next:100}});assert.equal(updated.prescription.next,100);assert.equal(updated.consults[0].serial,42);
const actor=state.members.find(m=>m.role==='doctor'&&!m.principal)!;const denied={...state,signedInId:actor.id,members:state.members.map(m=>m.id===actor.id?{...m,permissions:['records.view' as const]}:m)};assert.strictEqual(reducer(denied,{type:'prescriptionSetup',patch:{next:100}}),denied);
console.log('OK séquence, numéros attribués et permission');
