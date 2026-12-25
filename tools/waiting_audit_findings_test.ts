import assert from 'node:assert/strict';
import {initialState,reducer,roomOccupantOf} from '../lib/dashboard-context';
const patient=initialState.patients.find(p=>p.name==='Amira Haddad')!;
const base={...initialState,scheduleBookings:[],recordId:patient.id};
const arrived=reducer(base,{type:'walkIn',patientId:patient.id,doctorId:'m-1',reason:'',at:Date.now()});
assert.equal(arrived.queueChecked.length,1);
const called=reducer(arrived,{type:'queueCall',passageId:arrived.queueChecked[0].id});
assert.equal(roomOccupantOf(called,'m-1')?.source,'waiting');
const started=reducer(reducer(called,{type:'queueConfirmRoomArrival',passageId:called.queueChecked.find(e=>called.queueCalled.includes(e.id))!.id}),{type:'startConsult',patientId:patient.id,doctorId:'m-1',reason:'Consultation',startedAtMs:Date.now()});
assert(started.consultId);assert.equal(roomOccupantOf(started,'m-1')?.source,'consultation');
const finished=reducer(started,{type:'consultFinish',id:started.consultId!,time:'12:00',endedAtMs:Date.now()});
assert.equal(roomOccupantOf(finished,'m-1'),null);assert(finished.queueDone.includes(arrived.queueChecked[0].id));
const renamed=reducer(arrived,{type:'updatePatientDetails',patientId:patient.id,firstName:'Amira',lastName:'Nouveau',born:'1990-01-01',sex:'Femme',phone:'',email:'',blood:'',doctorId:''});
assert.equal(renamed.patients.find(p=>p.id===patient.id)?.name,'Amira Nouveau');assert.equal(renamed.queueChecked[0].patientId,patient.id);const renamedCalled=reducer(renamed,{type:'queueCall',passageId:renamed.queueChecked[0].id});assert.equal(roomOccupantOf(renamedCalled,'m-1')?.name,'Amira Nouveau');
console.log('OK fin de consultation synchronisée et identité liée au dossier');

const resetBlocked=reducer(called,{type:'queueReset'});assert.equal(resetBlocked.queueCalled.length,1);
const removed=reducer(arrived,{type:'queueRemove',passageId:arrived.queueChecked[0].id});assert(removed.queueCancelled.includes(arrived.queueChecked[0].id));assert.equal(reducer(removed,{type:'queueCall',passageId:arrived.queueChecked[0].id}).queueCalled.length,0);assert.equal(reducer(called,{type:'queueRemove',passageId:arrived.queueChecked[0].id}).queueCancelled.length,0);
