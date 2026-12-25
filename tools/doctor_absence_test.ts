import assert from 'node:assert/strict';
import { absenceError, absenceOverlaps, doctorUnavailable, type DoctorAbsence } from '../lib/doctor-absence';
import { agendaSlotsForDates, generateAgendaSlots, resolveAgendaSlot } from '../lib/agenda-slots';
import { recordSlotAvailable } from '../lib/record-appointment';
import { initialState, reducer } from '../lib/dashboard-context';
const R=Date;class D extends R {constructor(...a:ConstructorParameters<typeof Date>){super(...(a.length?a:['2026-12-10T07:00:00'] as [string]));}static now(){return new R('2026-12-10T07:00:00').getTime()}}globalThis.Date=D as DateConstructor;
try {
 const date='2026-12-10';const days=initialState.hours.days.map(d=>({...d,on:true,open:'08:00',close:'17:00'}));const state={...initialState,hours:{...initialState.hours,days},scheduleBookings:[]};
 const a:DoctorAbsence={id:'a',doctorId:'m-1',startDate:date,endDate:'2026-12-11',allDay:false,startTime:'09:00',endTime:'12:00',reason:'training',status:'active'};
 assert.equal(absenceError(a),null);assert(!absenceOverlaps(a,date,'08:30',30));assert(absenceOverlaps(a,date,'08:45',30));assert(absenceOverlaps(a,'2026-12-11','11:45',30));assert(!absenceOverlaps(a,date,'12:00',30));assert(!absenceOverlaps(a,'2026-12-12','09:00',30));assert(absenceError({...a,endTime:'08:00'}));assert(absenceError({...a,startDate:'2026-02-30'}));
 const base=generateAgendaSlots(date,state);const candidate=base.find(s=>s.doctorId==='m-1'&&s.time==='09:00')!;assert(candidate);
 const booking={slotId:candidate.id,doctorId:'m-1',patientId:'p-1',durationMinutes:state.slotMinutes};const pre={...state,scheduleBookings:[booking]};
 const added=reducer(pre,{type:'doctorAbsenceAdd',absence:a});assert.equal(added.doctorAbsences.length,1);assert.deepEqual(added.scheduleBookings,[booking]);assert(!generateAgendaSlots(date,added).some(s=>s.doctorId==='m-1'&&s.time==='09:00'));assert(generateAgendaSlots(date,added).some(s=>s.doctorId==='m-2'&&s.time==='09:00'));assert(agendaSlotsForDates([date],added,added.scheduleBookings).some(s=>s.id===candidate.id));assert(!recordSlotAvailable(candidate,'p-2',[],added.hours,state.slotMinutes,'m-1',undefined,'2026-12-10 07:00',added));
 assert.equal(reducer(added,{type:'doctorAbsenceAdd',absence:{...a,id:'b'}}).doctorAbsences.length,1);assert.equal(reducer(pre,{type:'doctorAbsenceAdd',absence:{...a,doctorId:'m-2'}}).doctorAbsences.length,0);
 const cancelled=reducer(added,{type:'doctorAbsenceCancel',id:'a'});assert.equal(cancelled.doctorAbsences[0].status,'cancelled');assert(!doctorUnavailable(cancelled.doctorAbsences,'m-1',date,'09:00',20));assert(generateAgendaSlots(date,cancelled).some(s=>s.id===candidate.id));assert.deepEqual(cancelled.scheduleBookings,[booking]);assert(resolveAgendaSlot(booking.slotId));
 const full={...a,id:'full',allDay:true,startTime:undefined,endTime:undefined};assert(doctorUnavailable([full],'m-1',date,'08:00'));assert(!doctorUnavailable([{...full,status:'cancelled'}],'m-1',date,'08:00'));
 console.log('OK absences : limites, jours, chevauchements, permissions, réservations conservées et annulation');
}finally{globalThis.Date=R}
