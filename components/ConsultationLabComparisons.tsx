"use client";

import { useMemo, useState } from 'react';
import { useDashboard, type Consult } from '@/lib/dashboard-context';
import { LAB_CATALOGUE } from '@/lib/lab-catalog';
import { frequentEnteredLabs } from '@/lib/lab-result-frequency';
import { labComparisonError, patientLabComparisonRows, suggestedLabUnits, type LabComparisonValue } from '@/lib/consult-lab-values';
import { localCalendarDay } from '@/lib/patient-age';
import { memberDisplayName } from '@/lib/member-display';
import { SearchableSelect } from './SearchableSelect';
import { DatePicker } from './DatePicker';

export type LabComparisonDraft = { id: string; testId: string; kind: 'numeric' | 'qualitative'; value: string; performedOn: string };
export const emptyLabComparisonDraft = (): LabComparisonDraft => ({ id: '', testId: '', kind: 'numeric', value: '', performedOn: '' });
const field = 'clinical-touch min-h-[40px] w-full rounded-lg border border-[#75808f] bg-white px-3 py-2 text-[16px] text-[#0b1020] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] sm:text-[14px]';
const label = 'mb-1 block text-[12px] font-semibold text-[#3f4b5d]';
const dateLabel = (date: string) => { const [y,m,d] = date.split('-'); return `${d}/${m}/${y}`; };

