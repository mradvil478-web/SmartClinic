import assert from 'node:assert/strict';
import { dashboard } from '../lib/mock-data';
import { initialState } from '../lib/dashboard-context';
assert.deepEqual(dashboard.results, []); assert(!("attachments" in dashboard));
assert.deepEqual(initialState.results, []); assert(!("attachments" in initialState));
console.log('OK aucune imagerie indépendante ni pièce fictive initiale');
