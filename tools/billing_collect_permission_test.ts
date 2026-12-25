import assert from "node:assert/strict";
import { initialState, reducer, type Consult } from "../lib/dashboard-context";
import { permissionsOf, owedOf } from "../lib/mock-data";
import { NO_VITALS } from "../lib/vitals";
import type { PermissionId } from '../lib/mock-data';

const principal = initialState.members.find(member => member.principal)!;
const clinician = initialState.members.find(member => member.id === "m-2")!;
const unpaid = initialState.invoices.find(invoice => owedOf(invoice) > 1)!;
const baseConsult: Consult = {
  id: "consult-billing-permission-test",
  patientId: initialState.patients[0].id,
  reason: "Contrôle fictif",
  doctorId: clinician.id,
  date: "2026-12-10",
  time: "09:00",
  exam: "",
  diagnoses: [],
  vitals: NO_VITALS,
  meds: [],
  tests: [],
  imaging: [],
};
const invoiceAction = { type: "billConsult" as const, consultId: baseConsult.id, total: 4500 };
const paymentAction = { ...invoiceAction, payment: { amount: 1000, method: "cash" as const, paidOn: "2026-12-10" } };

const creator = { ...clinician, permissions: ["billing.view", "billing.manage"] as PermissionId[] };
assert(!permissionsOf(creator).includes("billing.collect"));
const creatorState = { ...initialState, signedInId: creator.id, members: initialState.members.map(member => member.id === creator.id ? creator : member), consultId: baseConsult.id, consults: [baseConsult] };
const created = reducer(creatorState, invoiceAction);
assert.equal(created.invoices.find(invoice => invoice.consultId === baseConsult.id)?.paid ?? 0, 0, "invoice-only permission creates an unpaid invoice");
assert.strictEqual(reducer(creatorState, paymentAction), creatorState, "invoice creators cannot collect without the separate permission");

const collector = { ...clinician, permissions: ["billing.view", "billing.collect"] as PermissionId[] };
const collectorState = { ...initialState, signedInId: collector.id, members: initialState.members.map(member => member.id === collector.id ? collector : member) };
const paid = reducer(collectorState, { type: "payInvoice", id: unpaid.id, amount: 1, method: "cash", paidOn: "2026-12-10" });
assert.equal(paid.invoices.find(invoice => invoice.id === unpaid.id)?.paid, (unpaid.paid ?? 0) + 1, "collectors may record payment without invoice-creation permission");

const withoutView = { ...clinician, permissions: ["billing.collect"] as PermissionId[] };
assert(!permissionsOf(withoutView).includes("billing.collect"), "collection permission requires invoice-view access");
const arabic = reducer(initialState, { type: "waitingAnnouncementLanguage", language: "ar" });
assert.equal(arabic.waitingAnnouncementLanguage, "ar");
const nonPrincipal = { ...initialState, signedInId: clinician.id };
assert.strictEqual(reducer(nonPrincipal, { type: "waitingAnnouncementLanguage", language: "ar" }), nonPrincipal, "only the principal may set call language");
assert(permissionsOf(principal).includes("billing.collect"));
console.log("OK séparation création / encaissement, dépendance de lecture et langue réservée au médecin principal");
