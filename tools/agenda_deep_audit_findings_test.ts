import assert from 'node:assert/strict';
import { initialState, reducer, agendaCheckInError } from '../lib/dashboard-context';
import { generateAgendaSlots } from '../lib/agenda-slots';
import { permissionsOf } from '../lib/mock-data';
const RealDate=Date;
class Clock extends RealDate { constructor(...args: ConstructorParameters<typeof Date>) {super(...(args.length ? args : ['2026-12-10T08:00:00'] as [string]));} static now(){return new RealDate('2026-12-10T08:00:00').getTime();} }
globalThis.Date=Clock as DateConstructor;
try {
 const old=initialState.scheduleBookings[0], historic={...initialState,scheduleBookings:[old]};
 assert.deepEqual(reducer(historic,{type:'scheduleBookings',bookings:[]}).scheduleBookings,[old]);
 const actor=initialState.members.find(m=>m.id===initialState.signedInId)!;
 const limited={...actor,principal:false,permissions:['records.view','schedule.book'] as ('records.view'|'schedule.book')[]};
 assert(!permissionsOf(limited).includes('schedule.view'));
 const withoutView={...historic,members:historic.members.map(m=>m.id===actor.id?limited:m)};
 assert.deepEqual(reducer(withoutView,{type:'scheduleBookings',bookings:[]}).scheduleBookings,[old]);
 const days=initialState.hours.days.map(d=>({...d,on:true,open:'08:00',close:'17:00'}));
 const state={...initialState,hours:{...initialState.hours,days},scheduleBookings:[]};
 const slots=generateAgendaSlots('2026-12-10',state);const slot=slots.find(s=>s.doctorId==='m-1'&&s.time==='09:00')!;
 const bad={slotId:slot.id,patientId:'p-1',doctorId:slot.doctorId,durationMinutes:1};
 assert.equal(reducer(state,{type:'scheduleBookings',bookings:[bad]}).scheduleBookings.length,0);
 const booking={...bad,durationMinutes:state.slotMinutes};
 const at='2026-12-10T08:00:00.000Z';
 const created=reducer(state,{type:'scheduleBookings',bookings:[booking],tracking:{toSlotId:slot.id},at});assert.equal(created.scheduleBookings.length,1);
 const cancelled=reducer(created,{type:'scheduleBookings',bookings:[],at});assert.equal(cancelled.scheduleBookings.length,0);assert.equal(cancelled.cancelledAppointments.length,1);assert.equal(cancelled.cancelledAppointments[0].booking.patientId,'p-1');
 const future=generateAgendaSlots('2099-01-05',state).find(s=>s.doctorId===old.doctorId)!;
 const moved=reducer({...state,scheduleBookings:[old]},{type:'scheduleBookings',bookings:[{...old,slotId:future.id}],tracking:{fromSlotId:old.slotId,toSlotId:future.id},at});assert.equal(moved.scheduleBookings[0].slotId,old.slotId);
 // A unique patient not already present in the legacy demo board.
 const patient=state.patients.find(p=>agendaCheckInError({...state,scheduleBookings:[{...booking,patientId:p.id}]},slot.id,p.id,'2026-12-10 08:00')===null)!;assert(patient);
 const upcoming={...state,scheduleBookings:[{...booking,patientId:patient.id}]};
 const checked=reducer(upcoming,{type:'checkInAgenda',slotId:slot.id,patientId:patient.id,at:Clock.now()});assert.equal(checked.queueChecked[0].appointmentSlotId,slot.id);assert.equal(checked.queueChecked[0].patientId,patient.id);
 assert.equal(reducer(checked,{type:'checkInAgenda',slotId:slot.id,patientId:patient.id,at:Clock.now()}).queueChecked.length,1);
 assert.equal(reducer(checked,{type:'scheduleBookings',bookings:[]}).scheduleBookings.length,1);
 const otherDay=reducer(upcoming,{type:'checkInAgenda',slotId:generateAgendaSlots('2026-12-11',state)[0].id,patientId:patient.id,at:Clock.now()});assert.equal(otherDay.queueChecked.length,0);
 console.log('OK historique passé, permissions, durée, annulation conservée et arrivée Agenda');
} finally {globalThis.Date=RealDate}
