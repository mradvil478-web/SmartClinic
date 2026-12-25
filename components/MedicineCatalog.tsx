"use client";
import { useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, Plus, Pencil, Trash2, FileText } from "lucide-react";
import { medicineSearchScore } from "@/lib/search-normalization";
import { fileStatus, type MedicineFile, type MedicineFileEntry } from "@/lib/medicine-file";
import { medicineFormDisplay, medicineDisplayName } from "@/lib/medicine-display";
import { personalMedicineName, type PersonalMedicine } from "@/lib/personal-medicine";
import { combinedMedicineCsv } from "@/lib/medicine-csv-export";
import { useDashboard } from "@/lib/dashboard-context";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SearchField } from "./SearchField";
import { SearchSelect } from "./SearchSelect";
import { DataTable } from "./DataTable";
import { EmptyState } from "./EmptyState";
import { PersonalMedicineDialog } from "./PersonalMedicineDialog";
import { Modal } from "./Modal";

type Row = {kind:'file'; item:MedicineFileEntry} | {kind:'personal'; item:PersonalMedicine};
type Source = 'all'|'file'|'personal';
const BUTTON = "clinical-touch inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#d5dde7] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";
const show = (value:string) => value || "Non renseigné";

export function MedicineCatalog({doctorId}: {doctorId:string}) {
  const {state,dispatch,can} = useDashboard();
  const [query,setQuery]=useState("");
  const [source,setSource]=useState<Source>('all');
  const [data,setData]=useState<MedicineFile|null>(null);
  const [error,setError]=useState(false);
  const [open,setOpen]=useState(false);
  const [editing,setEditing]=useState<string|null>(null);
  const [removing,setRemoving]=useState<string|null>(null);
  const [details,setDetails]=useState<MedicineFileEntry|null>(null);
  const own=state.signedInId===doctorId && state.members.some(m=>m.id===doctorId && m.role==='doctor' && !m.archived) && can('prescriptions.issue');
  useEffect(()=>{const abort=new AbortController();fetch('/data/medicaments-product.json',{signal:abort.signal}).then(r=>{if(!r.ok)throw new Error('fetch');return r.json() as Promise<MedicineFile>}).then(result=>{if(!Array.isArray(result.products))throw new Error('format');setData(result)}).catch(()=>{if(!abort.signal.aborted)setError(true)});return()=>abort.abort()},[]);
  const loading=!data&&!error;
  const personal = useMemo(()=>own ? state.personalMedicines.filter(item=>item.doctorId===doctorId&&!item.archived) : [],[state.personalMedicines,doctorId,own]);
  const rows = useMemo(()=>{
    const candidates:Row[]=[...(source==='file'?[]:personal.map(item=>({kind:'personal' as const,item}))),...(source==='personal'?[]:(data?.products??[]).filter(item=>item.availability==='active').map(item=>({kind:'file' as const,item})))];
    return candidates.map(row=>{const item=row.item;const fields=row.kind==='file'?[row.item.dci,row.item.dci_base_key,row.item.dosage,row.item.form,row.item.packaging,row.item.reg_no,row.item.code,row.item.lab]:[row.item.dci,row.item.dosage,row.item.form,row.item.packaging];return {row,score:medicineSearchScore(query,item.brand||item.dci,fields)}}).filter((e):e is typeof e & {score:number}=>e.score!==null).sort((a,b)=>a.score-b.score || Number(b.row.kind==='personal')-Number(a.row.kind==='personal') || (a.row.item.brand||a.row.item.dci).localeCompare(b.row.item.brand||b.row.item.dci,'fr',{sensitivity:'base'}) || a.row.item.id.localeCompare(b.row.item.id,'fr',{numeric:true})).map(e=>e.row);
  },[data,personal,source,query]);
  const [exportFile,setExportFile]=useState<{rows:Row[];url:string}|null>(null);
  useEffect(()=>{if(!rows.length){setExportFile(null);return}const url=URL.createObjectURL(new Blob([combinedMedicineCsv(rows)],{type:'text/csv;charset=utf-8'}));setExportFile({rows,url});return()=>URL.revokeObjectURL(url)},[rows]);
  const exportUrl=exportFile?.rows===rows ? exportFile.url : undefined;
  const columns:ColumnDef<Row,any>[]=[
    {id:'brand',header:'Médicament',accessorFn:r=>r.item.brand||r.item.dci, size:160,cell:({row})=><span className="font-semibold text-[#172b4d]">{show(row.original.item.brand||row.original.item.dci)}</span>},
    {id:'dci',header:'DCI',accessorFn:r=>r.item.dci,size:190,cell:({getValue})=>show(getValue() as string)},
    {id:'dose',header:'Dosage',accessorFn:r=>r.item.dosage,size:115,cell:({getValue})=>show(getValue() as string)},
    {id:'form',header:'Forme',accessorFn:r=>r.item.form,size:150,cell:({getValue})=>getValue()?medicineFormDisplay(getValue() as string):'Non renseignée'},
    {id:'packaging',header:'Conditionnement',accessorFn:r=>r.item.packaging,size:140,cell:({getValue})=>show(getValue() as string)},
    {id:'status',header:'Provenance / état',accessorFn:r=>r.kind,size:165,cell:({row})=>row.original.kind==='personal'?<Badge className="whitespace-normal bg-[#fff3db] text-[#704b0e]">Personnel · non vérifié</Badge>:<Badge className="whitespace-normal bg-[#eaf0f7] text-[#29435f]">Fichier · actif indiqué</Badge>},
    {id:'actions',header:'Actions',enableSorting:false,size:190,cell:({row})=>{const value=row.original;return value.kind==='personal'?<div className="flex flex-wrap gap-1"><button type="button" className={BUTTON} aria-label={`Modifier ${medicineDisplayName(personalMedicineName(value.item),value.item.id)}`} onClick={()=>{setEditing(value.item.id);setOpen(true)}}><Pencil aria-hidden="true" className="size-3.5"/>Modifier</button><button type="button" className={BUTTON} aria-label={`Retirer ${medicineDisplayName(personalMedicineName(value.item),value.item.id)}`} onClick={()=>setRemoving(value.item.id)}><Trash2 aria-hidden="true" className="size-3.5"/>Retirer</button></div>:<button type="button" className={BUTTON} aria-label={`Détails du fichier pour ${value.item.brand || value.item.id}`} onClick={()=>setDetails(value.item)}><FileText aria-hidden="true" className="size-3.5"/>Détails</button>}},
  ];
  return <section aria-label="Référentiel des médicaments" className="rounded-[10px] bg-[#f7f9fb] p-3 sm:p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-[15px] font-semibold text-[#0b1020]">Référentiel des médicaments</h3><div className="flex flex-wrap gap-2">{own && <button type="button" onClick={()=>{setEditing(null);setOpen(true)}} className={BUTTON}><Plus aria-hidden="true" className="size-4"/>Ajouter un médicament</button>}{exportUrl && !loading ? <a href={exportUrl} download="referentiel-medicaments.csv" className={BUTTON}><Download aria-hidden="true" className="size-4"/>Exporter les résultats CSV</a>:<span aria-disabled="true" className={`${BUTTON} opacity-40`}><Download aria-hidden="true" className="size-4"/>Exporter les résultats CSV</span>}</div></div>
    <p className="mt-2 rounded-lg border border-[#d6c59f] bg-[#fff9ea] p-3 text-[13px] leading-[1.5] text-[#463514]">Fichier fourni par l’utilisateur, provenance et date de mise à jour non vérifiées. Les statuts et dates sont repris tels quels et peuvent être incohérents ou dépassés : « actif » ne prouve ni autorisation actuelle ni disponibilité en Algérie. Vérifiez chaque produit auprès des sources réglementaires et pharmaceutiques à jour avant toute prescription.</p>
    <p className="mt-2 text-[13px] leading-[1.5] text-[#59626e]">Le fichier est en lecture seule et seuls les produits marqués « actif » sont affichés. Les ajouts personnels sont non vérifiés et disponibles pendant cette session. L’export comprend tous les résultats filtrés, avec leur provenance.</p>
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(160px,220px)]"><div><span className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Recherche</span><SearchField value={query} onChange={setQuery} label="Rechercher dans le référentiel des médicaments" placeholder="Marque, DCI, dosage, laboratoire…" width="w-full" touchFriendly stopEscapePropagation /></div><label className="block text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Provenance<SearchSelect className="mt-1" aria-label="Provenance des médicaments" searchable={false} value={source} onChange={e=>setSource(e.target.value as Source)}><option value="all">Toutes les provenances</option><option value="file">Fichier fourni</option><option value="personal">Mes ajouts personnels</option></SearchSelect></label></div>
    {loading && <div role="status" aria-busy="true" className="mt-4"><p className="text-[13px] text-[#59626e]">Chargement du fichier…</p><Skeleton className="mt-2 h-[106px] w-full" /></div>}
    {error && <p role="alert" className="mt-4 text-[13px] text-[#9b1c1c]">Impossible de charger le fichier. Réessayez en rouvrant cet onglet ; vos ajouts personnels restent disponibles.</p>}
    {!loading && <><div className="mt-4 flex flex-wrap items-center gap-2"><p aria-live="polite" className="text-[13px] font-semibold text-[#3f4652]">{rows.length} {rows.length===1?'résultat':'résultats'}</p>{(query||source!=='all') && <button type="button" onClick={()=>{setQuery('');setSource('all')}} className={BUTTON}>Réinitialiser les filtres</button>}</div>{rows.length ? <DataTable columns={columns} data={rows} pageSize={state.pageSize} label="Résultats des médicaments" resetKey={`${source}\u0000${query}`} rowKey={row=>`${row.kind}:${row.item.id}`} /> : <EmptyState compact className="mt-2" kind="search" title="Aucun résultat" description="Modifiez la recherche ou les filtres." action={{label:'Réinitialiser les filtres',onClick:()=>{setQuery('');setSource('all')}}} />}</>}
    <PersonalMedicineDialog open={open} onClose={()=>{setOpen(false);setEditing(null)}} doctorId={doctorId} fileProducts={data?.products??[]} editing={personal.find(item=>item.id===editing)} />
    <Modal open={!!removing} onClose={()=>setRemoving(null)} labelledBy="personal-medicine-remove" title="Retirer ce médicament ?" subtitle="Il ne sera plus proposé dans vos nouvelles ordonnances." footer={<div className="flex justify-end gap-2"><button type="button" className={BUTTON} onClick={()=>setRemoving(null)}>Annuler</button><button type="button" className="clinical-touch min-h-[40px] rounded-full bg-[#9b1c1c] px-4 text-[13px] font-semibold text-white" onClick={()=>{if(removing)dispatch({type:'personalMedicineArchive',id:removing});setRemoving(null)}}>Retirer</button></div>}><p className="px-5 py-4 text-[13px] text-[#59626e]">Les anciennes ordonnances ne seront pas modifiées.</p></Modal>
    <Modal open={!!details} onClose={()=>setDetails(null)} labelledBy="medicine-file-details-title" title={details?.brand || 'Détails du médicament'} subtitle="Informations du fichier fourni · non vérifiées" footer={<button type="button" className={BUTTON} onClick={()=>setDetails(null)}>Fermer</button>}><dl className="space-y-2 break-words px-5 py-4 text-[13px] text-[#46566a]">{details && ([['DCI',details.dci],['Dosage',details.dosage],['Forme',medicineFormDisplay(details.form)],['Conditionnement',details.packaging],['État',fileStatus(details.availability)],['N° d’enregistrement',details.reg_no],['Code du fichier',details.code],['Laboratoire',details.lab],['Pays indiqué',details.country],['Date de début indiquée',details.date_start],['Date de fin indiquée',details.date_end],['Liste',details.liste],['Type (valeur brute)',details.type],['Statut (valeur brute)',details.statut],['Durée de conservation',details.shelf_life],['Retrait : valeur brute',details.withdrawn_at],['Motif de retrait',details.withdrawn_reason],['Observations',details.obs]] as const).map(([label,value])=><div key={label}><dt className="inline font-semibold">{label} : </dt><dd className="inline">{value||'Non renseigné'}</dd></div>)}</dl></Modal>
  </section>;
}
