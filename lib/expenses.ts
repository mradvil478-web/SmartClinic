import type { Member } from "./mock-data";
import { memberFullName } from "./member-display";
import { localCalendarDay } from "./patient-age";

export const EXPENSE_AMOUNT_MAX = 100_000_000;
export const EXPENSE_TITLE_MAX = 120;
export const EXPENSE_NOTE_MAX = 500;

export type ExpenseAllocation = { doctorId: string; amount: number; doctorNameSnapshot?: string };
export type Expense = {
  id: string;
  title: string;
  date: string;
  amount: number;
  note?: string;
  createdById: string;
  createdByNameSnapshot?: string;
  createdAt: string;
  allocations: ExpenseAllocation[];
};

export type ExpenseDraftAllocation = { doctorId: string; amount: number | null };
export type ExpenseDraft = { title: string; date: string; amount: number | null; note?: string; allocations: ExpenseDraftAllocation[] };
export type ExpenseInput = { title: string; date: string; amount: number; note?: string; allocations: { doctorId: string; amount: number }[] };
export type ExpenseErrors = {
  title?: string;
  date?: string;
  amount?: string;
  note?: string;
  allocations?: string;
  rows: Record<number, { doctorId?: string; amount?: string }>;
};

/** Le cabinet utilise des dinars entiers, comme pour les factures. */
export function expenseAmount(value: string): number | null {
  const text = value.trim();
  if (!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)$/.test(text)) return null;
  const amount = Number(text.replace(/[ \u00a0\u202f]/g, ""));
  return Number.isSafeInteger(amount) ? amount : null;
}

function validAmount(amount: number | null): amount is number {
  return typeof amount === "number" && Number.isSafeInteger(amount) && amount > 0 && amount <= EXPENSE_AMOUNT_MAX;
}

export function expenseDateValid(date: string): boolean {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith("0000-")) return false;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function cleanExpenseTitle(title: string): string { return title.trim().replace(/\s+/g, " "); }

export function expenseTimestampValid(value: string): boolean {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 19) === value.slice(0, 19);
}

/** Validation commune au formulaire et au reducer ; une dépense doit être entièrement attribuée. */
export function expenseErrors(input: ExpenseDraft | undefined, members: Member[], today = localCalendarDay()): ExpenseErrors {
  const errors: ExpenseErrors = { rows: {} };
  if (!input || typeof input !== "object") return { ...errors, allocations: "Renseignez une dépense et au moins un médecin." };
  if (typeof input.title !== "string" || !cleanExpenseTitle(input.title)) errors.title = "Saisissez le libellé de la dépense.";
  else if (cleanExpenseTitle(input.title).length > EXPENSE_TITLE_MAX) errors.title = `Le libellé ne doit pas dépasser ${EXPENSE_TITLE_MAX} caractères.`;
  if (!expenseDateValid(input.date)) errors.date = "Saisissez une date valide.";
  else if (input.date > today) errors.date = "La date de la dépense ne peut pas être dans le futur.";
  if (!validAmount(input.amount)) errors.amount = `Saisissez un montant entier de 1 à ${EXPENSE_AMOUNT_MAX.toLocaleString("fr-FR")} DA.`;
  if (input.note !== undefined && (typeof input.note !== "string" || input.note.trim().length > EXPENSE_NOTE_MAX)) errors.note = `La note ne doit pas dépasser ${EXPENSE_NOTE_MAX} caractères.`;
  if (!Array.isArray(input.allocations) || input.allocations.length === 0) {
    errors.allocations = "Ajoutez au moins un médecin à la répartition.";
    return errors;
  }
  const seen = new Set<string>();
  let sum = 0;
  let validRows = true;
  const active = new Set(members.filter(member => member.role === "doctor" && !member.archived).map(member => member.id));
  for (const [index, row] of input.allocations.entries()) {
    if (!row || typeof row !== "object") { errors.rows[index] = { doctorId: "Sélectionnez un médecin actif du cabinet.", amount: "Saisissez un montant entier supérieur à zéro." }; validRows = false; continue; }
    const rowErrors: { doctorId?: string; amount?: string } = {};
    if (!row.doctorId) rowErrors.doctorId = "Sélectionnez un médecin.";
    else if (!active.has(row.doctorId)) rowErrors.doctorId = "Sélectionnez un médecin actif du cabinet.";
    else if (seen.has(row.doctorId)) rowErrors.doctorId = "Ce médecin est déjà sélectionné.";
    if (row.doctorId) seen.add(row.doctorId);
    if (!validAmount(row.amount)) rowErrors.amount = "Saisissez un montant entier supérieur à zéro, dans la limite de 100 000 000 DA.";
    if (Object.keys(rowErrors).length) { errors.rows[index] = rowErrors; validRows = false; }
    if (validAmount(row.amount)) sum += row.amount;
  }
  if (validRows && validAmount(input.amount)) {
    if (sum < input.amount) errors.allocations = `Il reste ${input.amount - sum} DA à répartir.`;
    if (sum > input.amount) errors.allocations = `La répartition dépasse le total de ${sum - input.amount} DA.`;
  }
  return errors;
}

export function expenseValid(errors: ExpenseErrors): boolean {
  return !errors.title && !errors.date && !errors.amount && !errors.note && !errors.allocations && Object.keys(errors.rows).length === 0;
}

/** Les éventuels dinars restants sont affectés aux premières lignes, jamais perdus. */
export function equalExpenseShares(total: number | null, count: number): number[] | null {
  if (!validAmount(total) || !Number.isInteger(count) || count < 1 || total < count) return null;
  const base = Math.floor(total / count), remainder = total % count;
  return Array.from({ length: count }, (_, index) => base + (index < remainder ? 1 : 0));
}

export function nextExpenseId(expenses: Expense[]): string {
  const sequence = expenses.reduce((max, item) => {
    const match = /^expense-(\d+)$/.exec(item.id);
    return match && Number.isSafeInteger(Number(match[1])) ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `expense-${sequence + 1}`;
}

export function expenseReference(id: string): string {
  const match = /^expense-(\d+)$/.exec(id);
  return match ? `DEP-${match[1].padStart(4, "0")}` : id;
}

export function expenseDoctorName(id: string, members: Member[], signedInId: string | null = null, snapshot?: string): string {
  const member = members.find(item => item.id === id && item.role === "doctor");
  if (snapshot) return `${snapshot}${id === signedInId && !member?.archived && !snapshot.endsWith(" (Vous)") ? " (Vous)" : ""}${member?.archived ? " · archivé" : ""}`;
  if (member) return `${memberFullName(member, signedInId)}${member.archived ? " · archivé" : ""}`;
  return "Médecin non disponible";
}

export function expenseTotals(expenses: Expense[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const expense of expenses) for (const allocation of expense.allocations) totals[allocation.doctorId] = (totals[allocation.doctorId] ?? 0) + allocation.amount;
  return totals;
}
