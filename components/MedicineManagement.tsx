"use client";

import { useMemo, useState } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { dashboard, fileOf } from "@/lib/mock-data";
import { casesFromExpressResults, consultBook } from "@/lib/learning";
import { rankedPrescribedMedicines } from "@/lib/prescribing-management";
import { useDoctorProtocols } from "@/lib/use-doctor-protocols";
import { prescriptionSupply } from "./PrescriptionHistoryLines";
import { diagnosisDisplayLabel } from "@/lib/diagnosis-display";
import { medicineDisplayName } from "@/lib/medicine-display";
import { SearchSelect } from "./SearchSelect";
import { DEMO_STAT_VISITS } from "@/lib/demo-statistics";

const CARD = "min-w-0 rounded-card bg-[#f7f9fb] px-4 py-4 ring-1 ring-inset ring-[#eef2f7]";
const LABEL = "mb-1.5 block text-label font-semibold text-navy";

export function MedicineManagement({ doctorId }: { doctorId: string }) {
  const { state } = useDashboard();
  const [limit, setLimit] = useState<50 | 100>(50);
  const [diagnosisId, setDiagnosisId] = useState("");
  const [medicineId, setMedicineId] = useState("");
  const cases = useMemo(() => {
    if (state.signedInId !== doctorId) return [];
    const person = (id: string) => { const patient = state.patients.find(item => item.id === id); return { age: patient?.age ?? 0, sex: patient ? fileOf(patient).sex ?? "" : "" }; };
    const seedIds = new Set(dashboard.results.map(item => item.id));
    return [...consultBook(DEMO_STAT_VISITS.filter(item => item.doctorId === doctorId), () => ({ age: 0, sex: "" }), false, true), ...consultBook(state.consults.filter(item => item.doctorId === doctorId && !!item.finishedAt), person, false, true), ...casesFromExpressResults(state.results.filter(item => !seedIds.has(item.id)), person, true)];
  }, [doctorId, state.signedInId, state.consults, state.patients, state.results]);
  const medicines = useMemo(() => rankedPrescribedMedicines(cases, doctorId), [cases, doctorId]);
  const diagnoses = useMemo(() => [...new Set(cases.filter(item => item.doctorId === doctorId && item.medicineId.trim() && item.diagnosis.trim()).map(item => item.diagnosis))].sort((a,b) => diagnosisDisplayLabel(a).localeCompare(diagnosisDisplayLabel(b), 'fr') || a.localeCompare(b)), [cases, doctorId]);
  const diagnosisMedicines = useMemo(() => diagnosisId ? rankedPrescribedMedicines(cases, doctorId, diagnosisId) : [], [cases, doctorId, diagnosisId]);
  const allProtocols = useDoctorProtocols(doctorId);
  const protocols = allProtocols.filter(item => item.medicineId === medicineId);
  const missingIds = cases.some(item => item.doctorId === doctorId && !item.medicineId.trim());
  if (state.signedInId !== doctorId) return <p className="text-label text-ink-soft">Ces données personnelles sont accessibles uniquement au médecin connecté.</p>;
  return <section aria-label="Gestion des médicaments" className="space-y-3">
    <p className="text-label leading-[1.5] text-ink-soft">Classements calculés pour le médecin connecté à partir des mêmes consultations fictives et prescriptions de session que les statistiques ci-dessus. Les données de session disparaissent à l’actualisation.</p>
    {missingIds && <p className="text-meta text-[#77480a]">Les lignes sans identifiant de médicament sont exclues de ces classements.</p>}
    <section className={CARD} aria-labelledby="management-ranking-title">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 id="management-ranking-title" className="text-body font-semibold text-[#172b4d]">Médicaments les plus prescrits</h3><p className="mt-1 text-meta text-ink-soft">Nombre de lignes de prescription par identifiant de produit.</p></div><div role="group" aria-label="Nombre de médicaments affichés" className="flex gap-1 rounded-full bg-white p-1 ring-1 ring-inset ring-[#e4e9f0]">{([50,100] as const).map(n => <button key={n} type="button" aria-pressed={limit===n} onClick={()=>setLimit(n)} className={`clinical-touch min-h-[40px] rounded-full px-3 text-meta font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${limit===n?'bg-primary text-white':'text-[#40536e] hover:bg-accent'}`}>Top {n}</button>)}</div></div>
      {medicines.length === 0 ? <p className="mt-3 text-label text-ink-soft">Aucune ligne de prescription disponible.</p> : <><p className="mt-3 text-meta text-ink-soft">{Math.min(limit,medicines.length)} sur {medicines.length} médicaments</p><ol className="mt-2 max-h-[420px] space-y-1 overflow-y-auto pr-1">{medicines.slice(0,limit).map((item,index)=><li key={item.id} className="flex min-w-0 items-start gap-3 rounded-field bg-white px-3 py-2 text-label"><span className="w-6 shrink-0 text-right tabular-nums text-ink-soft">{index+1}.</span><div className="min-w-0 flex-1"><p className="break-words font-semibold text-[#172b4d]">{medicineDisplayName(item.name,item.id)}</p><p className="mt-0.5 break-all text-meta text-ink-soft">ID : {item.id}</p></div><span className="shrink-0 tabular-nums text-[#40536e]">{item.count}×</span></li>)}</ol></>}
    </section>
    <div className="grid min-w-0 gap-3 lg:grid-cols-2">
      <section className={CARD} aria-labelledby="management-diagnosis-title"><h3 id="management-diagnosis-title" className="text-body font-semibold text-[#172b4d]">Médicaments par diagnostic</h3><p className="mt-1 text-meta leading-[1.45] text-ink-soft">Médicaments enregistrés dans les consultations portant ce diagnostic. Cette association ne prouve pas l’indication du médicament.</p><label htmlFor="management-diagnosis" className={`${LABEL} mt-3`}>Diagnostic</label><SearchSelect id="management-diagnosis" aria-label="Diagnostic pour les médicaments prescrits" value={diagnosisId} onChange={e=>setDiagnosisId(e.target.value)}><option value="">Choisir un diagnostic…</option>{diagnoses.map(id=><option value={id} key={id} data-search={id}>{diagnosisDisplayLabel(id)} · {id}</option>)}</SearchSelect><div aria-live="polite" className="mt-3">{!diagnosisId ? <p className="text-meta text-ink-soft">{diagnoses.length ? "Choisissez un diagnostic enregistré." : "Aucun diagnostic associé à une ligne de prescription."}</p> : diagnosisMedicines.length ? <ol className="space-y-1">{diagnosisMedicines.map((item,index)=><li key={item.id} className="flex gap-2 rounded-lg bg-white px-3 py-2 text-label"><span className="text-ink-soft">{index+1}.</span><span className="min-w-0 flex-1 break-words font-semibold text-[#172b4d]">{medicineDisplayName(item.name,item.id)}<span className="block break-all text-meta font-normal text-ink-soft">ID : {item.id}</span></span><span className="shrink-0 tabular-nums">{item.count}×</span></li>)}</ol> : <p className="text-meta text-ink-soft">Aucune ligne pour ce diagnostic.</p>}</div></section>
      <section className={CARD} aria-labelledby="management-posology-title"><h3 id="management-posology-title" className="text-body font-semibold text-[#172b4d]">Protocoles par médicament</h3><p className="mt-1 text-meta leading-[1.45] text-ink-soft">Posologie et durée ou quantité enregistrées pour cet identifiant, classées par fréquence. Vérifiez et adaptez chaque protocole au patient.</p><label htmlFor="management-medicine" className={`${LABEL} mt-3`}>Médicament</label><SearchSelect id="management-medicine" aria-label="Médicament pour les protocoles" value={medicineId} onChange={e=>setMedicineId(e.target.value)}><option value="">Choisir un médicament…</option>{medicines.map(item=><option key={item.id} value={item.id} data-search={`${item.id} ${item.name}`}>{medicineDisplayName(item.name,item.id)} · {item.id}</option>)}</SearchSelect><div aria-live="polite" className="mt-3">{!medicineId ? <p className="text-meta text-ink-soft">{medicines.length ? "Choisissez un médicament enregistré." : "Aucun protocole disponible."}</p> : protocols.length ? <ol className="space-y-1">{protocols.map((row,index)=><li key={`${row.source}-${index}`} className="flex gap-2 rounded-lg bg-white px-3 py-2 text-label"><span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{row.posology} · {prescriptionSupply(row.supply)}<span className="block text-meta font-normal text-ink-soft">{row.source === "demo" ? "Exemple fictif" : "Session"}</span></span><span className="shrink-0 tabular-nums text-[#40536e]">{row.support}×</span></li>)}</ol> : <p className="text-meta text-ink-soft">Aucun protocole complet pour ce médicament.</p>}</div></section>
    </div>
  </section>;
}
