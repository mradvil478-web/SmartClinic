"use client";
import { Tooltip } from "./Tooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Wallet } from "lucide-react";


/* Recording a payment: which invoice, how much came in and how. The amount starts at what is owed,
   so the common case is a single Enter; a smaller amount is kept as a part-payment. */
import { useState } from "react";

import { owedOf, type Invoice, type PaymentMethod } from "@/lib/mock-data";
import { useDashboard } from "@/lib/dashboard-context";
import { memberDisplayName } from "@/lib/member-display";
import { Combobox } from "./Combobox";
import { FIELD, LABEL } from "./form";
import { Modal } from "./Modal";
import { money } from "@/lib/format";

const METHODS: { id: PaymentMethod; label: string; hint: string }[] = [
  { id: "card", label: "Carte", hint: "Payé par carte à l’accueil" },
  { id: "cash", label: "Espèces", hint: "Paiement en espèces" },
  { id: "transfer", label: "Virement", hint: "Virement bancaire" },
];

export function PaymentDialog({
  invoices,
  selectedId,
  onClose,
  onConfirm,
}: {
  /** every invoice with money left on it */
  invoices: Invoice[];
  /** the invoice the field starts on */
  selectedId: string;
  onClose: () => void;
  onConfirm: (id: string, amount: number, method: PaymentMethod) => void;
}) {
  const { state } = useDashboard();
  const [id, setId] = useState(selectedId);
  const [amount, setAmount] = useState(() => {
    const first = invoices.find((i) => i.id === selectedId) ?? invoices[0];
    return first ? String(owedOf(first)) : "";
  });
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [error, setError] = useState("");

  const invoice = invoices.find((i) => i.id === id);
  const owed = invoice ? owedOf(invoice) : 0;
  const beneficiary = invoice && state.members.find(member => member.id === invoice.doctorId && member.role === "doctor");
  const amountValue = Number(amount);
  const amountIssue = !invoice ? "Sélectionnez une facture impayée." : !/^\d+$/.test(amount.trim()) || !Number.isSafeInteger(amountValue) || amountValue <= 0 ? "Saisissez un montant entier supérieur à zéro." : amountValue > owed ? `Le montant dépasse le solde restant de ${money(owed)}.` : "";

  const pick = (next: string) => {
    setId(next);
    const found = invoices.find((i) => i.id === next);
    if (found) setAmount(String(owedOf(found)));
    setError("");
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = Number(amount);
    if (!invoice) {
      setError("Sélectionnez une facture impayée.");
      return;
    }
    if (!/^\d+$/.test(amount.trim()) || !Number.isSafeInteger(value) || value <= 0) {
      setError("Saisissez un montant entier supérieur à zéro.");
      return;
    }
    if (value > owed) {
      setError(`Le montant dépasse le solde restant de ${money(owed)}.`);
      return;
    }
    onConfirm(invoice.id, value, method);
  };

  const options = invoices.map((row) => ({
    id: row.id,
    label: `${row.patient} · #${row.number.slice(-4)}`,
    meta: `${row.act} · ${row.date.slice(8)} ${new Date(`${row.date}T00:00:00`).toLocaleDateString("fr-FR", { month: "short" })}`,
    note: money(owedOf(row)),
    keywords: `${row.number} ${row.patient} ${row.act}`,
  }));

  return (
    <Modal
      draft
      open
      touchClose
      onClose={onClose}
      onSubmit={submit}
      labelledBy="payment-title"
      title="Enregistrer un paiement"
      subtitle="Paiement de démonstration partiel ou total, enregistré uniquement pendant cette session."
      footer={
        <div className="flex w-full flex-col gap-[8px] sm:flex-row sm:justify-end">
          <Button variant="secondary" size={null} type="button" onClick={onClose} className="clinical-touch min-h-[40px] rounded-full bg-secondary px-[14px] font-text text-label font-semibold text-navy hover:bg-secondary-hover">Annuler</Button>
          <Button size={null} type="submit" disabled={!!amountIssue} className="clinical-touch min-h-[40px] rounded-full bg-navy px-[14px] font-text text-label font-semibold text-[#f5fdff] hover:bg-[#344260] disabled:opacity-60">
            <Wallet aria-hidden="true" className="size-[14px]" strokeWidth={1.75} /> Enregistrer le paiement
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-[12px] px-[20px] py-[16px]">
        <Combobox
          id="payment-invoice"
          label="Facture"
          value={id}
          options={options}
          onChange={pick}
          fieldClassName={`${FIELD} clinical-touch text-[16px] sm:text-body`}
          placeholder="Rechercher un patient ou une facture"
          emptyLabel="Aucune facture impayée correspondante"
          hint="Seules les factures avec un solde dû sont affichées, de la plus ancienne à la plus récente."
        />

        {invoice && <p className="rounded-field bg-[#f7f9fb] px-[10px] py-[8px] text-meta leading-[1.45] text-[#344054]">Médecin bénéficiaire : <strong>{beneficiary ? memberDisplayName(beneficiary, state.signedInId) : "Médecin non attribué"}</strong></p>}

        <div>
          <label htmlFor="payment-amount" className={LABEL}>
            Montant reçu (DA)
          </label>
          <Input
            id="payment-amount"
            data-autofocus
            type="number"
            min="1"
            step="1"
            autoComplete="off"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setError("");
            }}
            aria-invalid={error || amountIssue ? true : undefined}
            aria-describedby="payment-error"
            className={`${FIELD} clinical-touch min-w-0 text-[16px] sm:text-body shadow-none focus-visible:ring-2 focus-visible:ring-navy`}
          />
          <p
            id="payment-error"
            role={error || amountIssue ? "alert" : undefined}
            className={`mt-[6px] font-text text-meta leading-[1.4] tracking-[-0.01em] ${
              error || amountIssue ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            {error || amountIssue ||
              (invoice
                ? `Reste à payer : ${money(owed)} · Facture ${invoice.number}`
                : "Sélectionnez d’abord une facture.")}
          </p>
        </div>

        <div>
          <span className={LABEL}>Mode de paiement</span>
          <div
            role="group"
            aria-label="Mode de paiement"
            className="mt-[6px] flex flex-wrap gap-[6px]"
          >
            {METHODS.map((option) => {
              const active = method === option.id;
              return (
                <Tooltip key={option.id} className="inline-flex"><button
                  type="button"
                  aria-pressed={active}
                  title={option.hint}
                  onClick={() => setMethod(option.id)}
                  className={`clinical-touch min-h-[40px] cursor-pointer rounded-full px-[11px] py-[6px] font-text text-meta font-semibold leading-none tracking-[-0.02em] ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${
                    active
                      ? "bg-navy text-[#f5fdff] ring-navy"
                      : "bg-white text-muted-foreground ring-[#e4e9f0] hover:bg-[#f7f9fb] hover:text-[#3a4049]"
                  }`}
                >
                  {option.label}
                </button></Tooltip>
              );
            })}
          </div>
          <p className="mt-2 text-meta leading-[1.4] text-ink-soft">{METHODS.find(option => option.id === method)?.hint}</p>
        </div>
      </div>
    </Modal>
  );
}
