import assert from 'node:assert/strict';
import { initialState, reducer } from '../lib/dashboard-context';
import { generateAgendaSlots, resolveAgendaSlot, doctorSchedule } from '../lib/agenda-slots';
import { nextAppointmentLabel, recordSlotAvailable } from '../lib/record-appointment';
const date='2099-01-05'; // Monday
const a=initialState.members.find(m=>m.id==='m-1')!,b=initialState.members.find(m=>m.id==='m-2')!;
const days=initialState.hours.days.map((d,i)=>({...d,on:i===0,open:'08:00',close:'17:00'}));
const aDays=days.map(d=>({...d,open:'09:00',close:'11:00'}));
const bDays=days.map(d=>({...d,open:'10:00',close:'11:00'}));
const state={...initialState,hours:{...initialState.hours,days},doctorAvailability:{[a.id]:{days:aDays,slotMinutes:30},[b.id]:{days:bDays,slotMinutes:20}}};
const slots=generateAgendaSlots(date,state);assert.deepEqual(slots.filter(s=>s.doctorId===a.id).map(s=>s.time),['09:00','09:30','10:00','10:30']);assert.deepEqual(slots.filter(s=>s.doctorId===b.id).map(s=>s.time),['10:00','10:20','10:40']);assert.equal(generateAgendaSlots('2099-01-06',state).length,0);assert.equal(doctorSchedule(state,a.id).slotMinutes,30);const slot=slots[0];assert.deepEqual(resolveAgendaSlot(slot.id),slot);
const bookings=[{slotId:slot.id,doctorId:a.id,patientId:'p-1',durationMinutes:30}];assert(!recordSlotAvailable({...slots[1],time:'09:20'},'p-2',bookings,state.hours,30,a.id,undefined,'2099-01-01 00:00',state));assert(!recordSlotAvailable(slot,'p-2',[],state.hours,30,b.id,undefined,'2099-01-01 00:00',state));
const created=reducer({...state,scheduleBookings:[]},{type:'scheduleBookings',bookings});assert.equal(created.scheduleBookings.length,1);assert.notEqual(nextAppointmentLabel('p-1',created.scheduleBookings,'2099-01-01 00:00'),'Non planifié');
const disabled={...state,doctorAvailability:{...state.doctorAvailability,[a.id]:{days:aDays.map(d=>({...d,on:false})),slotMinutes:30}}};assert.equal(generateAgendaSlots(date,disabled).filter(s=>s.doctorId===a.id).length,0);assert.deepEqual(resolveAgendaSlot(created.scheduleBookings[0].slotId),slot);const changed=reducer({...disabled,scheduleBookings:created.scheduleBookings},{type:'scheduleBookings',bookings:created.scheduleBookings.map(item=>({...item,appointmentType:'followup' as const}))});assert.equal(changed.scheduleBookings[0].durationMinutes,30);assert.equal(changed.scheduleBookings[0].appointmentType,undefined);assert.equal(reducer({...disabled,scheduleBookings:[]},{type:'scheduleBookings',bookings}).scheduleBookings.length,0);console.log('OK horaires individuels, jours fermés, conflits et historiques');
