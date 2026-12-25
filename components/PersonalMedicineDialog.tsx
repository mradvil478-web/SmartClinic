"use client";
import { useEffect, useState } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { medicineDisplayName, medicineFormDisplay } from "@/lib/medicine-display";
import { personalMedicineName, personalMedicineValid, type PersonalMedicine } from "@/lib/personal-medicine";
import type { MedicineFileEntry } from "@/lib/medicine-file";
import { Modal } from "./Modal";

const input = "w-full rounded-lg border border-[#c9d3df] bg-white px-3 py-2 text-[13px] text-[#172b4d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";
const button = "clinical-touch min-h-[40px] rounded-full bg-white px-3 text-[13px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#d5dde7] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";
type Draft = Pick<PersonalMedicine, "brand" | "dci" | "dosage" | "form" | "packaging">;
const empty: Draft = {brand:"", dci:"", dosage:"", form:"", packaging:""};
const normal = (s:string) => s.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();

export function PersonalMedicineDialog({open, onClose, doctorId, fileProducts, editing, onSaved}: {open:boolean; onClose:()=>void; doctorId:string; fileProducts:MedicineFileEntry[]; editing?:PersonalMedicine; onSaved?:(medicine:PersonalMedicine)=>void}) {
  const {state, dispatch} = useDashboard();
  const [draft,setDraft] = useState<Draft>(empty);
  useEffect(()=>{if(open) setDraft(editing ? {brand:editing.brand,dci:editing.dci,dosage:editing.dosage,form:editing.form,packaging:editing.packaging} : empty)},[open,editing]);
  const label = normal(draft.brand || draft.dci);
  const duplicates = label.length > 1 ? [...state.personalMedicines.filter(item=>item.doctorId===doctorId && !item.archived && item.id!==editing?.id && [item.brand,item.dci].some(x=>normal(x)===label)).map(item=>medicineDisplayName(personalMedicineName(item),item.id)), ...fileProducts.filter(item=>[item.brand,item.dci].some(x=>normal(x)===label)).slice(0,3).map(item=>[item.brand,item.dosage,medicineFormDisplay(item.form)].filter(Boolean).join(' · '))].slice(0,4) : [];
  const candidate: PersonalMedicine = {id:"personal:placeholder", doctorId, ...draft, archived:false};
  const save=(event:React.FormEvent)=>{event.preventDefault();const medicine={...candidate,id:`personal:${crypto.randomUUID()}`,brand:draft.brand.trim(),dci:draft.dci.trim(),dosage:draft.dosage.trim(),form:draft.form.trim(),packaging:draft.packaging.trim()};if(!personalMedicineValid(medicine))return;dispatch({type:"personalMedicineAdd",medicine,replaces:editing?.id});onSaved?.(medicine);onClose()};
  return <Modal open={open} onClose={onClose} labelledBy="personal-medicine-title" title={editing ? "Modifier le médicament personnel" : "Ajouter un médicament personnel"} subtitle="Ajout personnel non vérifié · session uniquement" onSubmit={save} footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" className={button} onClick={onClose}>Annuler</button><button type="submit" disabled={!personalMedicineValid(candidate)} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white disabled:opacity-40">Enregistrer</button></div>}>
    <div className="space-y-3 px-5 py-4"><p className="text-[12px] leading-[1.5] text-[#79551c]">Vérifiez le produit auprès des sources à jour avant toute prescription. Une modification ne change pas les anciennes ordonnances.</p>{([['brand','Marque'],['dci','DCI'],['dosage','Dosage *'],['form','Forme *'],['packaging','Conditionnement']] as const).map(([key,title],i)=><label key={key} className="block text-[13px] font-semibold text-[#232c44]">{title}<input className={`${input} mt-1`} data-autofocus={i===0 || undefined} value={draft[key]} maxLength={150} onChange={e=>setDraft({...draft,[key]:e.target.value})} /></label>)}<p className="text-[12px] text-[#59626e]">Renseignez au moins la marque ou la DCI, ainsi que le dosage et la forme.</p>{duplicates.length>0 && <div role="status" className="rounded-lg bg-[#fff9ea] p-3 text-[12px] text-[#704f16]">Doublons possibles : {duplicates.join(' ; ')}. Vérifiez avant d’ajouter.</div>}</div>
  </Modal>;
}
