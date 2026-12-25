import { dashboard, PRESCRIPTION_TEMPLATES, type Invoice, type Patient } from "../mock-data";
import { REVENUE_MODE, type InvoicePayment } from "../invoicing";
import type { PaymentMethod } from "../invoicing";

/* Compteurs et allocations d’identifiants de la session : un seul exemplaire pour toutes les tranches. */

let toastSeq = 0;
let memberSeq = dashboard.members.reduce(
  (highest, member) => Math.max(highest, Number(member.id.slice(2)) || 0),
  0,
);
let consultSeq = 0;
let medSeq = 0;
let templateSeq = PRESCRIPTION_TEMPLATES.length;

export const nextToastId = () => ++toastSeq;
export const nextMemberId = () => ++memberSeq;
export const nextConsultId = () => ++consultSeq;
export const nextMedId = () => ++medSeq;
export const nextTemplateId = () => ++templateSeq;

export function makeInvoicePayment(invoice: Pick<Invoice, "id" | "doctorId">, previous: InvoicePayment[], amount: number, method: PaymentMethod, paidOn: string): InvoicePayment {
  let sequence = previous.length + 1;
  let id = `${invoice.id}-payment-${sequence}`;
  while (previous.some(payment => payment.id === id)) id = `${invoice.id}-payment-${++sequence}`;
  return { id, amount, method, paidOn, mode: REVENUE_MODE, allocations: [{ doctorId: invoice.doctorId, amount }] };
}

/** PAT-2026-0183, counting up from the seeded records. */
export function nextMrn(patients: Patient[]): string {
  const highest = [...dashboard.patients, ...patients].reduce((max, p) => {
    const n = Number(p.mrn.split("-").pop());
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  return `PAT-${new Date().getFullYear()}-${String(highest + 1).padStart(4, "0")}`;
}

/** IDs are allocated from state and reserved seed records, not mutable module counters. */
export function nextPatientId(patients: Patient[]): string {
  const highest = [...dashboard.patients, ...patients].reduce((max, patient) => {
    const match = /^p-(\d+)$/.exec(patient.id);
    return Math.max(max, match ? Number(match[1]) : 0);
  }, 0);
  return `p-${highest + 1}`;
}