export function ConsultationLabComparisons({consult, draft, setDraft}: {consult: Consult; draft: LabComparisonDraft; setDraft: React.Dispatch<React.SetStateAction<LabComparisonDraft>>}) {
  const {state, dispatch, can} = useDashboard();
  const [error, setError] = useState('');
  const editable = can('records.edit') && can('results.view') && !consult.finishedAt && consult.doctorId === state.signedInId;
  const test = LAB_CATALOGUE.find(item => item.id === draft.testId);
  const current = (consult.labComparisons ?? []).find(row => row.id === draft.id);
  const results = useMemo(() => patientLabComparisonRows(state.consults, consult.patientId), [state.consults, consult.patientId]);
  const frequent = useMemo(() => frequentEnteredLabs(consult.doctorId, state.consults).slice(0, 10), [consult.doctorId, state.consults]);
  const options = useMemo(() => LAB_CATALOGUE.map(item => ({id: item.id, label: item.name, meta: item.category, keywords: [item.id,item.abbreviation,item.sourceLabel,...item.synonyms].join(' ')})), []);
  if (!can('results.view')) return null;
  const reset = () => {setDraft(emptyLabComparisonDraft()); setError('');};
  const selectTest = (id: string) => { const selected = LAB_CATALOGUE.find(item => item.id === id); if (!selected) return; setDraft({...emptyLabComparisonDraft(),testId:id,kind:selected.resultType === 'Numérique' && !/^multiple\b/i.test(selected.unit) ? 'numeric' : 'qualitative'});setError(''); };
  const edit = (row: LabComparisonValue) => {
    setDraft({id: row.id, testId: row.testId, kind: row.kind, value: row.value, performedOn: row.performedOn});
    setError('');
  };
  const save = (event: React.FormEvent) => {
    event.preventDefault(); if (!editable) return;
    const input = {id: draft.id || crypto.randomUUID(), testId: draft.testId, kind: draft.kind, value: draft.value, unit: current ? current.unit : (suggestedLabUnits(draft.testId)[0] ?? ''), performedOn: draft.performedOn};
    const message = labComparisonError(input); if (message) {setError(message); return;}
    dispatch({type:'consultLabComparisonSave', id:consult.id, value:input}); reset();
  };
  return <section aria-label="Résultats biologiques" className="@container min-w-0 rounded-xl border border-[#dce5ee] bg-[#f8fafc] px-[14px] py-3">
    <div className="flex flex-wrap items-baseline gap-2"><h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#5c6571]">Résultats biologiques</h2><span className="ml-auto text-[12px] text-[#59626e]">{results.length} résultat{results.length === 1 ? '' : 's'}</span></div>
    <p className="mt-1 text-[12px] leading-[1.45] text-[#59626e]">Saisie manuelle, non validée. Vérifiez valeur, unité et date sur l’original ; aucune conversion automatique.</p>
    {editable && <form onSubmit={save} className="mt-3 grid grid-cols-2 items-end gap-2">
      {!current && frequent.length > 0 && <div className="col-span-2 min-w-0"><p className={label}>Résultats les plus souvent saisis</p><p className="mb-2 text-[12px] text-[#59626e]">Choisissez une analyse pour saisir un résultat. Classement des résultats saisis par ce médecin pendant la session.</p><div className="flex flex-wrap gap-2">{frequent.map(({item, count}) => <button key={item.id} type="button" onClick={() => selectTest(item.id)} aria-pressed={draft.testId === item.id} className="clinical-touch min-h-[40px] rounded-full bg-white px-3 py-2 text-left text-[12px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#ccd7e3] aria-pressed:bg-[#e6eff9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">{item.name} <span className="font-normal">· {count} saisie{count === 1 ? '' : 's'}</span></button>)}</div></div>}
      <div className="col-span-2 min-w-0"><span className={label}>Analyse *</span><SearchableSelect id="consult-lab-test" label="Rechercher une analyse à comparer" placeholder="Rechercher une analyse…" options={options} valueLabel={test?.name} selected={test ? [test.id] : []} searchOnly maxResults={50} onSelect={selectTest} disabled={!!current} /></div>
      {test && <p className="text-[12px] leading-[1.4] text-[#59626e] col-span-2">{current ? (current.unit && current.unit !== 'Sans unité' ? `Unité conservée : ${current.unit}.` : 'Aucune unité enregistrée.') : suggestedLabUnits(test.id).length ? `Unité indiquée par le catalogue : ${suggestedLabUnits(test.id)[0]}.` : 'Unité non renseignée ou multiple dans le catalogue ; aucune unité ne sera attribuée.'} Vérifiez le compte rendu original. Si son unité diffère, ne saisissez pas cette valeur ici ; aucune conversion n’est effectuée.</p>}
      <label className="min-w-0"><span className={label}>Résultat *</span><input aria-label="Valeur du résultat biologique" inputMode={draft.kind === 'numeric' ? 'decimal' : 'text'} value={draft.value} onChange={e=>setDraft({...draft,value:e.target.value})} maxLength={120} className={field} placeholder={draft.kind === 'numeric' ? 'Ex. : 6,8' : 'Ex. : négatif'} /></label>
      <div className="min-w-0"><span className={label}>Date de réalisation *</span><DatePicker id="consult-lab-date" label="la date de réalisation de l’analyse" value={draft.performedOn} onChange={date=>setDraft({...draft,performedOn:date})} min="1900-01-01" max={localCalendarDay()} required /></div>
      <div className="col-span-2 flex flex-wrap gap-2"><button type="submit" className="clinical-touch min-h-[40px] rounded-full bg-[#232c44] px-4 text-[13px] font-semibold text-white hover:bg-[#39445f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">{current ? 'Enregistrer la correction' : 'Ajouter le résultat'}</button>{current && <button type="button" onClick={reset} className="clinical-touch min-h-[40px] rounded-full bg-white px-4 text-[13px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#ccd7e3]">Annuler</button>}</div>
      {error && <p role="alert" className="text-[13px] font-semibold text-[#9b1c1c] col-span-2">{error}</p>}
    </form>}
    {results.length > 0 ? <ul aria-label="Résultats saisis pour ce patient" className="mt-3 grid gap-2 @xl:grid-cols-2">{results.map(({row,consultationId})=>{const author=state.members.find(m=>m.id===row.enteredBy); return <li key={`${consultationId}-${row.id}`} className="min-w-0 rounded-lg bg-white px-3 py-2 ring-1 ring-inset ring-[#dfe6ef]"><div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><span className="min-w-0 break-words text-[13px] font-semibold text-[#17233b]">{row.testName}</span><span className="text-[13px] font-semibold tabular-nums text-[#17233b]">{row.value} {row.unit === 'Sans unité' ? '' : row.unit}{!row.unit && <span className="font-normal text-[#59626e]"> · unité non renseignée</span>}</span><span className="text-[12px] text-[#59626e]">· {dateLabel(row.performedOn)}</span></div><p className="mt-1 text-[12px] text-[#59626e]">Saisi manuellement · {author ? memberDisplayName(author,state.signedInId) : 'auteur non identifié'} · {consultationId === consult.id ? 'cette consultation' : 'consultation précédente'}</p>{!!row.corrections?.length && <details className="mt-1 text-[12px] text-[#59626e]"><summary className="cursor-pointer">Historique des corrections ({row.corrections.length})</summary><ul>{row.corrections.map((old,index)=><li key={index} className="mt-1">{old.value} {old.unit === 'Sans unité' ? '' : old.unit} · {dateLabel(old.performedOn)} · saisi le {new Date(old.enteredAt).toLocaleString('fr-FR')}</li>)}</ul></details>}{editable && consultationId === consult.id && <button type="button" onClick={()=>edit(row)} aria-label={`Corriger ${row.testName} du ${dateLabel(row.performedOn)}`} className="clinical-touch mt-1 min-h-[40px] rounded-full px-3 text-[12px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#ccd7e3] focus-visible:outline-2 focus-visible:outline-offset-2">Corriger</button>}</li>})}</ul> : <p className="mt-3 text-[12px] text-[#59626e]">Aucun résultat saisi dans les consultations de cette session.</p>}
  </section>;
}
