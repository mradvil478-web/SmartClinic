"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Modal } from "./Modal";
import { prescriptionMedicineDisplayName } from "@/lib/medicine-display";
import { isActiveFileMedicine } from "@/lib/active-medicine-policy";
import { personalMedicineName } from "@/lib/personal-medicine";
import { useDashboard, type Consult } from "@/lib/dashboard-context";
import { memberDisplayName } from "@/lib/member-display";
import { PAST_CONSULTS, PAST_PRESCRIPTIONS } from "@/lib/mock-data";
import { prescriptionSupply, PrescriptionHistoryLines } from "./PrescriptionHistoryLines";

function demoDay(date: string) {
  const [day, month, year] = date.split(" ");
  const months: Record<string, string> = { "janv.": "01", "févr.": "02", mars: "03", "avr.": "04", mai: "05", juin: "06", "juil.": "07", "août": "08", "sept.": "09", "oct.": "10", "nov.": "11", "déc.": "12" };
  return months[month] && day && year ? `${year}-${months[month]}-${day.padStart(2, "0")}` : "";
}
function displayDay(day: string) {
  const [year, month, date] = day.split("-");
  return year && month && date ? `${date}/${month}/${year}` : day;
}

/** Ordonnances antérieures propres au patient, présentées en lecture seule. */
export function ConsultationPrescriptionHistory({ current, canEdit }: { current: Consult; canEdit: boolean }) {
  const { state, can, dispatch } = useDashboard();
  const [renewId, setRenewId] = useState<string | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const doctorName = (id: string) => {
    const member = state.members.find(item => item.id === id);
    return member ? memberDisplayName(member, state.signedInId) : "Médecin non attribué";
  };
  const cutoff = `${current.date} ${current.time}`;
  const demo = (PAST_PRESCRIPTIONS[current.patientId] ?? []).flatMap(prescription => {
    const consult = (PAST_CONSULTS[current.patientId] ?? []).find(item => item.id === prescription.consultId);
    const date = consult && demoDay(consult.date);
    if (!consult || !date || `${date} ${consult.time}` > cutoff) return [];
    return [{ id: `demo-${consult.id}`, sort: `${date} ${consult.time}`, date: consult.date, time: consult.time, author: state.members.some(member => member.id === consult.doctorId) ? doctorName(consult.doctorId) : consult.authorSnapshot || "Médecin non attribué", source: "Ordonnance fictive · consultation associée", lines: prescription.lines }];
  });
  const index = state.consults.findIndex(item => item.id === current.id);
  const session = state.consults.slice(0, Math.max(0, index)).filter(item => item.patientId === current.patientId && item.finishedAt && item.meds.length > 0).map(item => ({ id: `session-${item.id}`, sort: `${item.date} ${item.time}`, date: displayDay(item.date), time: item.time, author: doctorName(item.doctorId), source: "Ordonnance de consultation terminée", lines: item.meds }));
  const documents = can("results.view") ? state.results.filter(result => result.patientId === current.patientId && result.kind === "prescription" && (result.access !== "confidential" || can("results.sign")) && result.medications?.length && `${result.date} ${result.time}` <= cutoff).map(result => ({ id: `document-${result.id}`, sort: `${result.date} ${result.time}`, date: displayDay(result.date), time: result.time, author: result.author || "Auteur non renseigné", source: "Document d’ordonnance", lines: (result.medications ?? []).map(med => ({name: med.medicineName || [med.drug, med.strength].filter(Boolean).join(" "), medicineId: med.medicineId, posology: med.directions, quantity: med.duration})) })) : [];
  const history = [...demo, ...session, ...documents].sort((a, b) => b.sort.localeCompare(a.sort) || a.id.localeCompare(b.id));
  const renewal = history.find(item => item.id === renewId);
  const eligible = (line: {name:string;medicineId?:string}) => !!line.name.trim() && (isActiveFileMedicine(line.medicineId) || state.personalMedicines.some(item => item.id === line.medicineId && item.doctorId === state.signedInId && !item.archived && personalMedicineName(item) === line.name));
  const selectable = (renewal?.lines ?? []).map((line,index) => ({line,index})).filter(({line}) => eligible(line) && !current.meds.some(med => med.medicineId === line.medicineId));
  const unique = selectable.filter(({line},index,list) => list.findIndex(other => other.line.medicineId === line.medicineId) === index);
  const allSelected = unique.length > 0 && unique.every(({index}) => selected.includes(index));
  const addSelected = () => {
    if (!canEdit || !renewal || state.consultId !== current.id || current.finishedAt) return;
    const seen = new Set(current.meds.map(line => line.medicineId));
    const additions = renewal.lines.flatMap((line,index) => {
      if (!selected.includes(index) || !eligible(line) || !line.medicineId || seen.has(line.medicineId)) return [];
      seen.add(line.medicineId);
      return [{id:`renew-${crypto.randomUUID()}`,medicineId:line.medicineId,name:line.name,posology:line.posology,quantity:line.quantity}];
    });
    if (!additions.length) return;
    dispatch({type:"consultPrescriptionSet",id:current.id,lines:[...current.meds,...additions]});
    dispatch({type:"toast",text:`${additions.length} ${additions.length === 1 ? "ligne ajoutée" : "lignes ajoutées"} · vérifiez les consignes.`});
    setRenewId(null); setSelected([]);
  };
  return <section aria-label="Ordonnances précédentes" className="min-w-0 rounded-xl border border-[#dce5ee] bg-[#f8fafc] px-[14px] py-3">
    <div className="flex flex-wrap items-baseline gap-2"><h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#5c6571]">Ordonnances précédentes</h2><span className="ml-auto text-[12px] text-[#59626e]">{history.length} ordonnance{history.length === 1 ? "" : "s"}</span></div>
    <p className="mt-1 text-[12px] leading-[1.45] text-[#59626e]">Sélectionnez une ordonnance pour afficher son détail en lecture seule.</p>
    {!history.length ? <p className="mt-3 text-[12px] text-[#59626e]">Aucune ordonnance précédente disponible pour ce patient.</p> : <ul className="mt-3 space-y-2">{history.map(item => <li key={item.id}><details className="group rounded-lg bg-white ring-1 ring-inset ring-[#dfe6ef]"><summary className="clinical-touch cursor-pointer list-none rounded-lg px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] [&::-webkit-details-marker]:hidden"><span className="flex items-center justify-between gap-2 text-[12px] font-semibold text-[#40536d]"><span>{item.date} · {item.time}</span><Plus aria-hidden="true" className="size-[16px] shrink-0 transition-transform group-open:rotate-45" /></span><span className="mt-1 block break-words text-[13px] font-semibold text-[#17233b]">{item.lines.length} médicament{item.lines.length === 1 ? "" : "s"}</span><span className="mt-1 block text-[12px] text-[#59626e]">{item.author} · {item.source}</span></summary><div className="border-t border-[#e8edf3] px-3 py-3 text-[12px] leading-[1.5] text-[#344054]"><PrescriptionHistoryLines lines={item.lines} />{canEdit && <button type="button" onClick={() => {setSelected([]); setRenewId(item.id);}} className="clinical-touch mt-3 min-h-[40px] rounded-full bg-white px-3 text-[12px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#ccd7e3] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Renouveler</button>}</div></details></li>)}</ul>}
    <Modal open={!!renewal && canEdit} onClose={() => {setRenewId(null); setSelected([]);}} labelledBy="renew-prescription-title" title="Vérifier l’ordonnance à renouveler" subtitle={renewal ? `${renewal.date} · ${renewal.author} · ${renewal.source}` : ""} footer={<div className="flex w-full flex-wrap justify-end gap-2"><button type="button" onClick={() => {setRenewId(null); setSelected([]);}} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Annuler</button><button type="button" disabled={!selected.some(index => selectable.some(item => item.index === index))} onClick={addSelected} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">J’ai vérifié, ajouter la sélection</button></div>}>
      <div className="px-5 py-4 text-[13px] leading-[1.5] text-[#232c44]"><p>Vérifiez chaque produit, sa disponibilité et sa posologie avant de l’ajouter. L’ordonnance précédente reste inchangée.</p><div className="my-3 flex flex-wrap items-center justify-between gap-2"><p className="text-[#59626e]">{selected.length} sélectionné{selected.length === 1 ? "" : "s"}</p><button type="button" disabled={!unique.length} onClick={() => setSelected(allSelected ? [] : unique.map(item => item.index))} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-3 font-semibold text-[#232c44] disabled:opacity-40">{allSelected ? "Tout désélectionner" : "Tout sélectionner"}</button></div><fieldset><legend className="sr-only">Médicaments à renouveler</legend><ul className="space-y-2">{renewal?.lines.map((line,index) => {const allowed=eligible(line);const already=current.meds.some(med=>med.medicineId===line.medicineId);const duplicate=selected.some(i=>i!==index && renewal.lines[i]?.medicineId===line.medicineId);const disabled=!allowed||already||duplicate;return <li key={index}><label className={`flex items-start gap-3 rounded-[9px] p-3 ring-1 ring-inset ring-[#e4e9f0] ${disabled ? "bg-[#f5f6f8] text-[#59626e]" : "cursor-pointer bg-white"}`}><input type="checkbox" checked={selected.includes(index)} disabled={disabled} onChange={event=>setSelected(current=>event.target.checked ? [...current,index] : current.filter(i=>i!==index))} className="mt-1 size-4 shrink-0 accent-[#172b4d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"/><span className="min-w-0 flex-1 break-words"><span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><strong className="min-w-0 break-words">{prescriptionMedicineDisplayName(line.name,line.medicineId) || "Médicament non renseigné"}</strong><strong className="break-words">{prescriptionSupply(line.quantity) || "Durée ou quantité non renseignée"}</strong></span><strong className="mt-1 block whitespace-pre-wrap break-words">{line.posology || "Posologie non renseignée"}</strong>{!allowed ? <span className="mt-1 block font-semibold text-[#805827]">Non actif, retiré ou non reconnu : exclu</span> : already ? <span className="mt-1 block font-semibold text-[#59626e]">Déjà sur l’ordonnance</span> : duplicate ? <span className="mt-1 block font-semibold text-[#59626e]">Ce médicament est déjà sélectionné</span> : line.medicineId?.startsWith("personal:") ? <span className="mt-1 block font-semibold text-[#805827]">Ajout personnel · non vérifié</span> : null}</span></label></li>})}</ul></fieldset></div>
    </Modal>
  </section>;
}
