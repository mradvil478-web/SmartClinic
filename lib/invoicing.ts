import { APP_TODAY } from "./app-clock";

/* ------------------------------------------------------------------------------------------
   The ledger. One invoice is one billed visit; its total is the amount owed by the patient.
------------------------------------------------------------------------------------------ */

/** How an invoice payment was collected from the patient. */
export type PaymentMethod = "card" | "cash" | "transfer";
export const REVENUE_MODE = "individual" as const;
export type RevenueMode = typeof REVENUE_MODE;
export type InvoicePaymentAllocation = { doctorId: string; amount: number };
export type InvoicePayment = {
  id: string;
  amount: number;
  method?: PaymentMethod;
  paidOn: string;
  mode: RevenueMode;
  /** Exactly one beneficiary: the doctor recorded on the invoice. */
  allocations: [InvoicePaymentAllocation];
};

/** Copie figée de la ligne au moment de la facturation. */
export type InvoiceActLine = { actId: string; name: string; unitPrice: number; quantity: number };

export type Invoice = {
  id: string;
  /** the number on the paper bill */
  number: string;
  patientId: string;
  patient: string;
  doctorId: string;
  /** Consultation associée, pour les factures créées pendant cette session. */
  consultId?: string;
  /** Titulaire auquel le médecin remplaçant était rattaché lors de l’émission. */
  replacementForDoctorId?: string;
  /** what the visit was for, "Consultation · migraine" */
  act: string;
  lines?: InvoiceActLine[];
  kind: InvoiceKind;
  /** ISO day of the visit */
  date: string;
  time: string;
  /** the full amount due from the patient, in DA */
  total: number;
  /** amount the patient has already paid, in DA */
  paid?: number;
  /** Last recorded payment, retained as a quick summary alongside the payment ledger. */
  method?: PaymentMethod;
  paidOn?: string;
  /** Each payment keeps its amount, date and individual attribution when it was collected. */
  payments?: InvoicePayment[];
};

/** The four kinds of act the ledger groups its revenue by. */
export type InvoiceKind = "consult" | "imaging" | "labs" | "procedure";

/** Where an invoice stands: settled, still inside its day, or past it. */
export type InvoiceStatus = "paid" | "pending" | "overdue";

/** The explicit total wins; old invoices with only a method were fully paid. */
export function paidOf(invoice: Pick<Invoice, "total" | "paid" | "method" | "payments">): number {
  const recorded = invoice.payments?.reduce((sum, payment) => sum + payment.amount, 0) ?? 0;
  const amount = invoice.paid ?? (invoice.payments?.length ? recorded : invoice.method ? invoice.total : 0);
  return Number.isFinite(amount) ? Math.max(0, Math.min(invoice.total, amount)) : 0;
}

/** What the patient still owes: the full invoice amount minus payments already recorded. */
export function owedOf(invoice: Invoice): number {
  return invoice.total - paidOf(invoice);
}

/** Individual payment history, including old summary-only receipts without losing a prior balance. */
export function invoicePayments(invoice: Invoice): InvoicePayment[] {
  const payments: InvoicePayment[] = (invoice.payments ?? []).map(payment => ({
    ...payment,
    mode: REVENUE_MODE,
    allocations: [{ doctorId: invoice.doctorId, amount: payment.amount }],
  }));
  const recorded = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const remaining = paidOf(invoice) - recorded;
  if (remaining > 0) {
    const base = `legacy-${invoice.id}`;
    let id = base, sequence = 1;
    while (payments.some(payment => payment.id === id)) id = `${base}-${++sequence}`;
    payments.unshift({
      id,
      amount: remaining,
      method: payments.length ? undefined : invoice.method,
      paidOn: payments.length ? invoice.date : invoice.paidOn ?? invoice.date,
      mode: REVENUE_MODE,
      allocations: [{ doctorId: invoice.doctorId, amount: remaining }],
    });
  }
  return payments;
}

/** Settled when nothing is left owed; overdue once its day is behind the app's today. */
export function invoiceStatusOf(invoice: Invoice): InvoiceStatus {
  if (owedOf(invoice) <= 0) return "paid";
  // Les nouvelles factures n’ont pas d’échéance : ne pas les déclarer en retard automatiquement.
  if (invoice.consultId) return "pending";
  return invoice.date < APP_TODAY ? "overdue" : "pending";
}
