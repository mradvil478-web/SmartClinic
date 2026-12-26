import type { InvoiceStatus, MemberStatus, ResultKind, ResultStatus, VisitState } from "./mock-data";

/** Shared semantic tones; never communicate a state by colour alone. */
export type StatusTone = "neutral" | "info" | "warning" | "danger" | "success" | "primary";

export const STATUS_TONE_CLASS: Record<StatusTone, string> = {
  neutral: "bg-status-neutral text-status-neutral-ink",
  info: "bg-status-info text-status-info-ink",
  warning: "bg-status-warning text-status-warning-ink",
  danger: "bg-status-danger text-status-danger-ink",
  success: "bg-status-success text-status-success-ink",
  primary: "bg-primary text-white",
};

export const DOCUMENT_KIND: Record<ResultKind, { label: string; tone: StatusTone }> = {
  lab: { label: "Biologie", tone: "neutral" },
  imaging: { label: "Imagerie", tone: "neutral" },
  report: { label: "Compte rendu", tone: "neutral" },
  prescription: { label: "Ordonnance", tone: "info" },
};

export const DOCUMENT_STATUS: Record<ResultStatus, { label: string; tone: StatusTone }> = {
  ready: { label: "Disponible", tone: "neutral" },
  pending: { label: "En attente", tone: "warning" },
  abnormal: { label: "À vérifier", tone: "danger" },
  reviewed: { label: "Consulté", tone: "success" },
};

export const INVOICE_STATUS: Record<InvoiceStatus, { label: string; tone: StatusTone; hint: string }> = {
  paid: { label: "Payée", tone: "success", hint: "La facture a été réglée — aucun solde restant." },
  pending: { label: "En attente", tone: "warning", hint: "Facture émise, à régler aujourd’hui ou à une date ultérieure." },
  overdue: { label: "En retard", tone: "danger", hint: "Une facture de démonstration impayée antérieure à la date de référence est considérée en retard. Les nouvelles factures sans échéance restent en attente." },
};

export const MEMBER_STATUS_TONE: Record<MemberStatus, StatusTone> = {
  "on-shift": "success", off: "neutral", leave: "warning",
};

export const WAITING_STATUS: Record<VisitState, { label: string; tone: StatusTone }> = {
  done: { label: "Terminé", tone: "neutral" },
  "in-consult": { label: "En consultation", tone: "primary" },
  waiting: { label: "En salle d’attente", tone: "warning" },
  upcoming: { label: "Attendu", tone: "neutral" },
};
