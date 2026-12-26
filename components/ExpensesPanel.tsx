"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Users, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "./EmptyState";
import { ExpenseDialog } from "./ExpenseDialog";
import { Modal } from "./Modal";
import { Pagination } from "./Pagination";
import { SearchField } from "./SearchField";
import { SearchSelect } from "./SearchSelect";
import { FIELD, LABEL } from "./form";
import { useDashboard } from "@/lib/dashboard-context";
import { FINANCE_PERIODS, inFinancePeriod, type FinancePeriod } from "@/lib/finance-period";
import { expenseDoctorName, expenseReference, expenseTotals, type Expense, type ExpenseInput } from "@/lib/expenses";
import { money, padDate } from "@/lib/format";
import { matchesSearchFields } from "@/lib/search-normalization";
import { localCalendarDay } from "@/lib/patient-age";
import type { Member } from "@/lib/mock-data";

const ACTION = "clinical-touch min-h-[40px] rounded-full px-[14px] font-text text-label font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

function day(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

function ExpenseDetails({ expense, members, signedInId, onClose }: { expense: Expense; members: Member[]; signedInId: string | null; onClose: () => void }) {
  const creator = expenseDoctorName(expense.createdById, members, signedInId, expense.createdByNameSnapshot);
  return <Modal open touchClose onClose={onClose} labelledBy="expense-detail-title" title="Détail de la dépense" subtitle={`${expenseReference(expense.id)} · ${day(expense.date)}`} footer={<Button type="button" variant="secondary" size={null} onClick={onClose} className={`${ACTION} bg-secondary text-navy hover:bg-secondary-hover`}>Fermer</Button>}>
    <div className="space-y-3 px-5 py-4">
      <div className="rounded-card bg-[#f7f9fb] p-3"><h3 className="break-words text-[15px] font-semibold text-[#050616]">{expense.title}</h3><p className="mt-1 text-label text-ink-soft">Créée par {creator}</p></div>
      <dl className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
        <div className="rounded-field bg-[#f7f9fb] p-3"><dt className="text-meta font-semibold text-muted-foreground">Date de la dépense</dt><dd className="mt-1 text-label font-semibold text-[#152238]"><time dateTime={expense.date}>{padDate(expense.date)}</time></dd></div>
        <div className="rounded-field bg-[#f7f9fb] p-3"><dt className="text-meta font-semibold text-muted-foreground">Montant total</dt><dd className="mt-1 text-label font-semibold tabular-nums text-[#152238]">{money(expense.amount)}</dd></div>
      </dl>
      <section aria-label="Répartition de la dépense" className="rounded-card bg-[#f7f9fb] p-3">
        <h3 className="text-label font-semibold text-[#152238]">Répartition par médecin</h3>
        <ul className="mt-2 space-y-2">{expense.allocations.map(row => <li key={row.doctorId} className="flex flex-wrap items-baseline justify-between gap-2 rounded-tile bg-white px-3 py-2 text-label text-[#344054]"><span className="min-w-0 break-words">{expenseDoctorName(row.doctorId, members, signedInId, row.doctorNameSnapshot)}</span><strong className="tabular-nums text-[#152238]">{money(row.amount)}</strong></li>)}</ul>
      </section>
      {expense.note && <section aria-label="Note de la dépense" className="rounded-card bg-[#f7f9fb] p-3"><h3 className="text-label font-semibold text-[#152238]">Note</h3><p className="mt-1 whitespace-pre-wrap break-words text-label leading-[1.5] text-[#344054]">{expense.note}</p></section>}
      <p className="text-meta leading-[1.45] text-muted-foreground">Cette répartition est distincte des revenus individuels des factures. Aucun paiement réel n’est effectué.</p>
    </div>
  </Modal>;
}

export function ExpensesPanel() {
  const { state, dispatch, can } = useDashboard();
  const [period, setPeriod] = useState<FinancePeriod>("all");
  const [query, setQuery] = useState("");
  const [doctorFilter, setDoctorFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const pageSize = 10;
  useEffect(() => setPage(1), [period, query, doctorFilter]);

  const today = localCalendarDay();
  const windowed = useMemo(() => state.expenses.filter(expense => inFinancePeriod(expense.date, period, today)).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)), [state.expenses, period, today]);
  const totals = expenseTotals(windowed);
  const total = windowed.reduce((sum, expense) => sum + expense.amount, 0);
  const active = state.members.filter(member => member.role === "doctor" && !member.archived);
  const doctors = new Map<string, { label: string; amount: number; rows: number }>();
  for (const doctor of active) doctors.set(doctor.id, { label: expenseDoctorName(doctor.id, state.members, state.signedInId), amount: 0, rows: 0 });
  for (const expense of windowed) for (const row of expense.allocations) {
    const current = doctors.get(row.doctorId);
    doctors.set(row.doctorId, { label: current?.label ?? expenseDoctorName(row.doctorId, state.members, state.signedInId, row.doctorNameSnapshot), amount: (current?.amount ?? 0) + row.amount, rows: (current?.rows ?? 0) + 1 });
  }
  const byDoctor = [...doctors.entries()].sort((a, b) => b[1].amount - a[1].amount || a[1].label.localeCompare(b[1].label, "fr"));
  const filterDoctors = useMemo(() => {
    const options = new Map<string, string>();
    for (const doctor of state.members.filter(member => member.role === "doctor" && !member.archived)) options.set(doctor.id, expenseDoctorName(doctor.id, state.members, state.signedInId));
    for (const expense of state.expenses) for (const row of expense.allocations) if (!options.has(row.doctorId)) options.set(row.doctorId, expenseDoctorName(row.doctorId, state.members, state.signedInId, row.doctorNameSnapshot));
    return options;
  }, [state.members, state.expenses, state.signedInId]);
  useEffect(() => { if (doctorFilter !== "all" && !filterDoctors.has(doctorFilter)) setDoctorFilter("all"); }, [doctorFilter, filterDoctors]);
  const shown = windowed.filter(expense => {
    if (doctorFilter !== "all" && !expense.allocations.some(row => row.doctorId === doctorFilter)) return false;
    return matchesSearchFields(query, [expense.title, expense.note, expenseReference(expense.id), expenseDoctorName(expense.createdById, state.members, null, expense.createdByNameSnapshot), ...expense.allocations.flatMap(row => [expenseDoctorName(row.doctorId, state.members, null, row.doctorNameSnapshot), state.members.find(member => member.id === row.doctorId)?.name])]);
  });
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const currentPage = Math.min(page, pages);
  const rows = shown.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const detail = state.expenses.find(expense => expense.id === detailId);
  const filtered = !!query.trim() || doctorFilter !== "all";
  const clear = () => { setQuery(""); setDoctorFilter("all"); };
  const save = (expense: ExpenseInput) => {
    if (!can("billing.expenses.create")) return;
    dispatch({ type: "expenseAdd", expense });
    setAdding(false); setPeriod("all"); clear(); setPage(1);
  };

  return <>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="font-text text-[15px] font-semibold text-[#050616]">Dépenses du cabinet</h2><p className="mt-1 text-label leading-[1.5] text-ink-soft">Les dépenses et leurs répartitions sont partagées avec les médecins autorisés.{can("billing.expenses.create") ? " Vous pouvez en créer et attribuer un montant à un ou plusieurs médecins." : " La création est réservée aux membres autorisés."}</p></div>
      {can("billing.expenses.create") && <Button id="expense-add" type="button" size={null} onClick={() => setAdding(true)} className={`${ACTION} bg-primary text-white hover:bg-[#344260]`}><Plus aria-hidden="true" className="size-4" />Ajouter une dépense</Button>}
    </div>
    <p className="mt-2 text-meta leading-[1.45] text-muted-foreground">Les charges sont distinctes des revenus individuels des factures. Les données sont conservées uniquement pendant cette session.</p>

    <div className="mt-3 flex flex-wrap items-end gap-[10px]">
      <div role="group" aria-label="Période des dépenses" className="flex w-fit max-w-full flex-wrap gap-[2px] rounded-full bg-[#eef1f5] p-[3px]">
        {FINANCE_PERIODS.map(option => <button key={option.id} type="button" aria-pressed={period === option.id} onClick={() => setPeriod(option.id)} className={`clinical-touch flex min-h-[40px] cursor-pointer items-center gap-[5px] rounded-full px-[11px] text-label font-semibold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${period === option.id ? "bg-primary text-white" : "text-ink-soft hover:bg-white/70 hover:text-[#2c3037]"}`}>{option.label}<span className="text-meta font-medium tabular-nums">{state.expenses.filter(expense => inFinancePeriod(expense.date, option.id, today)).length}</span></button>)}
      </div>
      <div className="w-full min-w-0 sm:w-[220px]"><label htmlFor="expense-filter-doctor" className={LABEL}>Médecin</label><SearchSelect id="expense-filter-doctor" aria-label="Filtrer les dépenses par médecin" value={doctorFilter} onChange={event => setDoctorFilter(event.target.value)} className={FIELD}><option value="all">Tous les médecins</option>{[...filterDoctors.entries()].map(([id, label]) => <option key={id} value={id}>{label}</option>)}</SearchSelect></div>
      <div className="w-full min-w-0 sm:ml-auto sm:w-auto"><SearchField value={query} onChange={setQuery} label="Rechercher dans les dépenses" placeholder="Rechercher une dépense ou un médecin" clearLabel="Effacer la recherche de dépenses" width="w-full sm:w-[260px]" touchFriendly /></div>
    </div>

    <ul aria-label="Synthèse des dépenses" className="mt-3 grid grid-cols-2 gap-2 xl:grid-cols-4">
      <li className="rounded-[9px] bg-[#f7f9fb] px-3 py-[10px] ring-1 ring-inset ring-[#eef2f7]"><span className="block text-meta font-semibold uppercase tracking-[0.05em] text-muted-foreground">Total des dépenses</span><strong className="mt-1 block break-words text-[17px] font-semibold tabular-nums text-[#050616]">{money(total)}</strong></li>
      <li className="rounded-[9px] bg-[#f7f9fb] px-3 py-[10px] ring-1 ring-inset ring-[#eef2f7]"><span className="block text-meta font-semibold uppercase tracking-[0.05em] text-muted-foreground">Dépenses enregistrées</span><strong className="mt-1 block text-[17px] font-semibold tabular-nums text-[#050616]">{windowed.length}</strong></li>
      <li className="rounded-[9px] bg-[#f7f9fb] px-3 py-[10px] ring-1 ring-inset ring-[#eef2f7]"><span className="block text-meta font-semibold uppercase tracking-[0.05em] text-muted-foreground">Médecins concernés</span><strong className="mt-1 block text-[17px] font-semibold tabular-nums text-[#050616]">{Object.keys(totals).length}</strong></li>
      <li className="rounded-[9px] bg-[#f7f9fb] px-3 py-[10px] ring-1 ring-inset ring-[#eef2f7]"><span className="block text-meta font-semibold uppercase tracking-[0.05em] text-muted-foreground">Ma part</span><strong className="mt-1 block break-words text-[17px] font-semibold tabular-nums text-[#050616]">{money(state.signedInId ? totals[state.signedInId] ?? 0 : 0)}</strong></li>
    </ul>
    <p className="mt-2 text-meta leading-[1.45] text-muted-foreground">Les totaux ci-dessus et les charges par médecin couvrent toute la période sélectionnée, indépendamment de la recherche ou du filtre de médecin.</p>

    <div className="mt-3 grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_280px]">
      <section aria-label="Journal des dépenses" className="min-w-0">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="text-label font-semibold text-[#152238]">Journal des dépenses</h3><span aria-live="polite" className="text-meta text-muted-foreground">{shown.length} dépense{shown.length === 1 ? "" : "s"} affichée{shown.length === 1 ? "" : "s"}</span></div>
        {shown.length ? <ul className="space-y-2">{rows.map(expense => <li key={expense.id}>
          <button type="button" aria-haspopup="dialog" onClick={() => setDetailId(expense.id)} className="clinical-touch grid min-h-[64px] w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 rounded-[9px] bg-[#f7f9fb] p-3 text-left transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex sm:items-center">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-[#344b70] ring-1 ring-inset ring-[#e1e7ef]"><Wallet aria-hidden="true" className="size-4" strokeWidth={1.75} /></span>
            <span className="min-w-0 flex-1"><span className="block break-words text-label font-semibold leading-[1.4] text-[#050515]">{expense.title}</span><span className="mt-1 block break-words text-meta leading-[1.4] text-muted-foreground">{expenseReference(expense.id)} · <time dateTime={expense.date}>{day(expense.date)}</time> · Créée par {expenseDoctorName(expense.createdById, state.members, state.signedInId, expense.createdByNameSnapshot)}</span><span className="mt-2 flex flex-wrap gap-1">{expense.allocations.map(row => <span key={row.doctorId} className="max-w-full break-words rounded-full bg-white px-2 py-1 text-meta leading-[1.35] text-[#344054]">{expenseDoctorName(row.doctorId, state.members, state.signedInId, row.doctorNameSnapshot)} · <strong className="tabular-nums">{money(row.amount)}</strong></span>)}</span></span>
            <strong className="col-start-2 shrink-0 text-label font-semibold tabular-nums text-[#050515] sm:ml-auto">{money(expense.amount)}</strong>
          </button>
        </li>)}</ul> : <EmptyState compact kind={filtered ? "search" : "empty"} title={filtered ? "Aucune dépense ne correspond à vos filtres" : state.expenses.length ? "Aucune dépense pour cette période" : "Aucune dépense enregistrée"} description={filtered ? "Essayez un autre libellé ou médecin, ou effacez les filtres." : state.expenses.length ? "Choisissez une autre période pour consulter les dépenses du cabinet." : "Exemple : un loyer de 6 000 DA réparti en 2 000 DA entre trois médecins."} action={filtered ? { label: "Effacer les filtres", onClick: clear } : !state.expenses.length && can("billing.expenses.create") ? { label: "Ajouter une dépense", onClick: () => setAdding(true) } : undefined} />}
        {shown.length > pageSize && <div className="mt-2"><Pagination page={currentPage} pages={pages} onChange={setPage} label="Pagination des dépenses" touchFriendly showTooltips={false} summary={<span aria-live="polite">Affichage de {(currentPage - 1) * pageSize + 1} à {Math.min(currentPage * pageSize, shown.length)} sur {shown.length} dépenses</span>} /></div>}
      </section>
      <section aria-label="Charges par médecin" className="min-w-0 rounded-[9px] bg-[#f7f9fb] px-3 py-3 ring-1 ring-inset ring-[#eef2f7]">
        <div className="flex items-center gap-2"><Users aria-hidden="true" className="size-4 shrink-0 text-[#344b70]" /><h3 className="text-label font-semibold text-[#152238]">Charges par médecin</h3></div>
        <p className="mt-1 text-meta leading-[1.4] text-muted-foreground">Montants attribués sur la période sélectionnée.</p>
        <ul className="mt-3 space-y-2">{byDoctor.map(([id, row]) => <li key={id} className="flex flex-wrap items-baseline justify-between gap-2 text-label text-[#344054]"><span className="min-w-0 break-words">{row.label}{row.rows > 0 && <span className="ml-1 text-meta text-muted-foreground">({row.rows})</span>}</span><strong className="tabular-nums text-[#050515]">{money(row.amount)}</strong></li>)}</ul>
        {!byDoctor.length && <p className="mt-2 text-meta text-muted-foreground">Aucun médecin disponible.</p>}
      </section>
    </div>

    {adding && <ExpenseDialog doctors={state.members} onClose={() => setAdding(false)} onSave={save} />}
    {detail && <ExpenseDetails expense={detail} members={state.members} signedInId={state.signedInId} onClose={() => setDetailId(null)} />}
  </>;
}
