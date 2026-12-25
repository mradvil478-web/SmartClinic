import assert from 'node:assert/strict';
import {initialState,reducer} from '../lib/dashboard-context';
import {generateAgendaSlots} from '../lib/agenda-slots';
const date='2099-01-05';const days=initialState.hours.days.map((d,i)=>({...d,on:i===0,open:'08:00',close:'17:00'}));const state={...initialState,hours:{...initialState.hours,days},scheduleBookings:[],recordId:'p-1',signedInId:'m-1'};
const slot=generateAgendaSlots(date,state).find(item=>item.doctorId==='m-2')!;assert(slot);const booked=reducer(state,{type:'bookRecordAppointment',patientId:'p-1',slotId:slot.id,at:'2026-12-10T10:00:00Z'});assert.equal(booked.scheduleBookings[0].doctorId,'m-2');assert(!('tracking' in booked.scheduleBookings[0]));
const actor=state.members.find(m=>m.id==='m-2')!;const denied={...state,signedInId:actor.id,members:state.members.map(m=>m.id===actor.id?{...m,permissions:['schedule.view' as const]}:m)};assert.equal(reducer(denied,{type:'bookRecordAppointment',patientId:'p-1',slotId:slot.id}).scheduleBookings.length,0);const conflict=reducer({...state,scheduleBookings:booked.scheduleBookings},{type:'bookRecordAppointment',patientId:'p-2',slotId:slot.id});assert.equal(conflict.scheduleBookings.length,1);
console.log('OK réservation pour un autre médecin, attribution, permissions et conflit');
