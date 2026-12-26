"use client";
import { useState } from "react";
import { useDiscardChanges } from "./DiscardChangesDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "./Combobox";
import { SearchSelect } from "./SearchSelect";
import { useDashboard } from "@/lib/dashboard-context";
import { allergenNamesMatch } from "@/lib/allergen-catalog";
import { DIAGNOSIS_CATALOG } from "@/lib/clinical-catalog";
import { normalizeSearchTerm } from "@/lib/search-normalization";
import type { Allergen, Pathology } from "@/lib/mock-data";
import { Field, Modal } from "./Modal";
import { FIELD } from "./form";
import { PILL_BASE, PILL_TONE } from "@/components/ui/pill";
type Correction = {kind: "allergy"; item: Allergen} | {kind: "pathology"; item: Pathology};
export function ClinicalCorrectionDialog({patientId,correction,taken,onClose}:{patientId:string;correction:Correction;taken:string[];onClose:()=>void}) {
  const {dispatch}=useDashboard();
  const [name,setName]=useState(correction.item.name);
  const [diagnosisId,setDiagnosisId]=useState(correction.kind === 'pathology' ? correction.item.diagnosisId ?? '' : '');
  const [query,setQuery]=useState('');
  const [reaction,setReaction]=useState(correction.kind === 'allergy' ? correction.item.reaction : '');
  const [kind,setKind]=useState<Allergen['kind']>(correction.kind === 'allergy' ? correction.item.kind : 'unknown');
  const [reason,setReason]=useState('');
  const allergy=correction.kind === 'allergy';
  const selected=DIAGNOSIS_CATALOG.find(d=>d.id===diagnosisId);
  const duplicate=(value:string)=>taken.some(item=>allergy ? allergenNamesMatch(item,value) : normalizeSearchTerm(item)===normalizeSearchTerm(value));
  const dirty=allergy ? name!==correction.item.name || (correction.kind==='allergy' && (reaction!==correction.item.reaction || kind!==correction.item.kind)) : !!selected && (selected.id!==correction.item.diagnosisId || selected.label!==correction.item.name);
  const valid=allergy ? name.trim().length>=2&&!duplicate(name) : !!selected&&!duplicate(selected.label);
  const {requestClose,dialog:discardDialog}=useDiscardChanges(dirty||!!reason||!!query,onClose);
  function save(event:React.FormEvent){event.preventDefault();if(!dirty||!valid||!reason.trim())return;
    if(correction.kind==='allergy')dispatch({type:'allergyCorrect',patientId,id:correction.item.id,name:name.trim(),kind,reaction,reason});
    else if(selected)dispatch({type:'pathologyCorrect',patientId,id:correction.item.id,diagnosisId:selected.id,reason});
    onClose();
  }
  return <><Modal open touchClose containedScroll allowPopovers onClose={requestClose} onSubmit={save} labelledBy="correction-title" title={allergy ? 'Modifier l’allergie ou l’intolérance' : 'Corriger le diagnostic'} subtitle="Corrigez une erreur de saisie ; journal disponible uniquement pendant cette session." footer={<div className="ml-auto flex w-full flex-col gap-2 sm:w-auto sm:flex-row"><Button type="button" variant="ghost" size={null} onClick={requestClose} className="clinical-touch min-h-[40px] rounded-full px-4 text-label">Annuler</Button><Button type="submit" size={null} disabled={!dirty||!valid||!reason.trim()} className={`${PILL_BASE} ${PILL_TONE.primary} min-h-[40px] px-4 text-label`}>Enregistrer la correction</Button></div>}>
    <div className="grid gap-3 px-5 py-4">
      {allergy ? <Field id="correction-name" label="Allergène *"><Input id="correction-name" data-autofocus value={name} onChange={e=>setName(e.target.value)} className={`${FIELD} clinical-touch text-[16px] sm:text-body`} /></Field> : <><p>Diagnostic actuel : <strong>{correction.item.name}</strong></p><Combobox id="correction-name" label="Diagnostic corrigé" required value={diagnosisId} searchOnly options={DIAGNOSIS_CATALOG.map(d=>({id:d.id,label:d.label,meta:d.group,keywords:d.synonyms.join(' ')}))} onChange={setDiagnosisId} onInputEdit={setQuery} placeholder="Rechercher un diagnostic…" /></>}
      {allergy && <><Field id="correction-kind" label="Type de réaction"><SearchSelect searchable={false} id="correction-kind" value={kind} onChange={e=>setKind(e.target.value as Allergen['kind'])}><option value="unknown">Mécanisme inconnu</option><option value="allergy">Allergie</option><option value="intolerance">Intolérance</option></SearchSelect></Field><Field id="correction-reaction" label="Réaction observée · facultatif"><Input id="correction-reaction" value={reaction} onChange={e=>setReaction(e.target.value)} className={`${FIELD} clinical-touch text-[16px] sm:text-body`} /></Field></>}
      {!valid && <p className="text-meta text-destructive">Choisissez une valeur valide qui ne figure pas déjà dans le dossier.</p>}
      <Field id="correction-reason" label="Motif de correction *"><Textarea id="correction-reason" value={reason} onChange={e=>setReason(e.target.value)} rows={2} className="bg-white" /></Field>
      <p className="text-label text-muted-foreground">L’ancienne valeur et le motif sont conservés dans la session de démonstration uniquement.</p>
    </div>
  </Modal>{discardDialog}</>;
}
