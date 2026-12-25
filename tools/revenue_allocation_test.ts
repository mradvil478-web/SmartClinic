import assert from "node:assert/strict";
import { initialState, reducer } from "../lib/dashboard-context";
import { REVENUE_MODE, invoicePayments, owedOf, paidOf, type Invoice, type InvoicePayment } from "../lib/mock-data";
import type { PermissionId } from '../lib/mock-data';

const principal = initialState.members.find(member => member.principal)!;
const doctor = initialState.members.find(member => member.role === "doctor" && member.id !== principal.id)!;
const nurse = initialState.members.find(member => member.role === "nurse")!;
const patient = initialState.patients[0];
const anotherPatient = initialState.patients[1];
const date = "2026-12-10";
const nextDate = "2026-12-11";

function assertIndividual(invoice: Invoice, amounts: number[]) {
  const payments = invoicePayments(invoice);
  assert.deepEqual(payments.map(payment => payment.amount), amounts);
  assert.equal(new Set(payments.map(payment => payment.id)).size, payments.length);
  assert.equal(payments.reduce((sum, payment) => sum + payment.amount, 0), paidOf(invoice));
  for (const payment of payments) {
    assert.equal(payment.mode, REVENUE_MODE);
    assert.deepEqual(payment.allocations, [{ doctorId: invoice.doctorId, amount: payment.amount }]);
  }
}

assert.equal(REVENUE_MODE, "individual");
for (const key of ["revenueMode", "revenuePoolShares", "replacementRevenueRules"]) assert.equal(key in initialState, false);
assert.strictEqual(reducer(initialState, { type: "revenueSettingsSave", mode: "pooled", poolShares: [], replacementRules: [] } as never), initialState);
for (const invoice of initialState.invoices) assertIndividual(invoice, paidOf(invoice) ? [paidOf(invoice)] : []);
const unknown = initialState.invoices.find(invoice => invoice.doctorId === "m-3" && paidOf(invoice) > 0)!;
assert(unknown && !initialState.members.some(member => member.id === unknown.doctorId));
assertIndividual(unknown, [paidOf(unknown)]);
assert.notEqual(invoicePayments(unknown)[0].allocations[0].doctorId, principal.id);

const replacementAdded = reducer(initialState, {
  type: "addMember",
  member: { name: "Dr Remplaçant Comptable", role: "doctor", unit: doctor.unit, ordre: "16/99888", email: "remplacement-compta@example.dz", phone: "0550111222", status: "on-shift", since: "2026", replacementForDoctorId: principal.id },
});
const replacement = replacementAdded.members.find(member => member.email === "remplacement-compta@example.dz")!;
assert(replacement);
const consultStarted = reducer({ ...replacementAdded, signedInId: replacement.id, recordId: patient.id }, {
  type: "startConsult", patientId: patient.id, doctorId: replacement.id, reason: "Consultation de remplacement", startedAtMs: new Date(`${date}T09:00:00`).getTime(),
});
assert(consultStarted.consultId);
const principalAtBilling = { ...consultStarted, signedInId: principal.id };
const billed = reducer(principalAtBilling, { type: "billConsult", consultId: consultStarted.consultId!, total: 1001, payment: { amount: 501, method: "cash", paidOn: date } });
const invoice = billed.invoices.find(item => item.consultId === consultStarted.consultId)!;
assert.equal(invoice.doctorId, replacement.id);
assert.equal(invoice.replacementForDoctorId, principal.id);
assertIndividual(invoice, [501]);
assert.equal(owedOf(invoice), 500);
assert.deepEqual(invoice.payments?.[0].allocations, [{ doctorId: replacement.id, amount: 501 }]);

const changedLink = reducer(billed, { type: "editMember", id: replacement.id, name: replacement.name, unit: replacement.unit, email: replacement.email, phone: replacement.phone, ordre: replacement.ordre, replacementForDoctorId: doctor.id });
assert.equal(changedLink.members.find(member => member.id === replacement.id)?.replacementForDoctorId, doctor.id);
const one = reducer(changedLink, { type: "payInvoice", id: invoice.id, amount: 1, method: "card", paidOn: nextDate });
const firstUpdate = one.invoices.find(item => item.id === invoice.id)!;
assertIndividual(firstUpdate, [501, 1]);
assert.equal(firstUpdate.replacementForDoctorId, principal.id, "an invoice keeps its original holder link as metadata");
assert.equal(firstUpdate.payments?.[0].id, invoice.payments?.[0].id);
const archived = { ...one, members: one.members.map(member => member.id === replacement.id ? { ...member, archived: true } : member) };
const settled = reducer(archived, { type: "payInvoice", id: invoice.id, amount: 499, method: "transfer", paidOn: nextDate });
const finalInvoice = settled.invoices.find(item => item.id === invoice.id)!;
assertIndividual(finalInvoice, [501, 1, 499]);
assert.equal(owedOf(finalInvoice), 0);
assert.strictEqual(reducer(settled, { type: "payInvoice", id: invoice.id, amount: 1, method: "cash", paidOn: nextDate }), settled);

