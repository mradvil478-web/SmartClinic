"use client";
import { useRef, useState } from "react";
import { useDiscardChanges } from "./DiscardChangesDialog";
import { useDashboard } from "@/lib/dashboard-context";
import { fileOf, type Patient } from "@/lib/mock-data";
import { ageAt, localCalendarDay } from "@/lib/patient-age";
import { isPatientSex, PATIENT_SEX_OPTIONS } from "@/lib/patient-sex";
import { memberDisplayName } from "@/lib/member-display";
import { Modal, Field } from "./Modal";
import { DatePicker } from "./DatePicker";
import { FIELD } from "./form";
import { SearchSelect } from "./SearchSelect";

type Fields = {firstName:string;lastName:string;born:string;sex:string;phone:string;email:string;blood:string;doctorId:string;practiceRelationship:string};
export function EditPatientDetailsDialog({patient,onClose,onArchive}:{patient:Patient;onClose:()=>void;onArchive:()=>void}) {
  const {state,dispatch,can} = useDashboard();
  const file=fileOf(patient);
  const nameParts = patient.name.trim().split(/\s+/);
  const proposedLastName = nameParts.length > 1 ? nameParts.pop()! : "";
  const initial:Fields={firstName:patient.firstName ?? nameParts.join(" "),lastName:patient.lastName ?? proposedLastName,born:file.born??"",sex:file.sex??"",phone:file.phone??"",email:file.email??"",blood:file.blood??"",doctorId:file.doctorId??"",practiceRelationship:patient.practiceRelationship??""};
  const [fields,setFields]=useState(initial);const [errors,setErrors]=useState<Partial<Record<keyof Fields,string>>>({});
  const [reviewing,setReviewing]=useState(false);
  const dirty=JSON.stringify(fields)!==JSON.stringify(initial);
  const pendingArchive = useRef(false);
  const { requestClose, dialog: discardDialog } = useDiscardChanges(dirty, () => {
    if (pendingArchive.current) { pendingArchive.current = false; onArchive(); }
    else onClose();
  });
  const close = () => { pendingArchive.current = false; requestClose(); };
  const requestArchive = () => { pendingArchive.current = true; requestClose(); };
  const set=<K extends keyof Fields>(key:K,value:Fields[K])=>{setFields(prev=>({...prev,[key]:value}));setErrors(prev=>({...prev,[key]:undefined}));setReviewing(false)};
  const doctors=state.members.filter(m=>m.role==="doctor"&&(!m.archived||m.id===initial.doctorId));
  const normalize=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase().replace(/\s+/g," ").trim();
  const duplicates=state.patients.filter(p=>p.id!==patient.id&&((normalize(`${fields.firstName} ${fields.lastName}`)&&normalize(p.name)===normalize(`${fields.firstName} ${fields.lastName}`))||(fields.phone.replace(/\D/g,"").length>=7&&fileOf(p).phone?.replace(/\D/g,"")===fields.phone.replace(/\D/g,""))));
  const submit=(e:React.FormEvent)=>{e.preventDefault();const found:Partial<Record<keyof Fields,string>>={};if(!fields.firstName.trim())found.firstName="Saisissez le prénom du patient.";if(!fields.lastName.trim())found.lastName="Saisissez le nom du patient.";if(!ageAt(fields.born,localCalendarDay()))found.born="Choisissez une date de naissance valide, non future.";if(!isPatientSex(fields.sex) && !(file.sex && !isPatientSex(file.sex) && fields.sex === file.sex))found.sex="Sélectionnez le sexe du patient.";const phone=fields.phone.trim();if(phone&&(!/^\+?[\d\s().-]+$/.test(phone)||phone.replace(/\D/g,"").length<7||phone.replace(/\D/g,"").length>15))found.phone="Vérifiez le format du numéro de téléphone.";if(fields.email.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim()))found.email="Vérifiez le format de l’adresse e-mail.";setErrors(found);const first=Object.keys(found)[0];if(first){document.getElementById(`edit-patient-${first}`)?.focus();return}if(duplicates.length&&!reviewing){setReviewing(true);return}if(!can("records.edit"))return;dispatch({type:"updatePatientDetails",patientId:patient.id,...fields});onClose()};
  const selectClass="clinical-touch !h-auto min-h-[40px] w-full rounded-[8px] border-[#75808f] bg-white dark:bg-white dark:hover:bg-white px-[10px] text-[16px] sm:text-[14px] text-[#0b1020] shadow-none focus-visible:ring-2 focus-visible:ring-[#232c44]";
  const inputClass=`${FIELD} clinical-touch text-[16px] sm:text-[14px]`;
  const selectContentClass = "z-[80] max-h-[min(280px,var(--radix-select-content-available-height))] rounded-[10px] border-[#e4e9f0] bg-white text-[#232c44] shadow-[0_12px_32px_-12px_rgba(16,24,40,0.35)]";
  const selectItemClass = "clinical-touch min-h-[40px] cursor-pointer whitespace-normal break-words focus:bg-[#eef1f5] focus:text-[#232c44]";
  return <><Modal open touchClose containedScroll allowPopovers onClose={close} onSubmit={submit} labelledBy="edit-patient-title" title="Modifier les détails du patient" subtitle={`${patient.name} · ${patient.mrn}`} footer={<div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center"><button type="button" onClick={requestArchive} className="clinical-touch min-h-[40px] rounded-full bg-white px-3 text-[13px] font-semibold text-[#344054] ring-1 ring-inset ring-[#cbd3dd] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">{patient.archived ? "Réactiver le dossier" : "Archiver le dossier"}</button><div className="flex w-full gap-2 sm:ml-auto sm:w-auto"><button type="button" onClick={close} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Annuler</button><button type="submit" disabled={!dirty} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white disabled:opacity-40">{reviewing?"Enregistrer quand même":"Enregistrer"}</button></div></div>}>
    <div className="grid grid-cols-1 gap-x-3 gap-y-3 px-5 py-4 sm:grid-cols-2">
      <Field id="edit-patient-firstName" label="Prénom *" error={errors.firstName}><input id="edit-patient-firstName" data-autofocus required maxLength={100} value={fields.firstName} onChange={e=>set("firstName",e.target.value)} aria-invalid={!!errors.firstName} aria-describedby={errors.firstName?"err-edit-patient-firstName":undefined} className={inputClass}/></Field>
      <Field id="edit-patient-lastName" label="Nom *" error={errors.lastName}><input id="edit-patient-lastName" required maxLength={100} value={fields.lastName} onChange={e=>set("lastName",e.target.value)} aria-invalid={!!errors.lastName} aria-describedby={errors.lastName?"err-edit-patient-lastName":undefined} className={inputClass}/></Field>
      <Field id="edit-patient-born" label="Date de naissance *" error={errors.born}><DatePicker id="edit-patient-born" label="la date de naissance" required value={fields.born} max={localCalendarDay()} onChange={v=>set("born",v)} invalid={!!errors.born} describedBy={errors.born?"err-edit-patient-born":undefined}/></Field>
      <Field id="edit-patient-sex" label={file.sex && !isPatientSex(file.sex) ? "Sexe (valeur antérieure)" : "Sexe *"} error={errors.sex}><SearchSelect searchable={false} id="edit-patient-sex" aria-invalid={!!errors.sex} aria-describedby={errors.sex ? "err-edit-patient-sex" : undefined} value={isPatientSex(fields.sex) ? fields.sex : ""} onChange={event=>set("sex",event.target.value)} className={selectClass}><option value="">Sélectionnez une option</option>{PATIENT_SEX_OPTIONS.map(v=><option key={v} value={v}>{v}</option>)}</SearchSelect>{file.sex && !isPatientSex(file.sex) && fields.sex === file.sex && <p className="mt-1 break-words text-[12px] leading-[1.4] text-[#59626e]">Valeur enregistrée : {file.sex}. Elle reste inchangée tant qu’une nouvelle option n’est pas choisie.</p>}</Field>
      <Field id="edit-patient-blood" label="Groupe sanguin (facultatif)"><SearchSelect searchable={false} id="edit-patient-blood" value={fields.blood||"none"} onChange={event=>set("blood",event.target.value==="none"?"":event.target.value)} className={selectClass}><option value="none">Non renseigné</option>{["A+","A-","B+","B-","AB+","AB-","O+","O-"].map(v=><option key={v} value={v}>{v}</option>)}</SearchSelect></Field>
      <Field id="edit-patient-phone" label="Téléphone (facultatif)" error={errors.phone}><input id="edit-patient-phone" type="tel" maxLength={32} value={fields.phone} onChange={e=>set("phone",e.target.value)} aria-invalid={!!errors.phone} aria-describedby={errors.phone?"err-edit-patient-phone":undefined} className={inputClass}/></Field>
      <Field id="edit-patient-email" label="E-mail (facultatif)" error={errors.email}><input id="edit-patient-email" type="email" maxLength={254} value={fields.email} onChange={e=>set("email",e.target.value)} aria-invalid={!!errors.email} aria-describedby={errors.email?"err-edit-patient-email":undefined} className={inputClass}/></Field>
      <Field id="edit-patient-doctorId" label="Médecin référent (facultatif)"><SearchSelect id="edit-patient-doctorId" value={fields.doctorId||"none"} onChange={event=>set("doctorId",event.target.value==="none"?"":event.target.value)} className={selectClass}><option value="none">Non renseigné</option>{doctors.map(m=><option key={m.id} value={m.id} data-search={m.name}>{memberDisplayName(m,state.signedInId)}{m.archived?" · Archivé":""}</option>)}</SearchSelect></Field>
      <Field id="edit-patient-practiceRelationship" label="Patient au cabinet"><SearchSelect searchable={false} id="edit-patient-practiceRelationship" value={fields.practiceRelationship} onChange={event=>set("practiceRelationship",event.target.value)} className={selectClass}><option value="">Non renseigné</option><option value="new">Nouveau</option><option value="known">Déjà suivi</option></SearchSelect><p className="mt-1 text-[12px] leading-[1.4] text-[#59626e]">Cette information reste modifiable.</p></Field>
      {duplicates.length>0&&<p role="status" className="sm:col-span-2 rounded-[8px] bg-[#fff5e5] p-3 text-[13px] text-[#77480a]">Un autre dossier présente un nom ou un téléphone similaire : {duplicates.map(p=>`${p.name} (${p.mrn})`).join(", ")}. Vérifiez avant d’enregistrer.{reviewing?" Confirmez si ces dossiers sont distincts.":""}</p>}
    </div>
  </Modal>{discardDialog}</>;
}
