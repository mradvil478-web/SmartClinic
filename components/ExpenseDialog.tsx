"use client";

import { useRef, useState } from "react";
import { Plus, Split, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Combobox } from "./Combobox";
import { Modal } from "./Modal";
import { FIELD, LABEL } from "./form";
import { FormReadiness } from "./FormReadiness";
import { useDiscardChanges } from "./DiscardChangesDialog";
import { localCalendarDay } from "@/lib/patient-age";
import { money } from "@/lib/format";
import { memberFullName } from "@/lib/member-display";
import type { Member } from "@/lib/mock-data";
import { equalExpenseShares, expenseAmount, expenseErrors, expenseValid, EXPENSE_NOTE_MAX, EXPENSE_TITLE_MAX, type ExpenseInput } from "@/lib/expenses";

const ACTION = "clinical-touch min-h-[40px] rounded-full px-[14px] font-text text-label font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const ERROR = "mt-1 text-meta leading-[1.4] text-destructive";

type Row = { key: number; doctorId: string; amount: string };

export function ExpenseDialog({ doctors, onClose, onSave }: { doctors: Member[]; onClose: () => void; onSave: (expense: ExpenseInput) => void }) {
  const [title, setTitle] = useState("");
  const initialDate = useRef(localCalendarDay());
  const [date, setDate] = useState(initialDate.current);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [rows, setRows] = useState<Row[]>([{ key: 1, doctorId: "", amount: "" }]);
  const nextKey = useRef(2);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const active = doctors.filter(member => member.role === "doctor" && !member.archived);
  const total = expenseAmount(amount);
  const draft = { title, date, amount: total, note, allocations: rows.map(row => ({ doctorId: row.doctorId, amount: expenseAmount(row.amount) })) };
  const errors = expenseErrors(draft, doctors);
  const valid = expenseValid(errors);
  const dirty = !!title || date !== initialDate.current || !!amount || !!note || rows.some(row => !!row.doctorId || !!row.amount) || rows.length > 1;
  const { requestClose, dialog } = useDiscardChanges(dirty, onClose);
  const selected = new Set(rows.map(row => row.doctorId).filter(Boolean));
  const selectedValid = rows.every(row => active.some(doctor => doctor.id === row.doctorId)) && selected.size === rows.length;
  const split = selectedValid ? equalExpenseShares(total, rows.length) : null;
  const remainder = split && total !== null ? total % rows.length : 0;
  const sum = rows.reduce((value, row) => value + (expenseAmount(row.amount) ?? 0), 0);
  const allocationStarted = rows.some(row => expenseAmount(row.amount) !== null && expenseAmount(row.amount)! > 0);
  const mark = (key: string) => setTouched(previous => ({ ...previous, [key]: true }));
  const visible = (key: string, error?: string) => (touched[key] || submitted) ? error : undefined;
  const setRow = (key: number, patch: Partial<Row>) => setRows(previous => previous.map(row => row.key === key ? { ...row, ...patch } : row));
  const add = () => {
    const key = nextKey.current++;
    setRows(previous => [...previous, { key, doctorId: "", amount: "" }]);
    requestAnimationFrame(() => document.getElementById(`expense-doctor-${key}`)?.focus());
  };
  const remove = (key: number) => {
    const index = rows.findIndex(row => row.key === key);
    const remaining = rows.filter(row => row.key !== key);
    if (!remaining.length) return;
    setRows(remaining);
    const focus = remaining[Math.min(index, remaining.length - 1)];
    requestAnimationFrame(() => document.getElementById(`expense-doctor-${focus.key}`)?.focus());
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!valid) {
      const firstRow = Object.entries(errors.rows)[0];
      const id = errors.title ? "expense-title" : errors.date ? "expense-date" : errors.amount ? "expense-amount" : errors.note ? "expense-note" : firstRow ? `expense-${firstRow[1].doctorId ? "doctor" : "allocation"}-${rows[Number(firstRow[0])]?.key}` : "expense-allocation-status";
      document.getElementById(id)?.focus();
      return;
    }
    const allocations = rows.map(row => ({ doctorId: row.doctorId, amount: expenseAmount(row.amount)! }));
    onSave({ title, date, amount: total!, ...(note.trim() ? { note } : {}), allocations });
  };

  return <>
    <Modal open touchClose fullScreenMobile onClose={requestClose} onSubmit={submit} labelledBy="expense-title-heading" title="Nouvelle dépense" subtitle="Enregistrez une dépense du cabinet et répartissez son montant entre les médecins concernés." footer={
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" size={null} onClick={requestClose} className={`${ACTION} bg-secondary text-navy hover:bg-secondary-hover`}>Annuler</Button>
        <Button type="submit" size={null} disabled={!valid} aria-describedby={!valid && dirty ? "expense-readiness" : undefined} className={`${ACTION} bg-primary text-white hover:bg-[#344260] disabled:opacity-60`}>Enregistrer la dépense</Button>
      </div>
    }>
      <div className="space-y-[14px] px-[20px] py-[16px]">
        <p className="text-meta leading-[1.45] text-muted-foreground">Les champs marqués d’un astérisque sont obligatoires. Montants en dinars entiers (DA). N’inscrivez aucune donnée nominative ou médicale de patient dans le libellé ou la note.</p>
        <div className="grid grid-cols-1 gap-[12px] sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="expense-title" className={LABEL}>Libellé <span aria-hidden="true">*</span></label>
            <Input id="expense-title" data-autofocus value={title} onChange={event => setTitle(event.target.value)} onBlur={() => mark("title")} maxLength={EXPENSE_TITLE_MAX} required aria-invalid={!!visible("title", errors.title) || undefined} aria-describedby={visible("title", errors.title) ? "expense-title-error" : undefined} placeholder="Ex. : Loyer du cabinet" className={FIELD} />
            {visible("title", errors.title) && <p id="expense-title-error" className={ERROR}>{errors.title}</p>}
          </div>
          <div>
            <label htmlFor="expense-date" className={LABEL}>Date de la dépense <span aria-hidden="true">*</span></label>
            <Input id="expense-date" type="date" max={localCalendarDay()} value={date} onChange={event => setDate(event.target.value)} onBlur={() => mark("date")} required aria-invalid={!!visible("date", errors.date) || undefined} aria-describedby={visible("date", errors.date) ? "expense-date-error" : undefined} className={FIELD} />
            {visible("date", errors.date) && <p id="expense-date-error" className={ERROR}>{errors.date}</p>}
          </div>
          <div>
            <label htmlFor="expense-amount" className={LABEL}>Montant total (DA) <span aria-hidden="true">*</span></label>
            <Input id="expense-amount" inputMode="numeric" value={amount} onChange={event => setAmount(event.target.value)} onBlur={() => mark("amount")} required aria-invalid={!!visible("amount", errors.amount) || undefined} aria-describedby={visible("amount", errors.amount) ? "expense-amount-error" : undefined} placeholder="6 000" className={`${FIELD} tabular-nums`} />
            {visible("amount", errors.amount) && <p id="expense-amount-error" className={ERROR}>{errors.amount}</p>}
          </div>
        </div>

        <fieldset className="min-w-0 rounded-card border border-[#e4e9f0] p-[12px]" aria-describedby="expense-allocation-help">
          <legend className="px-1 text-label font-semibold text-[#152238]">Répartition par médecin <span aria-hidden="true">*</span></legend>
          <p id="expense-allocation-help" className="mb-3 text-meta leading-[1.45] text-muted-foreground">Choisissez les médecins concernés et indiquez le montant de chacun. La somme des parts doit être égale au total.</p>
          <div className="space-y-3">
            {rows.map((row, index) => {
              const rowErrors = errors.rows[index];
              const doctorError = visible(`doctor-${row.key}`, rowErrors?.doctorId);
              const amountError = visible(`allocation-${row.key}`, rowErrors?.amount);
              const options = active.filter(doctor => doctor.id === row.doctorId || !selected.has(doctor.id)).map(doctor => ({ id: doctor.id, label: memberFullName(doctor), meta: doctor.unit, keywords: `${doctor.name} ${doctor.unit}` }));
              return <div key={row.key} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2 sm:grid-cols-[minmax(0,1fr)_130px_auto]">
                <div className="col-span-2 min-w-0 sm:col-span-1" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) mark(`doctor-${row.key}`); }}>
                  <Combobox id={`expense-doctor-${row.key}`} label={`Médecin ${index + 1}`} value={row.doctorId} options={options} onChange={doctorId => { setRow(row.key, { doctorId }); mark(`doctor-${row.key}`); }} placeholder="Sélectionner un médecin" emptyLabel="Aucun médecin disponible" clearable={false} required invalid={!!doctorError} hint={doctorError ? <span id={`expense-doctor-error-${row.key}`} className="text-destructive">{doctorError}</span> : undefined} />
                </div>
                <div className="min-w-0">
                  <label htmlFor={`expense-allocation-${row.key}`} className={LABEL}>Montant (DA) <span aria-hidden="true">*</span><span className="sr-only"> pour le médecin {index + 1}</span></label>
                  <Input id={`expense-allocation-${row.key}`} aria-label={`Montant du médecin ${index + 1} (DA)`} inputMode="numeric" value={row.amount} onChange={event => setRow(row.key, { amount: event.target.value })} onBlur={() => mark(`allocation-${row.key}`)} required aria-invalid={!!amountError || undefined} aria-describedby={amountError ? `expense-allocation-error-${row.key}` : undefined} placeholder="2 000" className={`${FIELD} tabular-nums`} />
                  {amountError && <p id={`expense-allocation-error-${row.key}`} className={ERROR}>{amountError}</p>}
                </div>
                <Button type="button" variant="secondary" size={null} aria-label={`Retirer le médecin ${index + 1}`} disabled={rows.length === 1} onClick={() => remove(row.key)} className="clinical-touch mt-[17px] min-h-[40px] min-w-[40px] rounded-card bg-secondary px-2 text-ink-soft hover:bg-secondary-hover hover:text-destructive disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><Trash2 aria-hidden="true" className="size-4" /></Button>
              </div>;
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="secondary" size={null} onClick={add} disabled={rows.length >= active.length} className={`${ACTION} bg-[#eef2f8] text-navy hover:bg-[#e1e8f3] disabled:opacity-50`}><Plus aria-hidden="true" className="size-4" />Ajouter un médecin</Button>
            <Button type="button" variant="secondary" size={null} onClick={() => { if (split) setRows(previous => previous.map((row, index) => ({ ...row, amount: String(split[index]) }))); }} disabled={!split} className={`${ACTION} bg-[#eef2f8] text-navy hover:bg-[#e1e8f3] disabled:opacity-50`}><Split aria-hidden="true" className="size-4" />Répartir également</Button>
          </div>
          {selectedValid && total !== null && total > 0 && total < rows.length && <p className="mt-2 text-meta leading-[1.4] text-muted-foreground">Le montant total doit permettre au moins 1 DA par médecin sélectionné.</p>}
          {remainder > 0 && <p className="mt-2 text-meta leading-[1.4] text-muted-foreground">Le montant n’est pas divisible : {remainder} DA supplémentaire{remainder === 1 ? "" : "s"} sera attribué aux premières lignes.</p>}
          <div id="expense-allocation-status" tabIndex={-1} aria-live="polite" className="mt-3 rounded-field bg-secondary px-3 py-2 text-label text-[#344054]">
            <p className="flex flex-wrap justify-between gap-2"><span>Montant réparti</span><strong className="tabular-nums">{money(sum)}</strong></p>
            {total !== null && total > 0 && <p className={`mt-1 flex flex-wrap justify-between gap-2 ${sum === total ? "text-success-ink" : sum > total ? "text-destructive" : "text-[#6b4b08]"}`}><span>{sum > total ? "Dépassement" : sum === total ? "Répartition équilibrée" : "Reste à répartir"}</span><strong className="tabular-nums">{money(Math.abs(total - sum))}</strong></p>}
            {allocationStarted && errors.allocations && <p className="sr-only">{errors.allocations}</p>}
          </div>
        </fieldset>

        <div>
          <label htmlFor="expense-note" className={LABEL}>Note <span className="font-normal">(facultatif)</span></label>
          <textarea id="expense-note" value={note} onChange={event => setNote(event.target.value)} onBlur={() => mark("note")} maxLength={EXPENSE_NOTE_MAX} rows={3} aria-invalid={!!visible("note", errors.note) || undefined} aria-describedby={visible("note", errors.note) ? "expense-note-error" : undefined} placeholder="Précisions utiles sur cette dépense" className={`${FIELD} min-h-[80px] resize-y py-2 leading-[1.45]`} />
          {visible("note", errors.note) && <p id="expense-note-error" className={ERROR}>{errors.note}</p>}
        </div>
        {!valid && dirty && <div id="expense-readiness"><FormReadiness messages={[
          errors.title, errors.date, errors.amount, errors.note,
          ...Object.values(errors.rows).flatMap(row => [row.doctorId, row.amount]).slice(0, 2),
          errors.allocations,
        ]} /></div>}
      </div>
    </Modal>
    {dialog}
  </>;
}