const ordinaryStart = reducer({ ...replacementAdded, signedInId: doctor.id, recordId: anotherPatient.id }, { type: "startConsult", patientId: anotherPatient.id, doctorId: doctor.id, reason: "Consultation individuelle", startedAtMs: new Date(`${date}T10:00:00`).getTime() });
const ordinary = reducer({ ...ordinaryStart, signedInId: principal.id }, { type: "billConsult", consultId: ordinaryStart.consultId!, total: 201, payment: { amount: 101, method: "cash", paidOn: date } });
const ordinaryInvoice = ordinary.invoices.find(item => item.consultId === ordinaryStart.consultId)!;
assertIndividual(ordinaryInvoice, [101]);
assert.deepEqual(ordinaryInvoice.payments?.[0].allocations, [{ doctorId: doctor.id, amount: 101 }], "the invoice doctor, not the collector, receives the money");
const nurseCollector = { ...nurse, permissions: ["billing.view", "billing.collect"] as PermissionId[] };
const collectedByNurse = reducer({ ...ordinary, signedInId: nurse.id, members: ordinary.members.map(member => member.id === nurse.id ? nurseCollector : member) }, { type: "payInvoice", id: ordinaryInvoice.id, amount: 100, method: "card", paidOn: nextDate });
assertIndividual(collectedByNurse.invoices.find(item => item.id === ordinaryInvoice.id)!, [101, 100]);
const denied = { ...ordinary, signedInId: nurse.id, members: ordinary.members.map(member => member.id === nurse.id ? { ...member, permissions: [] } : member) };
assert.strictEqual(reducer(denied, { type: "payInvoice", id: ordinaryInvoice.id, amount: 100, method: "cash", paidOn: nextDate }), denied);

const legacy: Invoice = { ...initialState.invoices[0], id: "legacy-partial", doctorId: doctor.id, total: 1000, paid: 400, method: "card", paidOn: date };
assertIndividual(legacy, [400]);
assert.equal(invoicePayments(legacy)[0].method, "card");
const legacyPaid = reducer({ ...initialState, invoices: [legacy] }, { type: "payInvoice", id: legacy.id, amount: 600, method: "transfer", paidOn: nextDate });
const updatedLegacy = legacyPaid.invoices[0];
assertIndividual(updatedLegacy, [400, 600]);
assert.equal(updatedLegacy.payments?.length, 2);
assert.equal(updatedLegacy.payments?.[0].paidOn, date);
assert.equal(updatedLegacy.payments?.[1].method, "transfer");
assert.equal(owedOf(updatedLegacy), 0);
const missingMethod = { ...legacy, paid: 400, method: undefined, paidOn: undefined };
assert.equal(invoicePayments(missingMethod)[0].method, undefined);
assert.equal(invoicePayments(missingMethod)[0].paidOn, legacy.date);
const historyOnly = { ...legacy, paid: undefined, method: undefined, payments: [{ id: "history-only", amount: 300, method: "cash", paidOn: date, mode: REVENUE_MODE, allocations: [{ doctorId: doctor.id, amount: 300 }] }] as [InvoicePayment] };
assert.equal(paidOf(historyOnly), 300);
assertIndividual(historyOnly, [300]);
const incomplete = { ...legacy, paid: 700, method: "transfer" as const, paidOn: nextDate, payments: [{ id: "new-only", amount: 300, method: "transfer", paidOn: nextDate, mode: REVENUE_MODE, allocations: [{ doctorId: doctor.id, amount: 300 }] }] as [InvoicePayment] };
assertIndividual(incomplete, [400, 300]);
assert.equal(invoicePayments(incomplete)[0].method, undefined, "an unknown prior method is not guessed");

const stale = { ...legacy, paid: 300, payments: [{ id: "old", amount: 300, method: "cash", paidOn: date, mode: "pooled", allocations: [{ doctorId: doctor.id, amount: 100 }, { doctorId: principal.id, amount: 200 }] }] } as unknown as Invoice;
assertIndividual(stale, [300]);
const normalized = reducer({ ...initialState, invoices: [stale] }, { type: "payInvoice", id: stale.id, amount: 700, method: "card", paidOn: nextDate }).invoices[0];
assertIndividual(normalized, [300, 700]);
assert.deepEqual(normalized.payments?.[0].allocations, [{ doctorId: doctor.id, amount: 300 }]);
assert.equal(normalized.payments?.[0].paidOn, date);

console.log("OK revenus individuels : médecins, remplaçants, collecteurs, historique, soldes et anciennes données");
