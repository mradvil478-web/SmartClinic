import assert from 'node:assert/strict';
import { PAST_CONSULTS, PAST_PRESCRIPTIONS, dashboard, CHRONIC_TREATMENTS } from '../lib/mock-data';
import { initialState } from '../lib/dashboard-context';
const ids = Object.values(PAST_CONSULTS).flat().map(item => item.id);
assert.equal(new Set(ids).size, ids.length);
for (const [patientId, prescriptions] of Object.entries(PAST_PRESCRIPTIONS)) for (const prescription of prescriptions) {
  const matched = (PAST_CONSULTS[patientId] ?? []).filter(item => item.id === prescription.consultId);
  assert.equal(matched.length, 1); assert.equal(matched[0].date, prescription.date); assert.equal(matched[0].doctorId, prescription.doctorId);
}
assert.deepEqual(dashboard.results, []); assert(!("attachments" in dashboard));
assert.deepEqual(initialState.consults, []); assert.deepEqual(initialState.treatments, CHRONIC_TREATMENTS);
for (const treatment of CHRONIC_TREATMENTS) { assert(treatment.patientId); assert(!('consultId' in treatment)); }
console.log('OK historique clinique séparé, traitements patients et absence de documents fictifs initiaux');
