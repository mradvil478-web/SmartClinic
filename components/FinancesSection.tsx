"use client";
import { EmptyState } from "./EmptyState";
import { memberDisplayName } from "@/lib/member-display";

import { PatientReferenceAvatar } from "./PatientReferenceAvatar";

/* "Finances": the clinic's ledger. The period and status pills slice it, the tiles answer what was
   billed, what came in and what is still owed, and a row opens the invoice behind it. Payments are
   recorded against an unpaid invoice, so an overdue row turns paid without leaving the screen. */
import { useEffect, useMemo, useState } from "react";
import { Wallet, FileDown, ReceiptText, Info } from "lucide-react";
import { m } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ExpensesPanel } from "./ExpensesPanel";
import { FINANCE_PERIODS, inFinancePeriod, type FinancePeriod } from "@/lib/finance-period";
import { StatusBadge } from "./StatusBadge";
import { INVOICE_STATUS } from "@/lib/ui-status";

import { useDashboard } from "@/lib/dashboard-context";
import { APP_TODAY, invoiceStatusOf, owedOf, paidOf } from "@/lib/mock-data";
import { localCalendarDay } from "@/lib/patient-age";
import type { Invoice, InvoiceKind, InvoiceStatus } from "@/lib/mock-data";
import { money, shortDay } from "@/lib/format";
import { InvoiceDialog } from "./InvoiceDialog";
import { PaymentDialog } from "./PaymentDialog";
import { Modal } from "./Modal";
import { SearchField } from "./SearchField";
import { Tooltip } from "./Tooltip";
import { Pagination } from "./Pagination";

type Period = FinancePeriod;

type StatusFilter = "all" | InvoiceStatus;

const STATUS = INVOICE_STATUS;

const KINDS: Record<InvoiceKind, { label: string; bar: string }> = {
  consult: { label: "Consultations", bar: "bg-[#26375f]" },
  imaging: { label: "Imagerie", bar: "bg-[#4f6ca6]" },
  labs: { label: "Analyses", bar: "bg-[#9db4da]" },
  procedure: { label: "Actes", bar: "bg-lime" },
};

const KIND_ORDER: InvoiceKind[] = ["consult", "imaging", "labs", "procedure"];

