import assert from 'node:assert/strict';
import {initialState,reducer,agendaCheckInError,roomOccupantOf} from '../lib/dashboard-context';
import {generateAgendaSlots} from '../lib/agenda-slots';
const R=Date;class D extends R {constructor(...a:ConstructorParameters<typeof Date>){super(...(a.length?a:['2026-12-10T07:00:00'] as [string]))}static now(){return new R('2026-12-10T07:00:00').getTime()}}globalThis.Date=D as DateConstructor;
try{
 const hours={...initialState.hours,days:initialState.hours.days.map(d=>({...d,on:true,open:'08:00',close:'17:00'}))};
 const p=initialState.patients.find(p=>p.id==='p-1')!, other={...p,id:'homonym',mrn:'homonym'};
 let state={...initialState,hours,patients:[...initialState.patients,other],scheduleBookings:[],recordId:p.id};
 const slots=generateAgendaSlots('2026-12-10',state).filter(s=>s.doctorId==='m-1');
 const [first,second]=slots;state={...state,scheduleBookings:[{slotId:first.id,doctorId:'m-1',patientId:p.id},{slotId:second.id,doctorId:'m-1',patientId:p.id}]};
 assert.equal(agendaCheckInError(state,first.id,p.id),null);
 const firstChecked=reducer(state,{type:'checkInAgenda',slotId:first.id,patientId:p.id,at:D.now()});let passage=firstChecked.queueChecked[0];assert(agendaCheckInError(firstChecked,second.id,p.id));
 const cancelled=reducer(firstChecked,{type:'queueRemove',passageId:passage.id});assert.equal(agendaCheckInError(cancelled,first.id,p.id),null);
 const again=reducer(cancelled,{type:'checkInAgenda',slotId:first.id,patientId:p.id,at:D.now()});assert.notEqual(again.queueChecked[1].id,passage.id);passage=again.queueChecked[1];
 const called=reducer(again,{type:'queueCall',passageId:passage.id});assert.equal(roomOccupantOf(called,'m-1')?.patientId,p.id);
 const started=reducer(reducer(called,{type:'queueConfirmRoomArrival',passageId:called.queueChecked.find(e=>called.queueCalled.includes(e.id))!.id}),{type:'startConsult',patientId:p.id,doctorId:'m-1',reason:'Consultation',startedAtMs:D.now()});assert(started.consultId);const finished=reducer(started,{type:'consultFinish',id:started.consultId!,time:'07:05'});assert(finished.queueDone.includes(passage.id));assert.equal(roomOccupantOf(finished,'m-1'),null);assert.equal(agendaCheckInError(finished,second.id,p.id),null);assert(agendaCheckInError(finished,first.id,p.id));
 const next=reducer(finished,{type:'checkInAgenda',slotId:second.id,patientId:p.id,at:D.now()});assert.equal(next.queueChecked.length,3);assert.notEqual(next.queueChecked[2].id,passage.id);
 const duplicateCall=reducer(next,{type:'queueCall',passageId:next.queueChecked[2].id});assert.equal(roomOccupantOf(duplicateCall,'m-1')?.patientId,p.id);
 assert.equal(reducer(duplicateCall,{type:'queueReset'}).queueChecked.length,3);
 console.log('OK passages identifiés : homonymes, retrait, nouvelle arrivée, consultation, rendez-vous multiples et reset protégé');
}finally{globalThis.Date=R}
