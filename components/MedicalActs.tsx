"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CircleAlert, ListPlus, Pencil, Plus, SearchX, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDashboard } from "@/lib/dashboard-context";
import type { MedicalAct } from "@/lib/mock-data";
import { money } from "@/lib/format";
import { matchesSearchFields } from "@/lib/search-normalization";
import { FormReadiness } from "./FormReadiness";
import { Modal } from "./Modal";
import { useDiscardChanges } from "./DiscardChangesDialog";
import { SearchField } from "./SearchField";

const FIELD = "clinical-touch mt-1.5 h-12 min-h-[48px] w-full rounded-[10px] border-[#75808f] bg-white px-3 text-[16px] font-medium text-[#152238] shadow-none placeholder:font-normal placeholder:text-[#667085] focus-visible:border-[#232c44] focus-visible:ring-2 focus-visible:ring-[#232c44] sm:text-[15px]";
const ACTION = "clinical-touch min-h-[44px] rounded-full px-4 text-[13px] font-semibold";
const ID = (name: string) => `act-${name}`;
const nameKey = (value: string) => value.trim().toLocaleLowerCase("fr");
const validPrice = (value: string) => /^\d+$/.test(value.trim()) && Number.isSafeInteger(Number(value)) && Number(value) <= 100000000;