/** Whole days between two ISO days, for "4 days late". */
function daysBetween(from: string, to: string) {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/**
 * The ledger. Everything lives in this screen: recording a payment rewrites one invoice and the
 * tiles, the pills and the chase list follow from it.
 */
export function FinancesSection() {
  const { state, dispatch, can } = useDashboard();
  const reduceMotion = useSafeReducedMotion();
  const [period, setPeriod] = useState<Period>(() => state.invoices.some(invoice => inFinancePeriod(invoice.date, "month")) ? "month" : "all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [tab, setTab] = useState<"billing" | "expenses">(() => can("billing.view") ? "billing" : "expenses");
  const tabs = [
    ...(can("billing.view") ? [{ id: "billing" as const, label: "Facturation", icon: ReceiptText }] : []),
    ...(can("billing.expenses.view") ? [{ id: "expenses" as const, label: "Dépenses", icon: Wallet }] : []),
  ];
  const activeTab = tabs.some(item => item.id === tab) ? tab : tabs[0]?.id;
  useEffect(() => { if (activeTab && activeTab !== tab) setTab(activeTab); }, [activeTab, tab]);
  const [query, setQuery] = useState("");
  /** the side card groups the money by act or by doctor */
  const [breakdown, setBreakdown] = useState<"act" | "doctor">("act");
  const [openId, setOpenId] = useState<string | null>(null);
  const [payId, setPayId] = useState<string | null>(null);
  /** the allocation policy is a rule, not a card: it opens on demand */
  const [policyOpen, setPolicyOpen] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  useEffect(() => setPage(1), [period, status, query]);

  /** the same ledger the patient dossier reads: one payment, one number everywhere */
  const ledger = state.invoices;

  const doctorName = (id: string) => {
    const member = state.members.find((m) => m.id === id && m.role === "doctor");
    return member ? memberDisplayName(member, state.signedInId) : "Médecin non attribué";
  };
  const replacementContext = (holderId?: string) => {
    const holder = holderId && state.members.find(item => item.id === holderId && item.role === "doctor");
    return holder ? ` · remplaçant de ${memberDisplayName(holder, state.signedInId)}` : "";
  };

  /** the ledger inside the period — the tiles, the pills and the chase list count from here */
  const windowed = useMemo(
    () =>
      ledger
        .filter((invoice) => inFinancePeriod(invoice.date, period))
        .sort((a, b) =>
          `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`),
        ),
    [ledger, period],
  );

  const counts = {
    paid: windowed.filter((i) => invoiceStatusOf(i) === "paid").length,
    pending: windowed.filter((i) => invoiceStatusOf(i) === "pending").length,
    overdue: windowed.filter((i) => invoiceStatusOf(i) === "overdue").length,
  };

  const shown = windowed.filter((invoice) => {
    if (status !== "all" && invoiceStatusOf(invoice) !== status) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      invoice.patient.toLowerCase().includes(q) ||
      invoice.act.toLowerCase().includes(q) ||
      invoice.number.toLowerCase().includes(q) ||
      (doctorName(invoice.doctorId).toLowerCase().includes(q) || replacementContext(invoice.replacementForDoctorId).toLowerCase().includes(q) || (state.members.find(m => m.id === invoice.doctorId)?.name.toLowerCase().includes(q) ?? false))
    );
  });
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const currentPage = Math.min(page, pages);
  const pageRows = shown.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const firstVisible = shown.length ? (currentPage - 1) * pageSize + 1 : 0;
  const lastVisible = Math.min(currentPage * pageSize, shown.length);

  const billed = windowed.reduce((sum, i) => sum + i.total, 0);
  const collected = windowed.reduce((sum, i) => sum + paidOf(i), 0);
  const owed = windowed.reduce((sum, i) => sum + owedOf(i), 0);
  const collectionRate = billed === 0 ? 0 : Math.round((collected / billed) * 100);

  /** what came in, grouped by the kind of act that earned it */
  const byKind = KIND_ORDER.map((kind) => {
    const rows = windowed.filter((i) => i.kind === kind);
    const amount = rows.reduce(
      (sum, i) => sum + paidOf(i),
      0,
    );
    return { kind, amount, rows: rows.length };
  });
  const byKindTop = Math.max(1, ...byKind.map((row) => row.amount));

  /** Every receipt belongs to the doctor on its invoice, including legacy and replacement invoices. */
  const doctors = state.members.filter((member) => member.role === "doctor");
  const knownDoctorIds = new Set(doctors.map((member) => member.id));
  const allocatedReceipts = windowed.filter(invoice => paidOf(invoice) > 0).map(invoice => ({ invoiceId: invoice.id, doctorId: invoice.doctorId, amount: paidOf(invoice) }));
  const unassigned = allocatedReceipts.filter(row => !knownDoctorIds.has(row.doctorId));
  const byDoctor = [...doctors
    .map((member) => {
      const rows = allocatedReceipts.filter(row => row.doctorId === member.id);
      const amount = rows.reduce((sum, row) => sum + row.amount, 0);
      const short = memberDisplayName(member, state.signedInId);
      return { id: member.id, label: `${short}${member.archived ? " · archivé" : ""}`, amount, rows: new Set(rows.map(row => row.invoiceId)).size };
    }), ...(unassigned.length ? [{
      id: "unassigned", label: "Médecin non attribué", rows: new Set(unassigned.map(row => row.invoiceId)).size,
      amount: unassigned.reduce((sum, row) => sum + row.amount, 0),
    }] : [])].sort((a, b) => b.amount - a.amount);
  const byDoctorTop = Math.max(1, ...byDoctor.map((row) => row.amount));
  const bars = (breakdown === "act" ? byKind : byDoctor).map((row) => ({
    key: "kind" in row ? row.kind : row.id,
    label: "kind" in row ? KINDS[row.kind].label : row.label,
    amount: row.amount,
    rows: row.rows,
  }));
  const barsTop = breakdown === "act" ? byKindTop : byDoctorTop;

  /** the oldest money still owed, worst first */
  const chase = windowed
    .filter((i) => invoiceStatusOf(i) === "overdue")
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);

  const open = ledger.find((i) => i.id === openId) ?? null;
  const paying = ledger.find((i) => i.id === payId) ?? null;
  const unpaid = ledger
    .filter((i) => invoiceStatusOf(i) !== "paid")
    .sort((a, b) => a.date.localeCompare(b.date));



  const settle = (id: string, amount: number, method: Invoice["method"]) => {
    setPayId(null);
    setOpenId(null);
    if (method && can("billing.collect")) {
      dispatch({ type: "payInvoice", id, amount, method, paidOn: localCalendarDay() });
    }
  };

  const tiles = [
    {
      label: "Facturé",
      value: money(billed),
      note: `${windowed.length} ${windowed.length === 1 ? "facture" : "factures"} · montant dû par les patients`,
    },
    {
      label: "Encaissé",
      value: money(collected),
      note: `${collectionRate} % du montant facturé encaissé`,
    },
    {
      label: "Reste à payer",
      value: money(owed),
      note: `${counts.pending + counts.overdue} ${counts.pending + counts.overdue === 1 ? "facture impayée" : "factures impayées"} · ${counts.pending} en attente`,
    },
    {
      label: "En retard",
      value: money(
        windowed
          .filter((i) => invoiceStatusOf(i) === "overdue")
          .reduce((sum, i) => sum + owedOf(i), 0),
      ),
      note: `${counts.overdue} ${counts.overdue === 1 ? "facture en retard" : "factures en retard"}`,
    },
  ];

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section role="region" aria-label="Contenu des finances" tabIndex={0} className="scroll-thin flex min-h-0 flex-1 flex-col overflow-y-auto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-navy rounded-[12px] bg-white px-[22px] py-[20px]">
        <div className="flex flex-wrap items-center gap-[8px]">
          <h1 className="font-display text-[17px] font-medium leading-none tracking-[-0.004em] text-[#050616]">
            Finances
          </h1>
          {activeTab === "billing" && <div className="ml-auto flex max-w-full flex-wrap items-center gap-[8px]">
            <Button
              size={null}
              type="button"
              onClick={() => setPayId(unpaid[0]?.id ?? null)}
              disabled={unpaid.length === 0 || !can("billing.collect")}
              className="clinical-touch flex min-h-[40px] cursor-pointer items-center gap-[5px] rounded-full bg-navy px-[14px] py-[7px] font-text text-label font-semibold leading-none text-[#f5fdff] transition-[filter,transform] hover:brightness-125 active:scale-[0.99] disabled:cursor-default disabled:brightness-100 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020]"
            >
              <Wallet aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.75} />
              Enregistrer un paiement
            </Button>
            <Button variant="secondary" size={null} type="button" disabled aria-describedby="finance-export-info" className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-[13px] py-[7px] font-text text-label font-semibold text-muted-foreground disabled:opacity-100">
              <FileDown aria-hidden="true" className="size-[14px] shrink-0" strokeWidth={1.75} /> Export indisponible
            </Button>
          </div>}
        </div>

        <Tabs value={activeTab ?? ""} onValueChange={value => { if (tabs.some(item => item.id === value)) setTab(value as "billing" | "expenses"); }} className="mt-[12px] gap-0">
          <TabsList unstyled aria-label="Finances" className="flex w-fit max-w-full flex-wrap gap-[2px] rounded-full bg-[#eef1f5] p-[3px]">
            {tabs.map(item => { const Icon = item.icon; return <TabsTrigger unstyled key={item.id} value={item.id} id={`finance-tab-${item.id}`} aria-controls={`finance-panel-${item.id}`} className={`clinical-touch flex min-h-[40px] cursor-pointer items-center gap-[5px] rounded-full px-[13px] text-label font-semibold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${activeTab === item.id ? "bg-navy text-[#e6eff9]" : "text-ink-soft hover:bg-white/70 hover:text-[#2c3037]"}`}><Icon aria-hidden="true" className="size-[13px] shrink-0" strokeWidth={1.75} />{item.label}</TabsTrigger>; })}
          </TabsList>
          {can("billing.view") && <div role="tabpanel" id="finance-panel-billing" aria-labelledby="finance-tab-billing" tabIndex={0} hidden={activeTab !== "billing"} className={`${activeTab === "billing" ? "flex" : "hidden"} mt-[12px] min-w-0 flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy`}>
          {activeTab === "billing" && <>
        <p className="mt-[8px] font-text text-label leading-[1.5] tracking-[-0.01em] text-ink-soft">
          Démonstration uniquement · données conservées pendant cette session. Référence des exemples : 19 oct. 2026. Une facture d’exemple impayée antérieure, sans échéance enregistrée, est considérée en retard. Les filtres suivent la date locale ; les nouvelles factures sans échéance restent en attente. Aucun paiement réel.
        </p>
        <p id="finance-export-info" className="mt-[4px] font-text text-meta leading-[1.45] text-muted-foreground">Les montants encaissés correspondent aux règlements des factures émises sur la période, quelle que soit leur date de paiement.</p>

        <button
          type="button"
          onClick={() => setPolicyOpen(true)}
          aria-haspopup="dialog"
          className="clinical-touch mt-[12px] flex w-fit max-w-full cursor-pointer items-center gap-[6px] rounded-full bg-[#f7f9fb] px-[12px] py-[8px] font-text text-label font-semibold leading-none text-navy ring-1 ring-inset ring-[#e8edf3] transition-colors hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
        >
          <Info aria-hidden="true" className="size-[14px] shrink-0 text-[#3b5675]" strokeWidth={1.75} />
          Répartition comptable des paiements
        </button>

        <Modal
          open={policyOpen}
          compact
          onClose={() => setPolicyOpen(false)}
          labelledBy="finance-revenue-policy-title"
          title="Répartition comptable des paiements"
          subtitle="Règle d’attribution appliquée aux encaissements de cette session de démonstration."
          footer={<Button type="button" onClick={() => setPolicyOpen(false)} className="clinical-touch min-h-[40px] rounded-full bg-navy px-[14px] py-[8px] font-text text-label font-semibold text-white hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">Fermer</Button>}
        >
          <div role="group" aria-label="Répartition des revenus" className="flex flex-col gap-[10px] px-[20px] py-[16px]">
            <StatusBadge tone="info">Individuels par médecin</StatusBadge>
            <p className="font-text text-label leading-[1.5] text-[#344054]">Chaque paiement est attribué au médecin indiqué sur la facture ; aucune part n’est transférée au titulaire.</p>
            <p className="font-text text-label leading-[1.5] text-[#344054]">Chaque règlement conserve son attribution. Le solde impayé reste attribué au même médecin au prochain paiement.</p>
          </div>
        </Modal>

        <div className="mt-[14px] flex flex-wrap items-center gap-[10px]">
          <div
            role="group"
            aria-label="Période de facturation"
            className="flex w-fit max-w-full flex-wrap gap-[2px] rounded-full bg-[#eef1f5] p-[3px]"
          >
            {FINANCE_PERIODS.map((option) => {
              const active = period === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPeriod(option.id)}
                  className={`clinical-touch flex min-h-[40px] cursor-pointer items-center gap-[5px] rounded-full px-[11px] font-text text-label font-semibold leading-none tracking-[-0.02em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${
                    active
                      ? "bg-navy text-[#e6eff9]"
                      : "text-ink-soft hover:bg-white/70 hover:text-[#2c3037]"
                  }`}
                >
                  {option.label}
                  <span
                    className={`font-text text-meta font-medium leading-none tabular-nums ${
                      active ? "text-[#cfdcf0]" : "text-muted-foreground"
                    }`}
                  >
                    {ledger.filter((i) => inFinancePeriod(i.date, option.id)).length}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Statut de la facture"
            className="flex flex-wrap items-center gap-[6px]"
          >
            {(["all", "paid", "pending", "overdue"] as StatusFilter[]).map(
              (option) => {
                const active = status === option;
                const label =
                  option === "all" ? "Toutes" : STATUS[option].label;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatus(option)}
                    className={`clinical-touch min-h-[40px] cursor-pointer rounded-full px-[11px] py-[6px] font-text text-meta font-semibold leading-none tracking-[-0.02em] ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${
                      active
                        ? "bg-white text-navy ring-navy"
                        : "bg-white text-muted-foreground ring-[#e4e9f0] hover:bg-[#f7f9fb] hover:text-[#3a4049]"
                    }`}
                  >
                    {label}
                  </button>
                );
              },
            )}
          </div>

          <div className="w-full min-w-0 sm:ml-auto sm:w-auto">
            <SearchField
              value={query}
              onChange={setQuery}
              label="Rechercher dans le journal de facturation"
              placeholder="Rechercher une facture, un patient ou un acte"
              clearLabel="Effacer la recherche de factures"
              width="w-full sm:w-[260px]"
              touchFriendly
              summary={
                query.trim()
                  ? `${shown.length} sur ${windowed.length}`
                  : undefined
              }
            />
          </div>
        </div>

        <ul className="mt-[10px] grid grid-cols-2 gap-[8px] xl:grid-cols-4">
          {tiles.map((tile) => (
            <li
              key={tile.label}
              className="rounded-[9px] bg-[#f7f9fb] px-[12px] py-[10px] ring-inset ring-1 ring-[#eef2f7]"
            >
              <span className="block font-text text-meta font-semibold uppercase leading-none tracking-[0.06em] text-muted-foreground">
                {tile.label}
              </span>
              <span className="mt-[6px] block break-words font-display text-[17px] font-medium leading-[1.2] tracking-[-0.01em] tabular-nums text-[#050616]">
                {tile.value}
              </span>
              <span className="mt-[5px] block font-text text-meta leading-[1.4] tracking-[-0.01em] text-muted-foreground">
                {tile.note}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-[10px] grid grid-cols-1 gap-[12px] xl:grid-cols-[minmax(0,1fr)_262px]">
          <div className="min-w-0">
            <p className="mb-[6px] shrink-0 font-text text-meta leading-none tracking-[-0.01em] text-muted-foreground">
              Les totaux ci-dessus couvrent toute la période, indépendamment de la recherche ou du filtre de statut.
            </p>
            <ul aria-label="Journal des factures" className="flex flex-col gap-[6px]">
              {pageRows.map((invoice) => {
                const state_ = invoiceStatusOf(invoice);
                const pill = STATUS[state_];
                const left = owedOf(invoice);
                return (
                  <m.li key={invoice.id} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.14 }}>
                    <button type="button" aria-haspopup="dialog" onClick={() => setOpenId(invoice.id)} className="clinical-touch grid min-h-[56px] w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-start gap-x-[10px] gap-y-[6px] rounded-[9px] bg-[#f7f9fb] px-[11px] py-[10px] text-left transition-colors hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy sm:flex sm:items-center">
                      <PatientReferenceAvatar patientId={invoice.patientId} name={invoice.patient} size={32} />
                      <span className="min-w-0 flex-1">
                        <span className="block break-words font-text text-label font-semibold leading-[1.35] text-[#050515]">{invoice.patient}</span>
                        <span className="mt-[3px] block break-words font-text text-meta leading-[1.4] text-muted-foreground">{invoice.act} · {doctorName(invoice.doctorId)}{replacementContext(invoice.replacementForDoctorId)}</span>
                      </span>
                      <span className="col-start-2 flex min-w-0 flex-wrap items-center gap-x-[10px] gap-y-[6px] sm:justify-end">
                        <span className="font-text text-meta leading-[1.4] tabular-nums text-muted-foreground">{shortDay(invoice.date)}</span>
                        <span className="font-text text-label font-semibold leading-[1.4] tabular-nums text-[#050515]"><span className="font-normal text-muted-foreground">{left > 0 ? "À régler : " : "Montant facturé : "}</span>{money(left > 0 ? left : invoice.total)}</span>
                        <span className="font-text text-meta leading-[1.4] tabular-nums text-muted-foreground">#{invoice.number.slice(-4)}</span>
                        <Tooltip label={pill.hint}><StatusBadge tone={pill.tone}>{pill.label}</StatusBadge></Tooltip>
                      </span>
                    </button>
                  </m.li>
                );
              })}
            </ul>

            {shown.length === 0 && (
              <EmptyState compact className="mt-[10px]" kind={query.trim() || status !== "all" ? "search" : "empty"} title="Aucune facture trouvée" description={query.trim() ? `Aucune facture ne correspond à « ${query.trim()} » dans cette période.` : status === "all" ? "Aucune facture pour cette période." : `Aucune facture ${STATUS[status].label.toLowerCase()} pour cette période.`} action={query.trim() || status !== "all" ? { label: "Effacer les filtres", onClick: () => { setQuery(""); setStatus("all"); } } : undefined} />
            )}
            {shown.length > 0 && <div className="mt-[10px]"><Pagination page={currentPage} pages={pages} onChange={setPage} label="Pagination des factures" touchFriendly showTooltips={false} summary={<span aria-live="polite">Affichage de {firstVisible} à {lastVisible} sur {shown.length} facture{shown.length === 1 ? "" : "s"}</span>} /></div>}
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-[8px] sm:grid-cols-2 xl:flex xl:flex-col">
            <div className="rounded-[9px] bg-[#f7f9fb] px-[12px] py-[11px]">
              <div className="flex items-baseline justify-between gap-[6px]">
                <p className="font-text text-meta font-semibold uppercase leading-none tracking-[0.06em] text-muted-foreground">
                  Encaissé
                </p>
                <div
                  role="group"
                  aria-label="Regrouper les montants par"
                  className="flex gap-[2px] rounded-full bg-[#e7ebf1] p-[2px]"
                >
                  {(
                    [
                      { id: "act", label: "Acte" },
                      { id: "doctor", label: "Médecin" },
                    ] as const
                  ).map((option) => {
                    const active = breakdown === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setBreakdown(option.id)}
                        className={`clinical-touch min-h-[40px] cursor-pointer rounded-full px-[9px] py-[5px] font-text text-meta font-semibold leading-none tracking-[-0.02em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${
                          active
                            ? "bg-white text-navy shadow-[0_1px_2px_rgba(11,16,32,0.12)]"
                            : "text-muted-foreground hover:text-[#3a4049]"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <ul aria-label={breakdown === "doctor" ? "Encaissements par médecin" : "Encaissements par acte"} className="mt-[9px] flex flex-col gap-[7px]">
                {bars.map((row) => (
                  <li key={row.key}>
                    <span className="flex items-baseline justify-between gap-[6px] font-text text-meta leading-none tracking-[-0.01em] text-[#3f4652]">
                      <span className="truncate">
                        {row.label}
                        <span className="ml-[4px] text-muted-foreground">
                          {row.rows}
                        </span>
                      </span>
                      <span className="shrink-0 tabular-nums text-[#050515]">
                        {money(row.amount)}
                      </span>
                    </span>
                    <span className="mt-[4px] flex h-[4px] w-full overflow-hidden rounded-full bg-[#e7ebf1]">
                      <span
                        className={`h-full rounded-full ${breakdown === "act" ? KINDS[row.key as InvoiceKind].bar : "bg-[#26375f]"}`}
                        style={{
                          width: row.amount
                            ? `${Math.max(3, Math.round((row.amount / barsTop) * 100))}%`
                            : "0%",
                        }}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[9px] bg-[#f7f9fb] px-[12px] py-[11px]">
              <p className="font-text text-meta font-semibold uppercase leading-none tracking-[0.06em] text-muted-foreground">
                Factures en retard
              </p>
              {chase.length === 0 ? (
                <p className="mt-[8px] font-text text-meta leading-[1.4] tracking-[-0.01em] text-muted-foreground">
                  Aucune facture en retard pour cette période.
                </p>
              ) : (
                <ul className="mt-[8px] flex flex-col gap-[6px]">
                  {chase.map((invoice) => {
                    const late = daysBetween(invoice.date, invoice.consultId ? localCalendarDay() : APP_TODAY);
                    return (
                      <li
                        key={invoice.id}
                        className="flex items-center gap-[6px]"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-text text-meta font-semibold leading-none tracking-[-0.02em] text-[#050515]">
                            {invoice.patient}
                          </span>
                          <span className="mt-[3px] block truncate font-text text-meta leading-none tracking-[-0.01em] text-[#9b1c1c]">
                            {money(owedOf(invoice))} · {late} jour{late === 1 ? "" : "s"} de retard
                          </span>
                        </span>

                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
          </>}
          </div>}
          {can("billing.expenses.view") && <div role="tabpanel" id="finance-panel-expenses" aria-labelledby="finance-tab-expenses" tabIndex={0} hidden={activeTab !== "expenses"} className={`${activeTab === "expenses" ? "flex" : "hidden"} mt-[12px] min-w-0 flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy`}>
            {activeTab === "expenses" && <ExpensesPanel />}
          </div>}
        </Tabs>

      </section>

      {activeTab === "billing" && open && (
        <InvoiceDialog
          invoice={open}
          doctor={doctorName(open.doctorId)}
          members={state.members}
          signedInId={state.signedInId}
          onClose={() => setOpenId(null)}
          onPay={can("billing.collect") ? () => {
            setOpenId(null);
            setPayId(open.id);
          } : undefined}
          onOpenRecord={
            can("records.view")
              ? () => {
                  setOpenId(null);
                  dispatch({ type: "record", id: open.patientId });
                }
              : undefined
          }
        />
      )}

      {activeTab === "billing" && paying && (
        <PaymentDialog
          invoices={unpaid}
          selectedId={paying.id}
          onClose={() => setPayId(null)}
          onConfirm={(id, amount, method) => settle(id, amount, method)}
        />
      )}
    </div>
  );
}
