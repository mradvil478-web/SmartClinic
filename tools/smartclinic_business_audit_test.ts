import assert from 'node:assert/strict';
import { initialState, reducer, type State } from '../lib/dashboard-context';
import { availableNavIndex, dashboard, isExpressLabOrder, labResultsAwaited, navItemAllowed, navLabel, permissionsOf, type Result } from '../lib/mock-data';
import { memberDisplayName } from '../lib/member-display';
import type { PermissionId } from '../lib/mock-data';

const principal = initialState.members.find(member => member.principal)!;
const doctor = initialState.members.find(member => member.role === 'doctor' && !member.principal)!;
const nurse = initialState.members.find(member => member.role === 'nurse')!;
const patient = initialState.patients.find(item => !item.archived)!;
const memberState = (id: string, permissions?: State['members'][number]['permissions']): State => ({ ...initialState, signedInId: id, members: initialState.members.map(member => member.id === id && permissions ? { ...member, permissions } : member) });
const lab: Result = { id: 'audit-lab', patientId: patient.id, patient: patient.name, kind: 'lab', title: 'Bilan de test', date: '2026-10-19', time: '08:40', status: 'ready', author: memberDisplayName(doctor, principal.id), values: [{ label: 'HbA1c', value: '7' }] };
const base = { ...initialState, results: [lab] };

/* Huit sections : les six du cabinet plus les deux pages portées de la référence
   (« Mes listes » et « Mon espace »). */
assert.equal(dashboard.nav.length, 8);
assert(!dashboard.nav.some(item => item.label === 'Dashboard' || item.label === 'Documents'));
assert.equal(dashboard.nav[initialState.navIndex]?.label, 'Schedule');
assert(!navItemAllowed({ label: 'Dashboard', href: '#' }, principal));
assert(!navItemAllowed({ label: 'Documents', href: '#' }, principal));
assert.equal(navLabel('Dashboard'), ''); assert.equal(navLabel('Documents'), '');
assert.equal(availableNavIndex(-1, principal), initialState.navIndex);
assert.equal(availableNavIndex(initialState.navIndex, nurse), initialState.navIndex);
const waitingOnly = { ...nurse, permissions: ['waiting.call'] as PermissionId[] };
assert.equal(dashboard.nav[availableNavIndex(initialState.navIndex, waitingOnly)]?.label, 'Waiting');
/* Un membre sans aucune autorisation garde son espace personnel : la référence ouvre
   « Mon espace » à tout compte connecté, sans permission de section. */
assert.equal(dashboard.nav[availableNavIndex(initialState.navIndex, { ...nurse, permissions: [] })]?.label, 'Workspace');
assert.equal(reducer(initialState, { type: 'switchDemoUser', id: nurse.id }).navIndex, initialState.navIndex);
const waitingOnlyState = { ...initialState, members: initialState.members.map(member => member.id === nurse.id ? waitingOnly : member) };
assert.equal(dashboard.nav[reducer(waitingOnlyState, { type: 'switchDemoUser', id: nurse.id }).navIndex]?.label, 'Waiting');
assert.strictEqual(reducer(initialState, { type: 'nav', index: -1 }), initialState);
assert(!navItemAllowed(dashboard.nav.find(item => item.label === 'Team'), doctor));
assert(!navItemAllowed(dashboard.nav.find(item => item.label === 'Team'), nurse));
assert(navItemAllowed(dashboard.nav.find(item => item.label === 'Team'), principal));
assert.deepEqual(permissionsOf({ ...doctor, archived: true }), []);
assert(!permissionsOf({ ...doctor, permissions: ['results.sign'] }).includes('results.sign'));
assert(!permissionsOf({ ...nurse, permissions: ['records.edit', 'results.sign', 'prescriptions.issue'] }).some(id => ['records.edit', 'results.sign', 'prescriptions.issue'].includes(id)));
const stored = reducer(initialState, { type: 'setPermissions', id: doctor.id, permissions: ['team.view', 'team.manage', 'results.view', 'results.sign'], at: '2026-12-16T12:00:00Z' });
assert.deepEqual(stored.members.find(member => member.id === doctor.id)?.permissions, ['results.view', 'results.sign']);
assert.deepEqual(dashboard.results, []); assert(!("attachments" in dashboard)); assert.deepEqual(initialState.results, []); assert(!("attachments" in initialState));
assert(!initialState.notifications.some(item => item.id === 'lab'));
assert(!('resultRange' in initialState) && !('resultKind' in initialState) && !('resultQuery' in initialState) && !('resultPage' in initialState));
assert(!('uploadDialogOpen' in initialState) && !('uploadTargetId' in initialState) && !('uploadPatientId' in initialState));

const order: Result = { ...lab, id: 'audit-order', title: 'Demande de bilan', values: [], labOrder: { tests: [{ name: 'HbA1c' }], doctorId: doctor.id, urgency: 'routine', fasting: false, indication: '', status: 'prescribed' } };
const orderState = { ...initialState, results: [order] };
assert(isExpressLabOrder(order)); assert(labResultsAwaited(order));
/* une demande en attente et un dossier non consulté ne se marquent pas consultés */
assert.strictEqual(reducer(orderState, { type: 'reviewResult', id: order.id }), orderState);
assert.strictEqual(reducer({ ...initialState, signedInId: nurse.id, results: [lab] }, { type: 'reviewResult', id: lab.id }).results[0].status, 'ready');
assert.strictEqual(reducer(base, { type: 'reviewResult', id: 'audit-inconnu' }), base);
const reviewed = reducer(base, { type: 'reviewResult', id: lab.id });
assert.equal(reviewed.results[0].status, 'reviewed');
assert.equal(reviewed.results[0].reviewedBy, principal.id);
assert(reviewed.results[0].reviewedAt);
assert.deepEqual(reviewed.results[0].values, [{ label: 'HbA1c', value: '7' }]);
/* la saisie de résultats biologiques n’existe plus : aucun enregistrement, aucune correction */
assert(!('resultReview' in reviewed.results[0]));
console.log('OK audit métier : navigation sans Documents, dépôt retiré, marquage consulté');
