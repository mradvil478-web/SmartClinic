"use client";

import { useState } from "react";
import { useDashboard, type Consult } from "@/lib/dashboard-context";
import { specialtyReasonOptions } from "@/lib/clinical-catalog";
import { Combobox } from "./Combobox";
import { Modal } from "./Modal";
import { useDiscardChanges } from "./DiscardChangesDialog";
import { PILL_BASE, PILL_PRIMARY, PILL_TONE } from "@/components/ui/pill";

export function EditConsultationReason({ consult, onClose }: { consult: Consult; onClose: () => void }) {
  const { state, dispatch } = useDashboard();
  const [reason, setReason] = useState(consult.reason);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const { requestClose, dialog } = useDiscardChanges(reason !== consult.reason || Boolean(query), onClose);
  const own = state.doctorLists[consult.doctorId]?.reasons ?? [];
  const options = specialtyReasonOptions(state.members.find(member => member.id === consult.doctorId)?.unit, own);
  if (!options.some((item) => item.id === consult.reason)) options.unshift({ id: consult.reason, label: consult.reason, meta: "Motif actuel" });
  return <><Modal open onClose={requestClose} onSubmit={(event) => {
    event.preventDefault();
    if (!reason) { setError(options.length > 1 ? "Sélectionnez un motif de la spécialité du médecin." : "Aucun autre motif de cette spécialité n’est disponible dans le catalogue."); document.getElementById("edit-consult-reason")?.focus(); return; }
    dispatch({ type: "consultReason", id: consult.id, reason }); onClose();
  }} labelledBy="edit-consult-reason-title" title="Modifier le motif" subtitle="Choisissez un motif du catalogue de démonstration correspondant à la spécialité du médecin." footer={<div className="ml-auto flex w-full flex-col gap-2 sm:w-auto sm:flex-row"><button type="button" onClick={requestClose} className={`${PILL_BASE} ${PILL_TONE.secondary} min-h-[40px] px-[12px] py-[8px] font-text text-label`}>Annuler</button><button type="submit" className={PILL_PRIMARY}>Enregistrer</button></div>}>
    <div className="px-[20px] py-[16px]"><Combobox id="edit-consult-reason" label="Motif de consultation" value={reason} options={options} onChange={(value) => { setReason(value); setQuery(""); setError(""); }} onInputEdit={(value) => { setQuery(value); setReason(""); setError(""); }} placeholder="Rechercher un motif…" emptyLabel="Aucun motif correspondant" preserveQueryOnDismiss invalid={Boolean(error)} hint={error ? <span className="text-destructive" role="alert">{error}</span> : options.length > 1 ? "Sélectionnez un motif de la spécialité du médecin." : "Aucun autre motif de cette spécialité n’est disponible dans le catalogue."}/></div>
  </Modal>{dialog}</>;
}
