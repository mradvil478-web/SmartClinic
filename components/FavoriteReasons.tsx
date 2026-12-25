"use client";

import { useState } from "react";
import { specialtyOf, specialtyReasonOptions } from "@/lib/clinical-catalog";
import { useDashboard } from "@/lib/dashboard-context";
import type { Member } from "@/lib/mock-data";
import { Combobox } from "./Combobox";

/** Motifs favoris de la spécialité du médecin, conservés uniquement pendant la session. */
export function FavoriteReasons({ doctor }: { doctor: Member }) {
  const { state, dispatch } = useDashboard();
  const [selection, setSelection] = useState("");
  const [message, setMessage] = useState("");
  const editable = doctor.role === "doctor" && !doctor.archived && state.signedInId === doctor.id;
  const favorites = state.doctorLists[doctor.id]?.reasons ?? [];
  const catalog = specialtyReasonOptions(doctor.unit, []);
  const eligible = new Set(catalog.map(item => item.id));
  const available = catalog.filter(item => !favorites.includes(item.id));
  const canAdd = editable && available.some(item => item.id === selection);

  if (doctor.role !== "doctor") return <section className="rounded-[10px] bg-[#f7f9fb] p-4 text-[13px] text-[#59626e]">Les motifs favoris sont réservés aux profils de médecins.</section>;
  return <section aria-label="Mes motifs favoris" className="rounded-[10px] bg-[#f7f9fb] p-4">
    <div className="flex flex-wrap items-baseline gap-2"><h3 className="text-[15px] font-semibold text-[#0b1020]">Mes motifs favoris</h3><span className="rounded-full bg-white px-2 py-1 text-[12px] font-semibold text-[#59626e]">{favorites.length}</span></div>
    <p className="mt-2 text-[13px] leading-[1.5] text-[#59626e]">Les favoris de votre spécialité apparaissent en premier lors du choix d’un motif. Ces préférences sont conservées uniquement pendant cette session de démonstration.</p>
    <p className="mt-1 text-[12px] leading-[1.5] text-[#59626e]">Spécialité : {doctor.unit || "non renseignée"}. Le catalogue est indicatif et non validé cliniquement.</p>
    {!editable && <p className="mt-2 text-[13px] text-[#805827]">Seul le médecin concerné peut modifier ses favoris dans cette démonstration.</p>}
    {!specialtyOf(doctor.unit) && <p className="mt-2 text-[13px] text-[#805827]">Spécialité non reconnue : aucun motif ne peut être ajouté depuis le catalogue.</p>}
    {editable && <div className="mt-4 flex flex-wrap items-end gap-2"><div className="min-w-[200px] flex-1"><Combobox id="favorite-reason-picker" label="Ajouter un motif favori" value={selection} options={available} onChange={value => { setSelection(value); setMessage(""); }} placeholder="Rechercher un motif de votre spécialité" emptyLabel="Aucun motif disponible" hint={catalog.length ? "Seuls les motifs associés à votre spécialité sont proposés." : "Aucun motif disponible pour cette spécialité dans le catalogue."} /></div><button type="button" disabled={!canAdd} onClick={() => { if (!canAdd) return; dispatch({type:"listAdd",doctorId:doctor.id,kind:"reasons",value:selection}); setMessage(`« ${selection} » ajouté aux favoris.`); setSelection(""); }} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Ajouter</button></div>}
    <p aria-live="polite" className="mt-2 text-[12px] text-[#315610]">{message}</p>
    {favorites.length ? <ul className="mt-3 grid grid-cols-1 gap-2 lg:grid-cols-2">{favorites.map(reason => <li key={reason} className="flex min-w-0 flex-wrap items-center gap-2 rounded-lg bg-white p-3 ring-1 ring-inset ring-[#e4e9f0]"><div className="min-w-0 flex-1 basis-[150px]"><p className="break-words text-[13px] font-semibold text-[#0b1020]">{reason}</p>{!eligible.has(reason) && <p className="mt-1 text-[12px] leading-[1.4] text-[#805827]">Conservé dans vos favoris, mais non proposé : association à la spécialité non disponible dans le catalogue.</p>}</div>{editable && <button type="button" aria-label={`Retirer ${reason} des favoris`} onClick={() => { dispatch({type:"listRemove",doctorId:doctor.id,kind:"reasons",value:reason}); setMessage(`« ${reason} » retiré des favoris.`); }} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-3 text-[12px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Retirer</button>}</li>)}</ul> : <p className="mt-3 rounded-lg border border-dashed border-[#d5dde7] p-4 text-[13px] text-[#59626e]">Aucun motif favori pour le moment.</p>}
  </section>;
}
