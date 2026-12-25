import assert from 'node:assert/strict';
import {DEMO_LAB_COMPARISONS, demoLabResultsFor, DEMO_VITAL_MEASUREMENT_DAYS} from '../lib/demo-consult-history';
import {LAB_CATALOGUE} from '../lib/lab-catalog';
import {PAST_CONSULTS} from '../lib/mock-data';
assert.equal(demoLabResultsFor('p-1','2026-10-19').length,2);
assert.equal(demoLabResultsFor('p-2','2026-10-19').length,0);
assert.equal(demoLabResultsFor('p-1','2026-06-10').length,1);
for (const row of DEMO_LAB_COMPARISONS) {
 assert(PAST_CONSULTS[row.patientId].some(visit=>visit.id === row.consultId));
 assert(LAB_CATALOGUE.some(item=>item.id === row.testId && item.name === 'HbA1c'));
 assert(row.performedOn <= row.consultDay);
}
assert.equal(DEMO_VITAL_MEASUREMENT_DAYS['unknown'],undefined);
assert(Object.values(PAST_CONSULTS).flat().every(visit => !('note' in visit) && !('meds' in visit)));
console.log('OK exemples fictifs isolés, catalogue et dates');
