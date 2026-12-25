"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useDashboard, type Consult } from "@/lib/dashboard-context";
import { money } from "@/lib/format";
import { owedOf, paidOf, type InvoiceActLine, type PaymentMethod } from "@/lib/mock-data";
import { SearchableSelect } from "./SearchableSelect";
import { FIELD, LABEL } from "./form";
import { localCalendarDay } from "@/lib/patient-age";
import { Combobox } from "./Combobox";
import { Modal } from "./Modal";
import { PaymentDialog } from "./PaymentDialog";

type DraftLine = Omit<InvoiceActLine, "quantity"> & { quantity: string };

/** Une facture de démonstration par consultation, avec copie des actes et tarifs sélectionnés. */
export function ConsultationBilling({ consult, active }: { consult: Consult; active: boolean }) {
  const { state, dispatch, can } = useDashboard();
  const [amount, setAmount] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [error, setError] = useState("");
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [existingPaymentOpen, setExistingPaymentOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [paymentError, setPaymentError] = useState("");
  const invoice = state.invoices.find((item) => item.consultId === consult.id);
  const acts = state.medicalActs.filter(item => item.doctorId === consult.doctorId);
  const available = acts.filter(act => !lines.some(line => line.actId === act.id));
  const mayCreate = can("billing.manage");
  const mayCollect = can("billing.collect");
  const validLines = lines.every(line => /^\d+$/.test(line.quantity) && Number.isSafeInteger(Number(line.quantity)) && Number(line.quantity) >= 1 && Number(line.quantity) <= 99);
  const stale = lines.some(line => !acts.some(act => act.id === line.actId && act.name === line.name && act.price === line.unitPrice));
  const total = lines.length ? lines.reduce((sum, line) => sum + line.unitPrice * Number(line.quantity), 0) : Number(amount);
  const validateInvoice = () => {
    if (lines.length && stale) return "Le catalogue a changé : retirez puis sélectionnez à nouveau les actes concernés.";
    if (lines.length && !validLines) return "Chaque quantité doit être un entier de 1 à 99.";
    if ((!lines.length && !/^\d+$/.test(amount.trim())) || !Number.isSafeInteger(total) || total <= 0 || total > 100000000) return "Saisissez un montant entier compris entre 1 et 100 000 000 DA.";
    return "";
  };
  const create = (payment?: { amount: number; method: PaymentMethod; paidOn: string }) => {
    const issue = validateInvoice();
    if (issue) { setError(issue); setPaymentOpen(false); return; }
    if (payment && !mayCollect) { setPaymentOpen(false); return; }
    dispatch({ type: "billConsult", consultId: consult.id, total, lines: lines.length ? lines.map(line => ({ ...line, quantity: Number(line.quantity) })) : undefined, payment });
    setError(""); setPaymentOpen(false);
  };
  const submit = (event: React.FormEvent) => { event.preventDefault(); create(); };
  const beginPayment = () => {
    if (!mayCollect) return;
    const issue = validateInvoice();
    if (issue) { setError(issue); return; }
    const due = total;
    if (due <= 0) { setError("Saisissez un montant à encaisser."); return; }
    setError(""); setPaymentAmount(String(due)); setPaymentMethod("cash"); setPaymentError(""); setPaymentOpen(true);
  };
  const confirmPayment = (event: React.FormEvent) => {
    event.preventDefault();
    const due = total;
    const value = Number(paymentAmount);
    if (!/^\d+$/.test(paymentAmount.trim()) || !Number.isSafeInteger(value) || value <= 0 || value > due) { setPaymentError(`Saisissez un montant entier supérieur à zéro et au maximum égal au solde dû de ${money(due)}.`); return; }
    create({amount: value, method: paymentMethod, paidOn: localCalendarDay()});
  };
  return <div hidden={!active} role="tabpanel" id="panel-billing" aria-labelledby="tab-billing" className="no-scrollbar mt-[12px] min-h-0 flex-1 overflow-y-auto">
    <div className="w-full max-w-[1000px] rounded-[10px] bg-[#f7f9fb] p-[16px] ring-1 ring-inset ring-[#eef2f7]">
      <h2 className="font-display text-[14px] font-semibold text-[#152238]">Facturation de la consultation</h2>
      <p className="mt-[5px] font-text text-[13px] leading-[1.5] text-[#5c6571]">Choisissez les actes du médecin ou saisissez un montant manuel. Vérifiez les tarifs avant de créer la facture.</p>
      {invoice ? <div className="mt-[14px] rounded-[9px] bg-white p-[13px] ring-1 ring-[#e4e9f0]">
        <div className="flex flex-wrap items-center gap-[8px]"><span className="font-text text-[13px] font-semibold text-[#232c44]">{invoice.number}</span><Badge variant="secondary" className="border-0 rounded-full bg-[#eef1f5] px-[8px] py-[4px] font-text text-[12px] font-semibold text-[#536175]">{owedOf(invoice) > 0 ? (paidOf(invoice) > 0 ? "Paiement partiel" : "À régler") : "Facture réglée"}</Badge></div>
        {invoice.lines?.length ? <ul aria-label="Actes facturés" className="mt-3 space-y-2">{invoice.lines.map(line => <li key={line.actId} className="rounded-[8px] bg-[#f7f9fb] p-2 text-[13px] leading-[1.5] text-[#232c44]"><strong>{line.name}</strong> · {line.quantity} × {money(line.unitPrice)} = {money(line.quantity * line.unitPrice)}</li>)}</ul> : <p className="mt-3 text-[13px] text-[#59626e]">Montant saisi manuellement · {invoice.act}</p>}
        <dl className="mt-[12px] grid grid-cols-2 gap-[8px] sm:grid-cols-3">{[["Montant facturé", money(invoice.total)], ["Déjà encaissé", money(paidOf(invoice))], ["Reste à payer", money(owedOf(invoice))]].map(([label,value]) => <div key={label} className="rounded-[8px] bg-[#f7f9fb] p-[9px]"><dt className="font-text text-[12px] text-[#5c6571]">{label}</dt><dd className="mt-[4px] font-text text-[13px] font-semibold tabular-nums text-[#232c44]">{value}</dd></div>)}</dl>
        <p className="mt-[10px] font-text text-[13px] leading-[1.5] text-[#5c6571]">Une seule facture par consultation. Le montant facturé est dû par le patient ; les paiements sont attribués au médecin de la consultation. Données de démonstration en session.</p>
        {!mayCollect && owedOf(invoice) > 0 && <p className="mt-2 text-[12px] leading-[1.45] text-[#59626e]">Aucun encaissement effectué ici. Le paiement pourra être enregistré ensuite par un membre autorisé.</p>}
        {mayCollect && owedOf(invoice) > 0 && <Button type="button" onClick={() => setExistingPaymentOpen(true)} className="clinical-touch mt-3 min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white">Encaisser le solde</Button>}
      </div> : mayCreate ? <form onSubmit={submit} className="mt-[14px] flex flex-col gap-[12px]">
        <div><label htmlFor="billing-act" className={LABEL}>Ajouter un acte médical</label><div className="mt-1"><SearchableSelect id="billing-act" label="Ajouter un acte médical" placeholder={acts.length ? "Rechercher un acte…" : "Aucun acte configuré"} options={available.map(act => ({id: act.id, label: act.name, meta: money(act.price)}))} onSelect={id => { const act = available.find(item => item.id === id); if (act) setLines(current => [...current, { actId: act.id, name: act.name, unitPrice: act.price, quantity: "1" }]); setError(""); }} disabled={!available.length} /></div><p className="mt-1 text-[12px] leading-[1.5] text-[#59626e]">{acts.length ? "Catalogue personnel du médecin de la consultation. Les exemples préremplis sont fictifs et non officiels : vérifiez les tarifs avant facturation." : "Le médecin peut configurer ses actes et tarifs dans Mon profil → Actes et tarifs. La saisie manuelle reste disponible."}</p></div>
        {lines.length > 0 && <ul aria-label="Actes à facturer" className="space-y-2">{lines.map(line => <li key={line.actId} className="flex flex-wrap items-end gap-2 rounded-[8px] bg-white p-3 ring-1 ring-[#e4e9f0]"><div className="min-w-0 flex-1"><p className="break-words text-[13px] font-semibold text-[#152238]">{line.name}</p><p className="mt-1 text-[12px] text-[#59626e]">{money(line.unitPrice)} par acte</p></div><label className="text-[12px] font-semibold text-[#344054]">Quantité<input type="number" min="1" step="1" aria-label={`Quantité : ${line.name}`} inputMode="numeric" value={line.quantity} onChange={event => { setLines(held => held.map(item => item.actId === line.actId ? { ...item, quantity: event.target.value } : item)); setError(""); }} className="clinical-touch mt-1 min-h-[40px] min-w-0 w-[80px] border-[#75808f] text-[16px] sm:text-[14px]" /></label><Button type="button" variant="outline" size={null} aria-label={`Retirer ${line.name} de la facture`} onClick={() => { setLines(held => held.filter(item => item.actId !== line.actId)); setError(""); }} className="clinical-touch min-h-[40px] rounded-full px-3">Retirer</Button></li>)}</ul>}
        {stale && <p className="text-[13px] text-[#9b1c1c]" role="alert">Le catalogue a changé : retirez puis sélectionnez à nouveau les actes concernés.</p>}
        <div className="max-w-[420px]"><label htmlFor="billing-total" className={LABEL}>Montant à payer par le patient (DA){lines.length ? " · calculé" : " · manuel"}</label><input id="billing-total" type="number" min="0" step="1" inputMode="numeric" autoComplete="off" readOnly={lines.length > 0} className={`${FIELD} shadow-none focus-visible:ring-2 focus-visible:ring-[#232c44]`} value={lines.length ? (validLines ? String(total) : "") : amount} onChange={(event) => {setAmount(event.target.value);setError("");}} placeholder={lines.length ? "Vérifiez les quantités" : "Saisir le montant"} aria-describedby={error ? "billing-error" : undefined}/></div>
        {lines.length > 0 && <p className="text-[12px] leading-[1.5] text-[#59626e]">Le total est calculé à partir des actes sélectionnés. Pour un montant manuel, retirez tous les actes.</p>}
        {error && <p role="alert" id="billing-error" className="font-text text-[13px] text-[#b42318]">{error}</p>}
        <div className="flex flex-wrap gap-2"><Button type="submit" className="clinical-touch min-h-[40px] rounded-full bg-navy px-[14px] py-[8px] font-text text-[13px] font-semibold text-white hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Créer la facture</Button>{mayCollect && <Button type="button" onClick={beginPayment} className="clinical-touch min-h-[40px] rounded-full bg-white px-[14px] font-text text-[13px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#aebccc] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Créer et encaisser</Button>}</div>{!mayCollect && <p className="text-[12px] leading-[1.45] text-[#59626e]">Vous pouvez créer la facture sans encaisser. Le paiement pourra être enregistré ensuite par un membre autorisé à l’accueil.</p>}
      </form> : <p className="mt-[14px] rounded-[8px] bg-white p-[12px] font-text text-[13px] text-[#5c6571]">Vous pouvez consulter la facturation, mais vous n’êtes pas autorisé à créer une facture.</p>}
    </div>
    {active && paymentOpen && <Modal open onClose={() => setPaymentOpen(false)} onSubmit={confirmPayment} labelledBy="consult-payment-title" title="Créer la facture et encaisser" subtitle="Enregistrement de démonstration en session, sans transaction bancaire." footer={<div className="flex w-full flex-wrap justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setPaymentOpen(false)} className="clinical-touch min-h-[40px] rounded-full px-4">Annuler</Button><Button type="submit" className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-white">Confirmer la création et l’encaissement</Button></div>}>
      <div className="space-y-4 px-5 py-4"><p className="text-[13px] text-[#344054]">Montant à régler par le patient : <strong>{money(total)}</strong></p>
      <div><label htmlFor="consult-payment-amount" className={LABEL}>Montant reçu (DA)</label><input id="consult-payment-amount" data-autofocus type="number" min="0" step="1" inputMode="numeric" value={paymentAmount} onChange={e => {setPaymentAmount(e.target.value); setPaymentError("");}} className={`${FIELD} clinical-touch mt-1 shadow-none`} aria-invalid={!!paymentError} aria-describedby={paymentError ? "consult-payment-error" : undefined} />{paymentError && <p role="alert" id="consult-payment-error" className="mt-1 text-[13px] text-[#9b1c1c]">{paymentError}</p>}</div>
      <Combobox id="consult-payment-method" label="Mode de paiement" value={paymentMethod} onChange={value => setPaymentMethod(value as PaymentMethod)} options={[{id:"cash",label:"Espèces"},{id:"card",label:"Carte"},{id:"transfer",label:"Virement"}]} clearable={false} />
      <p className="text-[12px] leading-[1.5] text-[#59626e]">Un montant inférieur au solde dû crée un paiement partiel.</p></div>
    </Modal>}
    {active && existingPaymentOpen && invoice && owedOf(invoice) > 0 && <PaymentDialog invoices={[invoice]} selectedId={invoice.id} onClose={() => setExistingPaymentOpen(false)} onConfirm={(id, amount, method) => { dispatch({type:"payInvoice", id, amount, method, paidOn:localCalendarDay()}); setExistingPaymentOpen(false); }} />}
  </div>;
}