export function MedicalActs({ doctorId, registerTabGuard }: { doctorId: string; registerTabGuard: (guard: ((proceed: () => void) => boolean) | null) => void }) {
  const { state, dispatch, setProfileLeaveGuard } = useDashboard();
  const doctor = state.members.find(member => member.id === doctorId);
  const editable = !!doctor && doctor.role === "doctor" && !doctor.archived && state.signedInId === doctor.id;
  const acts = state.medicalActs.filter(act => act.doctorId === doctorId);
  const [draft, setDraft] = useState<{ id: string; name: string; price: string; originalName: string; originalPrice: string; editing: boolean } | null>(null);
  const [error, setError] = useState("");
  const [remove, setRemove] = useState<MedicalAct | null>(null);
  const [query, setQuery] = useState("");
  const dirty = !!draft && (draft.name !== draft.originalName || draft.price !== draft.originalPrice);
  const pendingLeave = useRef<(() => void) | null>(null);
  const { requestClose, dialog } = useDiscardChanges(dirty, () => { setDraft(null); setError(""); const proceed = pendingLeave.current; pendingLeave.current = null; proceed?.(); });
  useEffect(() => {
    const guard = (proceed: () => void) => {
      if (!dirty) return true;
      pendingLeave.current = proceed;
      document.getElementById("act-name")?.focus({ preventScroll: true });
      requestClose();
      return false;
    };
    registerTabGuard(guard);
    setProfileLeaveGuard(guard);
    return () => { registerTabGuard(null); setProfileLeaveGuard(null); };
  });
  const start = (act?: MedicalAct) => { const name = act?.name ?? "", price = act ? String(act.price) : ""; setDraft({ id: act?.id ?? crypto.randomUUID(), name, price, originalName: name, originalPrice: price, editing: !!act }); setError(""); };
  const duplicate = !!draft && !!draft.name.trim() && acts.some(act => act.id !== draft.id && nameKey(act.name) === nameKey(draft.name));
  const nameInvalid = !!draft && (!!draft.name.trim() && draft.name.trim().length > 100 || duplicate);
  const priceInvalid = !!draft && !!draft.price.trim() && !validPrice(draft.price);
  const readiness = draft ? [!draft.name.trim() && "Saisissez le nom de l’acte.", draft.name.trim().length > 100 && "Le nom ne peut pas dépasser 100 caractères.", !validPrice(draft.price) && "Saisissez un tarif entier de 0 à 100 000 000 DA.", duplicate && "Un acte porte déjà ce nom."] : [];
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft || !editable) return;
    const name = draft.name.trim(), raw = draft.price.trim(), price = Number(raw);
    if (!name || name.length > 100) { setError("Saisissez un nom d’acte de 1 à 100 caractères."); document.getElementById("act-name")?.focus(); return; }
    if (!validPrice(raw)) { setError("Saisissez un tarif entier de 0 à 100 000 000 DA."); document.getElementById("act-price")?.focus(); return; }
    if (duplicate) { setError("Un acte portant ce nom existe déjà dans votre catalogue."); document.getElementById("act-name")?.focus(); return; }
    dispatch({ type: "medicalActSave", act: { id: draft.id, doctorId, name, price } }); setDraft(null); setError("");
  };
  const shown = acts.filter(act => matchesSearchFields(query, [act.name, String(act.price), money(act.price)]));

  return <section className="min-w-0 rounded-[12px] border border-[#e2e8f0] bg-[#f7f9fb] p-3 sm:p-5" aria-label="Actes médicaux et tarifs">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#e8eef8] text-[#29435f]"><ListPlus aria-hidden="true" className="size-5" strokeWidth={1.8} /></span><div className="min-w-0"><h3 className="text-[16px] font-semibold leading-tight text-[#152238]">Actes médicaux et tarifs</h3><p className="mt-1 text-[13px] text-[#59626e]">Catalogue personnel · {acts.length} acte{acts.length === 1 ? "" : "s"}</p></div></div>
      {editable && !draft && <Button type="button" variant={null} size={null} onClick={() => start()} className={`${ACTION} w-full bg-navy text-white hover:bg-[#34425f] sm:w-auto`}><Plus aria-hidden="true" className="size-4" />Ajouter un acte</Button>}
    </div>
    <p className="mt-3 flex items-start gap-2 rounded-[10px] border border-[#dce4ef] bg-white px-3 py-2.5 text-[13px] leading-[1.5] text-[#46566a]"><CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#526b8d]" /><span>Votre catalogue sert à préparer les factures de vos consultations. Les actes et tarifs préremplis sont des exemples fictifs, non officiels : vérifiez-les et adaptez-les avant facturation. Les factures déjà créées ne sont pas modifiées. Données conservées uniquement pendant la session.</span></p>
    {!editable && <p className="mt-3 text-[13px] text-[#59626e]">Seul ce médecin connecté peut modifier son catalogue.</p>}

    {draft && editable && <form onSubmit={submit} aria-labelledby="act-form-title" className="mt-4 min-w-0 rounded-[12px] border border-[#d7e1ee] bg-white p-3 shadow-[0_3px_12px_rgba(35,44,68,0.05)] sm:p-5">
      <div className="mb-4 flex items-start gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#eef2f8] text-[#344b70]">{draft.editing ? <Pencil aria-hidden="true" className="size-4" /> : <Plus aria-hidden="true" className="size-4" />}</span><div><h4 id="act-form-title" className="text-[15px] font-semibold text-[#152238]">{draft.editing ? "Modifier l’acte" : "Ajouter un acte"}</h4><p className="mt-0.5 text-[13px] leading-[1.4] text-[#59626e]">Les champs marqués d’un astérisque sont obligatoires.</p></div></div>
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0"><label htmlFor="act-name" className="block text-[13px] font-semibold text-[#344054]">Nom de l’acte <span aria-hidden="true" className="text-[#9b1c1c]">*</span></label><Input id="act-name" autoFocus required maxLength={100} placeholder="Ex. Consultation de cardiologie" value={draft.name} onChange={event => { setDraft({ ...draft, name: event.target.value }); setError(""); }} aria-invalid={nameInvalid || undefined} aria-describedby={nameInvalid ? ID("name-error") : ID("name-hint")} className={FIELD} />{nameInvalid ? <p id={ID("name-error")} className="mt-1 text-[12px] leading-[1.4] text-[#9b1c1c]">{duplicate ? "Un acte portant ce nom existe déjà dans votre catalogue." : "100 caractères maximum."}</p> : <p id={ID("name-hint")} className="mt-1 text-[12px] leading-[1.4] text-[#59626e]">Libellé qui apparaîtra sur vos nouvelles factures.</p>}</div>
        <div className="min-w-0"><label htmlFor="act-price" className="block text-[13px] font-semibold text-[#344054]">Tarif (DA) <span aria-hidden="true" className="text-[#9b1c1c]">*</span></label><div className="relative"><Input id="act-price" type="number" min="0" max="100000000" step="1" inputMode="numeric" required value={draft.price} onChange={event => { setDraft({ ...draft, price: event.target.value }); setError(""); }} aria-invalid={priceInvalid || undefined} aria-describedby={priceInvalid ? ID("price-error") : ID("price-hint")} className={`${FIELD} pr-12 tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`} placeholder="Ex. 4000" /><span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center pt-1.5 text-[13px] font-semibold text-[#59626e]">DA</span></div>{priceInvalid ? <p id={ID("price-error")} className="mt-1 text-[12px] leading-[1.4] text-[#9b1c1c]">Saisissez un entier de 0 à 100 000 000 DA.</p> : <p id={ID("price-hint")} className="mt-1 text-[12px] leading-[1.4] text-[#59626e]">Montant entier en dinars algériens, 0 autorisé.</p>}</div>
      </div>
      {draft.editing && !dirty && <p className="mt-3 flex items-center gap-2 text-[12px] leading-[1.4] text-[#59626e]"><Check aria-hidden="true" className="size-4 shrink-0 text-[#315610]" />Aucune modification à enregistrer.</p>}
      {readiness.some(Boolean) && <div className="mt-3"><FormReadiness messages={readiness} /></div>}
      {error && <p id="act-error" role="alert" className="mt-3 text-[13px] font-semibold text-[#9b1c1c]">{error}</p>}
      <div className="mt-4 flex flex-col gap-2 border-t border-[#edf0f4] pt-4 sm:flex-row sm:items-center sm:justify-end"><Button type="button" variant={null} size={null} onClick={() => { pendingLeave.current = null; requestClose(); }} className={`${ACTION} w-full bg-[#f1f4f8] text-[#34415a] hover:bg-[#e6ebf2] sm:w-auto`}>Annuler</Button><Button type="submit" variant={null} size={null} disabled={!dirty || readiness.some(Boolean)} className={`${ACTION} w-full bg-navy text-white hover:bg-[#34425f] disabled:bg-[#e6eaf0] disabled:text-[#59626e] disabled:opacity-100 sm:w-auto`}><Check aria-hidden="true" className="size-4" />Enregistrer l’acte</Button></div>
    </form>}

    <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><h4 className="text-[13px] font-semibold text-[#344054]">Actes configurés</h4>{acts.length > 3 && <SearchField label="Rechercher un acte" value={query} onChange={setQuery} placeholder="Nom ou tarif…" width="w-full sm:w-[230px]" touchFriendly stopEscapePropagation />}</div>
    {shown.length ? <ul aria-label="Actes configurés" className="mt-2 flex flex-col gap-2">{shown.map(act => <li key={act.id} className={`flex min-w-0 flex-wrap items-center gap-2 rounded-[10px] border bg-white p-3 ${draft?.id === act.id ? "border-[#8da6c8] ring-1 ring-[#8da6c8]" : "border-[#e4e9f0]"}`}><div className="min-w-0 flex-1 basis-[150px]"><p className="break-words text-[14px] font-semibold text-[#152238]">{act.name}</p><p className="mt-1 text-[13px] font-semibold tabular-nums text-[#34415a]">{money(act.price)}</p></div>{editable && <div className="flex flex-wrap gap-2"><Button type="button" variant={null} size={null} disabled={!!draft} onClick={() => start(act)} aria-label={`Modifier l’acte ${act.name}`} className={`${ACTION} border border-[#d6dfeb] bg-white text-[#34415a] hover:bg-[#eef2f7] disabled:opacity-50`}><Pencil aria-hidden="true" className="size-4" />Modifier</Button><Button type="button" variant={null} size={null} disabled={!!draft} onClick={() => setRemove(act)} aria-label={`Retirer l’acte ${act.name}`} className={`${ACTION} border border-[#e6d9d9] bg-white text-[#9b1c1c] hover:bg-[#fff1f0] disabled:opacity-50`}><Trash2 aria-hidden="true" className="size-4" />Retirer</Button></div>}</li>)}</ul> : <div className="mt-2 flex items-center gap-2 rounded-[10px] border border-dashed border-[#d8e1ed] bg-white px-3 py-4 text-[13px] text-[#59626e]">{query ? <SearchX aria-hidden="true" className="size-5 shrink-0" /> : <ListPlus aria-hidden="true" className="size-5 shrink-0" />}<span>{query ? "Aucun acte ne correspond à votre recherche." : "Aucun acte configuré pour ce médecin."}</span>{query && <button type="button" onClick={() => setQuery("")} className="clinical-touch ml-auto min-h-[40px] rounded-full px-3 font-semibold text-[#29435f] hover:bg-[#eef2f7]">Effacer la recherche</button>}</div>}

    {remove && <Modal open compact onClose={() => setRemove(null)} labelledBy="remove-medical-act-title" title="Retirer cet acte du catalogue ?" subtitle={remove.name} footer={<div className="ml-auto flex w-full flex-col gap-2 sm:w-auto sm:flex-row"><Button type="button" variant={null} size={null} onClick={() => setRemove(null)} className={`${ACTION} bg-[#f1f4f8] text-[#34415a]`}>Annuler</Button><Button type="button" variant={null} size={null} onClick={() => { dispatch({ type: "medicalActRemove", id: remove.id, doctorId }); setRemove(null); }} className={`${ACTION} bg-[#9b1c1c] text-white hover:bg-[#7f1d1d]`}>Retirer l’acte</Button></div>}><p className="px-5 py-4 text-[13px] leading-[1.5] text-[#59626e]">L’acte ne sera plus proposé pour de nouvelles factures. Les factures déjà créées restent inchangées.</p></Modal>}{dialog}
  </section>;
}
