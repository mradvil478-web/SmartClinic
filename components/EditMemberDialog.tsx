"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDashboard } from "@/lib/dashboard-context";
import type { Member } from "@/lib/mock-data";
import { Modal, Field } from "./Modal";
import { SearchSelect } from "./SearchSelect";
import { FIELD } from "./form";
import { PILL_BASE, PILL_TONE } from "@/components/ui/pill";

export function EditMemberDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const { state, dispatch } = useDashboard();
  const [draft, setDraft] = useState({ name: member.name, unit: member.unit, email: member.email, phone: member.phone, ordre: member.ordre ?? "", replacementForDoctorId: member.replacementForDoctorId ?? "" });
  const [error, setError] = useState("");
  function save(event: React.FormEvent) {
    event.preventDefault();
    if (member.role === "doctor" && !draft.ordre.trim()) { setError("Saisissez le numéro d’ordre du médecin."); document.getElementById("edit-ordre")?.focus(); return; }
    const digits = draft.phone.replace(/\D/g, "");
    if (draft.name.trim().length < 2 || draft.unit.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(draft.email.trim()) || digits.length < 7 || digits.length > 15) {
      setError("Vérifiez le nom, la spécialité ou le service, l’e-mail et le téléphone."); return;
    }
    if (state.members.some(m => m.id !== member.id && m.email.toLowerCase() === draft.email.trim().toLowerCase())) {
      setError("Cette adresse e-mail est déjà utilisée par un membre."); return;
    }
    dispatch({ type: "editMember", id: member.id, ...draft }); onClose();
  }
  return <Modal open touchClose draft onClose={onClose} onSubmit={save} labelledBy="edit-member-title" title="Modifier la fiche" subtitle="" footer={<div className="ml-auto flex w-full flex-col gap-2 sm:w-auto sm:flex-row"><Button variant="ghost" size={null} type="button" onClick={onClose} className="clinical-touch min-h-[40px] rounded-full px-4 py-2 text-label">Annuler</Button><Button size={null} type="submit" className={`${PILL_BASE} ${PILL_TONE.primary} min-h-[40px] px-4 py-2 text-label`}><Save aria-hidden="true" className="size-[12px]" />Enregistrer</Button></div>}>
    <div className="grid gap-3 px-5 py-4 sm:grid-cols-2">
      {([{ key: "name", label: "Nom complet" }, { key: "unit", label: member.role === "doctor" ? "Spécialité" : "Service" }, { key: "email", label: "E-mail professionnel" }, { key: "phone", label: "Téléphone" }] as const).map(({key,label}) => <Field key={key} id={`edit-${key}`} label={label} required><Input id={`edit-${key}`} required type={key === "phone" ? "tel" : "text"} inputMode={key === "email" ? "email" : undefined} className={`${FIELD} clinical-touch text-[16px] sm:text-body`} value={draft[key]} onChange={e => { setDraft({...draft,[key]:e.target.value}); setError(""); }} /></Field>)}
      {member.role === "doctor" && <Field id="edit-ordre" label="N° d’ordre" required><Input id="edit-ordre" required aria-invalid={Boolean(error && !draft.ordre.trim())} maxLength={60} className={`${FIELD} clinical-touch text-[16px] sm:text-body`} value={draft.ordre} onChange={e => { setDraft({...draft, ordre:e.target.value}); setError(""); }} /></Field>}
      {member.role === "doctor" && <Field id="edit-replacement-for" label="Médecin remplacé (facultatif)">
        <SearchSelect id="edit-replacement-for" value={draft.replacementForDoctorId} onChange={event => setDraft(current => ({...current, replacementForDoctorId:event.currentTarget.value}))} className={`${FIELD} clinical-touch text-[16px] sm:text-body`} aria-label="Médecin remplacé">
          <option value="">Aucun — médecin indépendant</option>
          {state.members.filter(item => item.role === "doctor" && item.id !== member.id && (!item.archived || item.id === member.replacementForDoctorId)).map(item => <option key={item.id} value={item.id}>{item.name} · {item.unit}{item.archived ? " · archivé" : item.principal ? " · médecin responsable" : ""}</option>)}
        </SearchSelect>
        <p className="mt-[4px] text-meta leading-[1.4] text-muted-foreground">Ce rattachement n’accorde pas de droits d’administration.</p>
      </Field>}
      {error && <p role="alert" className="text-label text-red-700 sm:col-span-2">{error}</p>}
    </div>
  </Modal>;
}
