import assert from "node:assert/strict";
import { initialState, reducer } from "../lib/dashboard-context";
import { dashboard, navItemAllowed, permissionsOf, isRoleDefault } from "../lib/mock-data";
import { cleanExpenseTitle, equalExpenseShares, expenseAmount, expenseDateValid, expenseDoctorName, expenseErrors, expenseReference, expenseTimestampValid, expenseTotals, expenseValid, nextExpenseId, type ExpenseInput } from "../lib/expenses";
import { inFinancePeriod } from "../lib/finance-period";
import type { PermissionId } from '../lib/mock-data';

const principal = initialState.members.find(member => member.principal)!;
const doctor = initialState.members.find(member => member.role === "doctor" && member.id !== principal.id)!;
const nurse = initialState.members.find(member => member.role === "nurse")!;
const at = "2026-12-16T10:20:00.000Z";
const base = { ...initialState, expenses: [], members: [...initialState.members] };
const action = (expense: ExpenseInput) => ({ type: "expenseAdd" as const, expense, at });
const input = (allocations = [{ doctorId: principal.id, amount: 6000 }]): ExpenseInput => ({ title: "Loyer du cabinet", date: "2026-12-16", amount: 6000, allocations });
const finances = dashboard.nav.find(item => item.label === "Finances");

assert.equal(initialState.expenses.length, 0);
for (const member of [principal, doctor]) {
  assert(permissionsOf(member).includes("billing.expenses.view"));
  assert(permissionsOf(member).includes("billing.expenses.create"));
  assert(isRoleDefault(member, "billing.expenses.view"));
  assert(isRoleDefault(member, "billing.expenses.create"));
  assert(!permissionsOf({ ...member, archived: true }).includes("billing.expenses.view"));
}
assert(!permissionsOf({ ...doctor, permissions: [] }).includes("billing.expenses.view"));
assert(!permissionsOf({ ...doctor, permissions: [] }).includes("billing.expenses.create"));
assert(!navItemAllowed(finances, { ...doctor, permissions: [] }));
assert(navItemAllowed(finances, { ...doctor, permissions: ["billing.expenses.view"] }));
assert(permissionsOf({ ...doctor, permissions: ["billing.expenses.create"] }).includes("billing.expenses.view" ) === false);
assert(!permissionsOf({ ...doctor, permissions: ["billing.expenses.create"] }).includes("billing.expenses.create"));
assert(!permissionsOf(nurse).includes("billing.expenses.view"));
assert(!permissionsOf({ ...nurse, permissions: ["billing.expenses.create", "billing.expenses.view"] }).includes("billing.expenses.create"));
assert(navItemAllowed(finances, { ...nurse, permissions: ["billing.view"] }));
assert(!navItemAllowed(finances, nurse));
assert(!navItemAllowed(finances, { ...doctor, archived: true }));

const added = reducer(base, { type: "addMember", member: { name: "Samira Testeur", role: "doctor", unit: "Médecine générale", ordre: "16/99999", email: "samira.expense@example.dz", phone: "0555123456", status: "on-shift", since: "2026" } });
const third = added.members.find(member => member.email === "samira.expense@example.dz")!;
assert(third && permissionsOf(third).includes("billing.expenses.create"));
const ordinary = { ...added, signedInId: doctor.id, members: added.members.map(member => member.id === doctor.id ? { ...member, permissions: ["billing.expenses.view", "billing.expenses.create"] as PermissionId[] } : member) };
const allocations = [{ doctorId: principal.id, amount: 2000 }, { doctorId: doctor.id, amount: 2000 }, { doctorId: third.id, amount: 2000 }];
const shared = reducer(ordinary, action({ ...input(allocations), title: "  Loyer   du cabinet  ", note: "  Partage du loyer  " }));
assert.equal(shared.expenses.length, 1);
const rent = shared.expenses[0];
assert.deepEqual(rent.allocations.map(row => [row.doctorId, row.amount]), allocations.map(row => [row.doctorId, row.amount]));
assert.equal(rent.title, "Loyer du cabinet"); assert.equal(rent.note, "Partage du loyer");
assert.equal(rent.createdById, doctor.id); assert.equal(rent.createdByNameSnapshot, "Dr. Olivia Bennett"); assert.equal(rent.createdAt, at);
assert.equal(rent.allocations[0].doctorNameSnapshot, "Dr. Alexander Vance"); assert.equal(rent.allocations[2].doctorNameSnapshot, "Dr. Samira Testeur");
assert.equal(expenseReference(rent.id), "DEP-0001"); assert.equal(nextExpenseId(shared.expenses), "expense-2");
assert.deepEqual(expenseTotals(shared.expenses), { [principal.id]: 2000, [doctor.id]: 2000, [third.id]: 2000 });
assert.strictEqual(shared.invoices, base.invoices);
assert.match(shared.toast?.text ?? "", /Dépense enregistrée.*6 000 DA/);
assert.deepEqual(allocations.map(row => row.amount), [2000, 2000, 2000]);

