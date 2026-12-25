import assert from 'node:assert/strict';
import { initialState, reducer } from '../lib/dashboard-context';
import { permissionsOf } from '../lib/mock-data';
import type { PermissionId } from '../lib/mock-data';
const doctor = initialState.members.find(m => m.role === 'doctor')!;
const nurse = initialState.members.find(m => m.role === 'nurse')!;
const patient = initialState.patients[0];
assert(permissionsOf(doctor).includes('records.view'));
assert(!permissionsOf(nurse).includes('records.view'));
const ordinaryDoctor = initialState.members.find(m => m.role === 'doctor' && !m.principal)!;
for (const member of [ordinaryDoctor, nurse]) {
  assert(!permissionsOf({...member, permissions: []}).includes('records.view'));
  assert(permissionsOf({...member, permissions: ['records.view']}).includes('records.view'));
  const denied = {...initialState, signedInId: member.id, members:initialState.members.map(m=>m.id===member.id?{...m,permissions:[]}:m)};
  assert.equal(reducer(denied, {type:'record',id:patient.id}).recordId,null);
  assert.equal(reducer(denied, {type:'openPatientSearch',id:patient.id}).recordId,null);
  const allowed = {...denied, members:denied.members.map(m=>m.id===member.id?{...m,permissions: ['records.view'] as PermissionId[]}:m)};
  assert.equal(reducer(allowed, {type:'record',id:patient.id}).recordId,patient.id);
  assert.equal(reducer(allowed, {type:'openPatientSearch',id:patient.id}).recordId,patient.id);
  assert.equal(reducer(allowed, {type:'record',id:'unknown'}).recordId,null);
  assert.strictEqual(reducer(allowed, {type:'saveDoctorMemo',patientId:patient.id,text:'Interdit'}),allowed);
}
const granted = reducer(initialState, {type:'setPermissions', id:nurse.id, permissions:['records.view','records.edit'], at:'2026-12-10'});
assert(permissionsOf(granted.members.find(m=>m.id===nurse.id)!).includes('records.view'));
assert(!permissionsOf(granted.members.find(m=>m.id===nurse.id)!).includes('records.edit'));
const revoked = reducer(granted, {type:'setPermissions',id:nurse.id, permissions:[], at:'2026-12-10'});
assert(!permissionsOf(revoked.members.find(m=>m.id===nurse.id)!).includes('records.view'));
assert(!permissionsOf({...ordinaryDoctor, permissions:['records.edit']}).includes('records.edit'));
const consult = {id:"test-consult", patientId:patient.id, doctorId:doctor.id, reason:"Test", meds:[], tests:[], imaging:[]} as typeof initialState.consults[number];
const n = {...initialState, signedInId:nurse.id, consultId:consult.id, consults:[consult], members:initialState.members.map(m=>m.id===nurse.id?{...m,permissions: ['records.view'] as PermissionId[]}:m)};
assert.equal(reducer(n, {type:'consult',id:consult.id}).consultId, consult.id);
assert.strictEqual(reducer(n, {type:'consultPatch',id:consult.id,patch:{exam:'interdit'}}), n);
assert.strictEqual(reducer(n, {type:'diagnosis',id:consult.id,code:'test'}), n);
assert.strictEqual(reducer(n, {type:'consultFinish',id:consult.id,time:'12:00'}), n);
assert.strictEqual(reducer(n, {type:'order',id:consult.id,kind:'tests',value:'test'}), n);
console.log('OK dossiers partagés : lecture des deux rôles, écritures infirmier refusées');

const writable = {...initialState,signedInId:ordinaryDoctor.id,members:initialState.members.map(m=>m.id===ordinaryDoctor.id?{...m,permissions: ['records.view','records.edit'] as PermissionId[]}:m)};
assert(reducer(writable,{type:'saveDoctorMemo',patientId:patient.id,text:'Note autorisée'}).doctorMemos.some(m=>m.text==='Note autorisée'));
