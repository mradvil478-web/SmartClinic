import assert from 'node:assert/strict';
import {initialState, reducer} from '../lib/dashboard-context';
const patient=initialState.patients[0], doctor=initialState.members.find(m=>m.id===initialState.signedInId)!;
let s=reducer({...initialState,recordId:patient.id},{type:'startConsult',patientId:patient.id,doctorId:doctor.id,reason:'Consultation',startedAtMs:Date.now()});
const id=s.consultId!;s=reducer(s,{type:'consultPrescriptionInstructions',id,text:'Consignes historiques conservées'});
assert.equal(s.consults.find(c=>c.id===id)?.prescriptionInstructions,'Consignes historiques conservées');
s=reducer(s,{type:'consultPatch',id,patch:{exam:'Examen'}});assert.equal(s.consults.find(c=>c.id===id)?.prescriptionInstructions,'Consignes historiques conservées');
s=reducer(s,{type:'consultFinish',id,time:'10:00'});assert.equal(s.consults.find(c=>c.id===id)?.prescriptionInstructions,'Consignes historiques conservées');
console.log('OK données historiques des consignes préservées');