const unequal = reducer({ ...shared, signedInId: third.id }, action({ title: "Fournitures", date: "2026-12-15", amount: 7000, allocations: [{ doctorId: principal.id, amount: 4500 }, { doctorId: doctor.id, amount: 2500 }] }));
assert.equal(unequal.expenses.length, 2); assert.notEqual(unequal.expenses[0].id, rent.id);
assert.deepEqual(expenseTotals(unequal.expenses), { [principal.id]: 6500, [doctor.id]: 4500, [third.id]: 2000 });
assert.equal(unequal.expenses[0].createdById, third.id); assert(!unequal.expenses[0].allocations.some(row => row.doctorId === third.id));
const single = reducer({ ...unequal, signedInId: principal.id }, action({ title: "Internet", date: "2026-11-30", amount: 1500, allocations: [{ doctorId: third.id, amount: 1500 }] }));
assert.equal(single.expenses.length, 3); assert.equal(single.expenses[0].allocations.length, 1);
assert.equal(single.expenses[0].allocations[0].doctorId, third.id);

const archived = { ...shared, members: shared.members.map(member => member.id === third.id ? { ...member, archived: true, name: "Samira Nouveau" } : member) };
assert.equal(expenseDoctorName(third.id, archived.members, null, rent.allocations[2].doctorNameSnapshot), "Dr. Samira Testeur · archivé");
assert.equal(expenseDoctorName("missing", archived.members, null, "Dr. Ancien"), "Dr. Ancien");
assert.equal(expenseDoctorName("missing", archived.members), "Médecin non disponible");
assert.equal(expenseTotals(archived.expenses)[third.id], 2000);
assert.strictEqual(reducer(archived, action(input([{ doctorId: third.id, amount: 6000 }]))), archived);
const archivedActor = { ...archived, signedInId: third.id };
assert.strictEqual(reducer(archivedActor, action(input())), archivedActor);
const nurseState = { ...shared, signedInId: nurse.id, members: shared.members.map(member => member.id === nurse.id ? { ...member, permissions: ["billing.expenses.create", "billing.view"] as PermissionId[] } : member) };
assert.strictEqual(reducer(nurseState, action(input())), nurseState);
const noActor = { ...shared, signedInId: null };
assert.strictEqual(reducer(noActor, action(input())), noActor);

