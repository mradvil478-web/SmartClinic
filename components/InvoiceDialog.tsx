"use client";

import { PatientReferenceAvatar } from "./PatientReferenceAvatar";
import { StatusBadge } from "./StatusBadge";
import { INVOICE_STATUS } from "@/lib/ui-status";
import { Button } from "@/components/ui/button";
import { Wallet, UserRound } from "lucide-react";
import { motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";

/* One invoice, opened from the ledger: the full amount due from the patient and what remains
   unpaid. A payment can be recorded from here. */
import {
  invoiceStatusOf,
  invoicePayments,
  owedOf,
  paidOf,
  type Invoice,
  type Member,
} from "@/lib/mock-data";
import { Modal } from "./Modal";
import { money, shortDay } from "@/lib/format";
import { memberDisplayName } from "@/lib/member-display";

const PILL = INVOICE_STATUS;

const METHOD: Record<string, string> = {
  card: "Carte bancaire",
  cash: "Espèces",
  transfer: "Virement",
};

export function InvoiceDialog({
  invoice,
  doctor,
  members,
  signedInId,
  onClose,
  onPay,
  onOpenRecord,
}: {
  invoice: Invoice;
  doctor: string;
  members: Member[];
  signedInId: string | null;
  onClose: () => void;
  onPay?: () => void;
  onOpenRecord?: () => void;
}) {
  const reduceMotion = useSafeReducedMotion();
  const status = invoiceStatusOf(invoice);
  const pill = PILL[status];
  const owed = owedOf(invoice);
  const share = invoice.total;
  const received = paidOf(invoice);
  const payments = invoicePayments(invoice);
  const allocationName = (doctorId: string) => {
    const member = members.find(item => item.id === doctorId && item.role === "doctor");
    return member ? memberDisplayName(member, signedInId) : "Médecin non attribué";
  };

  const holder = invoice.replacementForDoctorId ? members.find(member => member.id === invoice.replacementForDoctorId && member.role === "doctor") : undefined;
  const facts: [string, string][] = [
    ["Acte", invoice.act],
    ["Médecin", doctor],
    ...(holder ? [["Médecin remplacé", memberDisplayName(holder, signedInId)] as [string, string]] : []),
    ["Date", `${shortDay(invoice.date)} · ${invoice.time}`],
    ["Montant à payer", money(share)],
  ];

  return (
    <Modal
      open
      touchClose
      onClose={onClose}
      labelledBy="invoice-title"
      title="Facture"
      subtitle={`${invoice.number} · ${shortDay(invoice.date)}`}
      footer={
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {onOpenRecord && (
            <Button size={null} variant="secondary" type="button" onClick={onOpenRecord}
              className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 font-text text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">
              <UserRound aria-hidden="true" className="size-[14px]" strokeWidth={1.75} /> Dossier patient
            </Button>
          )}
          <div className="flex w-full flex-col gap-2 sm:ml-auto sm:w-auto sm:flex-row sm:items-center">
            {owed <= 0 && <span className="font-text text-[12px] font-semibold text-[#315610]">Réglée {invoice.paidOn ? shortDay(invoice.paidOn) : ""}</span>}
            <Button size={null} variant="secondary" type="button" onClick={onClose}
              className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 font-text text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Fermer</Button>
            {owed > 0 && onPay && <Button size={null} type="button" data-autofocus onClick={onPay}
              className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 font-text text-[13px] font-semibold text-white hover:bg-[#344260] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020]">
              <Wallet aria-hidden="true" className="size-[14px]" strokeWidth={1.75} /> Enregistrer un paiement
            </Button>}
          </div>
        </div>
      }
    >
      <div className="px-[20px] py-[16px]">
        <div className="flex items-center gap-[10px]">
          <PatientReferenceAvatar
            patientId={invoice.patientId}
            name={invoice.patient}
            size={34}
          />
          <div className="min-w-0">
            <p className="break-words font-display text-[14px] font-medium leading-[1.4] tracking-[-0.004em] text-[#050616]">
              {invoice.patient}
            </p>
            <p className="mt-[5px] break-words font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#59626e]">
              {invoice.number} · {invoice.time}
            </p>
          </div>
          <StatusBadge tone={pill.tone} className="ml-auto shrink-0">{pill.label}</StatusBadge>
        </div>

        <motion.dl initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.12 }} className="mt-[12px] grid grid-cols-1 gap-[7px] min-[380px]:grid-cols-2">
          {facts.map(([label, value]) => (
            <div
              key={label}
              className="rounded-[8px] bg-[#f7f9fb] px-[10px] py-[8px]"
            >
              <dt className="font-text text-[12px] font-semibold uppercase leading-none tracking-[0.05em] text-[#5c6571]">
                {label}
              </dt>
              <dd className="mt-[5px] break-words font-text text-[13px] font-semibold leading-[1.4] tracking-[-0.01em] text-[#232c44]">
                {value}
              </dd>
            </div>
          ))}
        </motion.dl>
        {holder && <p className="mt-2 text-[12px] leading-[1.45] text-[#5c6571]">Rattachement informatif : les paiements restent attribués au médecin indiqué sur la facture.</p>}

        {invoice.lines?.length ? <section className="mt-3 rounded-[8px] bg-[#f7f9fb] p-3" aria-label="Détail des actes facturés"><h3 className="text-[13px] font-semibold text-[#152238]">Détail des actes</h3><ul className="mt-2 space-y-2">{invoice.lines.map(line => <li key={line.actId} className="break-words text-[13px] leading-[1.5] text-[#232c44]"><strong>{line.name}</strong> · {line.quantity} × {money(line.unitPrice)} = {money(line.quantity * line.unitPrice)}</li>)}</ul></section> : null}
        {payments.length > 0 && <section className="mt-3 rounded-[8px] bg-[#f7f9fb] p-3" aria-label="Historique des paiements et répartition comptable"><h3 className="text-[13px] font-semibold text-[#152238]">Paiements et attribution au médecin</h3><ul className="mt-2 space-y-2">{payments.map(payment => <li key={payment.id} className="rounded-[7px] bg-white p-[9px] text-[12px] text-[#344054]"><div className="flex flex-wrap justify-between gap-2"><span>{shortDay(payment.paidOn)} · {payment.method ? METHOD[payment.method] ?? payment.method : "Mode non renseigné"}</span><strong className="tabular-nums">{money(payment.amount)}</strong></div><p className="mt-1 text-[#5c6571]">Attribution individuelle</p><ul className="mt-1 space-y-1">{payment.allocations.map(allocation => <li key={`${payment.id}-${allocation.doctorId}`} className="flex justify-between gap-2"><span>{allocationName(allocation.doctorId)}</span><span className="font-semibold tabular-nums">{money(allocation.amount)}</span></li>)}</ul></li>)}</ul></section>}
        <div className="mt-[12px] rounded-[8px] bg-[#f7f9fb] px-[12px] py-[10px]">
          <div className="flex items-baseline justify-between gap-[8px] font-text text-[13px] leading-none tracking-[-0.01em] text-[#3f4652]">
            <span>
              Reçu au total
            </span>
            <span className="font-semibold tabular-nums text-[#050515]">
              {money(received)}
            </span>
          </div>
          {(invoice.method || invoice.paidOn) && <p className="mt-[6px] font-text text-[12px] leading-[1.4] text-[#5c6571]">Dernier paiement{invoice.method ? ` · ${METHOD[invoice.method]}` : ""}{invoice.paidOn ? ` · ${shortDay(invoice.paidOn)}` : ""}</p>}
          <div className="mt-[7px] flex h-[5px] w-full overflow-hidden rounded-full bg-[#e7ebf1]">
            <span
              className="h-full rounded-full bg-lime"
              style={{
                width: `${share === 0 ? 0 : Math.round((received / share) * 100)}%`,
              }}
            />
          </div>
          <div className="mt-[7px] flex items-baseline justify-between gap-[8px] font-text text-[13px] leading-none tracking-[-0.01em]">
            <span className="text-[#59626e]">Reste à payer</span>
            <span
              className={`font-semibold tabular-nums ${owed > 0 ? "text-[#9b1c1c]" : "text-[#315610]"}`}
            >
              {money(owed)}
            </span>
          </div>
        </div>

        <p className="mt-[10px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c6571]">
          Le montant de la facture est entièrement dû par le patient. Aucune demande ni aucun paiement réel ne sont envoyés.
        </p>
      </div>
    </Modal>
  );
}
