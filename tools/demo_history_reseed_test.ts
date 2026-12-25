import assert from 'node:assert/strict';
import { PAST_CONSULTS, dashboard } from '../lib/mock-data';
import { initialState } from '../lib/dashboard-context';
const consultations = Object.values(PAST_CONSULTS).flat();
assert(consultations.length > 0);
for (const item of consultations) { assert(/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)); assert(dashboard.members.some(member => member.id === item.doctorId && member.role === 'doctor') || item.authorSnapshot); }
assert.deepEqual(dashboard.results, []); assert(!("attachments" in dashboard));
for (const booking of initialState.scheduleBookings) { const item = booking.demoOutcome; assert(item && item.patientId === booking.patientId && item.doctorId === booking.doctorId && item.slotId === booking.slotId && item.completedAt > item.scheduledAt); }
console.log('OK heures, auteurs et statuts des exemples cliniques sans documents fictifs');