const invalid: ExpenseInput[] = [
  { ...input(), title: "   " }, { ...input(), title: "x".repeat(121) }, { ...input(), date: "2026-02-29" }, { ...input(), date: "2026-13-01" }, { ...input(), date: "0000-01-01" }, { ...input(), date: "2099-01-01" },
  { ...input(), amount: 0 }, { ...input(), amount: -1 }, { ...input(), amount: 1.5 }, { ...input(), amount: 100000001 }, { ...input(), note: "x".repeat(501) },
  { ...input(), allocations: [] }, { ...input(), allocations: [{ doctorId: "missing", amount: 6000 }] }, { ...input(), allocations: [{ doctorId: nurse.id, amount: 6000 }] },
  { ...input(), allocations: [{ doctorId: principal.id, amount: 3000 }, { doctorId: principal.id, amount: 3000 }] },
  { ...input(), allocations: [{ doctorId: principal.id, amount: 0 }, { doctorId: doctor.id, amount: 6000 }] },
  { ...input(), allocations: [{ doctorId: principal.id, amount: -1 }, { doctorId: doctor.id, amount: 6001 }] },
  { ...input(), allocations: [{ doctorId: principal.id, amount: 0.5 }, { doctorId: doctor.id, amount: 5999.5 }] },
  { ...input(), allocations: [{ doctorId: principal.id, amount: 5999 }] }, { ...input(), allocations: [{ doctorId: principal.id, amount: 6001 }] },
];
for (const expense of invalid) {
  assert.equal(expenseValid(expenseErrors(expense, shared.members)), false, JSON.stringify(expense));
  assert.strictEqual(reducer(shared, action(expense)), shared, JSON.stringify(expense));
}
assert.strictEqual(reducer(shared, { ...action(input()), at: "invalid" }), shared);
assert.strictEqual(reducer(shared, { ...action(input()), at: "2026-02-30T10:20:00.000Z" }), shared);
assert.equal(expenseTimestampValid("2026-02-30T10:20:00.000Z"), false); assert.equal(expenseTimestampValid("2026-12-16T10:20:00Z"), true);
assert(expenseErrors({ ...input(), allocations: [{ doctorId: principal.id, amount: 5000 }] }, shared.members).allocations?.includes("1000"));
assert(expenseErrors({ ...input(), allocations: [{ doctorId: principal.id, amount: 7000 }] }, shared.members).allocations?.includes("1000"));
assert(expenseErrors({ ...input(), allocations: [{ doctorId: principal.id, amount: 3000 }, { doctorId: principal.id, amount: 3000 }] }, shared.members).rows[1]?.doctorId);
assert(expenseValid(expenseErrors({ ...input(), title: "x".repeat(120), note: "n".repeat(500), date: "2024-02-29" }, shared.members)));
assert.equal(cleanExpenseTitle("  Loyer   du cabinet  "), "Loyer du cabinet");
assert.equal(expenseDateValid("2024-02-29"), true); assert.equal(expenseDateValid("2026-02-29"), false);
for (const text of ["6000", "6 000", "6\u00a0000", "6\u202f000"]) assert.equal(expenseAmount(text), 6000);
for (const text of ["", "6,000", "6.000", "6 00", "-1", "1e3", "9007199254740992"]) assert.equal(expenseAmount(text), null, text);
assert.deepEqual(equalExpenseShares(6000, 3), [2000, 2000, 2000]); assert.deepEqual(equalExpenseShares(6001, 3), [2001, 2000, 2000]); assert.deepEqual(equalExpenseShares(2, 3), null); assert.deepEqual(equalExpenseShares(0, 1), null);
assert.equal(inFinancePeriod("2026-12-16", "today", "2026-12-16"), true); assert.equal(inFinancePeriod("2026-12-15", "today", "2026-12-16"), false); assert.equal(inFinancePeriod("2026-12-15", "month", "2026-12-16"), true); assert.equal(inFinancePeriod("2026-11-15", "month", "2026-12-16"), false); assert.equal(inFinancePeriod("2026-01-01", "year", "2026-12-16"), true); assert.equal(inFinancePeriod("2025-01-01", "year", "2026-12-16"), false); assert.equal(inFinancePeriod("2025-01-01", "all", "2026-12-16"), true);

const changed = reducer(base, { type: "setPermissions", id: doctor.id, permissions: [], at });
const changedDoctor = changed.members.find(member => member.id === doctor.id)!;
assert.deepEqual(changedDoctor.permissions, []);
assert(!permissionsOf(changedDoctor).includes("billing.expenses.view"));
assert(!permissionsOf(changedDoctor).includes("billing.expenses.create"));
assert(!navItemAllowed(finances, changedDoctor));
assert(changed.permissionLog[0].revoked.includes("billing.expenses.view"));
assert(changed.permissionLog[0].revoked.includes("billing.expenses.create"));
const viewOnly = reducer(base, { type: "setPermissions", id: doctor.id, permissions: ["billing.expenses.view"], at });
const viewOnlyDoctor = viewOnly.members.find(member => member.id === doctor.id)!;
assert(permissionsOf(viewOnlyDoctor).includes("billing.expenses.view"));
assert(!permissionsOf(viewOnlyDoctor).includes("billing.expenses.create"));
assert(navItemAllowed(finances, viewOnlyDoctor));
const viewOnlyState = { ...base, signedInId: doctor.id, members: base.members.map(member => member.id === doctor.id ? viewOnlyDoctor : member) };
assert.strictEqual(reducer(viewOnlyState, action(input())), viewOnlyState);
const createOnly = reducer(base, { type: "setPermissions", id: doctor.id, permissions: ["billing.expenses.create"], at });
assert.deepEqual(createOnly.members.find(member => member.id === doctor.id)?.permissions, []);
const nurseChanged = reducer(base, { type: "setPermissions", id: nurse.id, permissions: ["billing.view", "billing.expenses.view", "billing.expenses.create"], at });
assert(!permissionsOf(nurseChanged.members.find(member => member.id === nurse.id)!).includes("billing.expenses.view"));
assert(!permissionsOf(nurseChanged.members.find(member => member.id === nurse.id)!).includes("billing.expenses.create"));

console.log("OK dépenses : permissions view/create, accès restreint, répartition 3 médecins, validation et historique");
