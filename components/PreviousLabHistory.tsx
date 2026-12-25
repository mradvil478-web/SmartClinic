"use client";
import { Plus } from "lucide-react";

import { useDashboard, type Consult } from "@/lib/dashboard-context";
import { LAB_CATALOGUE } from "@/lib/lab-catalog";
import { useState } from "react";
import { memberDisplayName } from "@/lib/member-display";
import { previousLabDocuments, previousConsultLabSelections, renewalCheck } from "@/lib/previous-lab-history";

const dateLabel = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) ? day.split("-").reverse().join("/") : day;

/** Demandes et sélections antérieures, sans résultat et sans supposer l'impression ou la réalisation. */
export function PreviousLabHistory({ current, onRenew }: { current: Consult; onRenew: (tests: string[]) => void }) {
  const { state, can } = useDashboard();
  const [renewedId, setRenewedId] = useState("");
  const catalogNames = new Set(LAB_CATALOGUE.map(test => test.name));
  const selections = previousConsultLabSelections(state.consults, current)
    .map(item => ({ type: "consult" as const, item, sort: `${item.date} ${item.time}` }));
  const documents = previousLabDocuments(state.results, current, can("results.view"), can("results.sign"))
    .map(item => ({ type: "document" as const, item, sort: `${item.date} ${item.time}` }));
  const entries = [...selections, ...documents].sort((a, b) => b.sort.localeCompare(a.sort));
  return <aside aria-label="Demandes de bilans précédentes" className="scroll-thin max-h-[55vh] min-h-0 min-w-0 self-start overflow-y-auto overscroll-contain rounded-xl border border-[#dce5ee] bg-[#f8fafc] px-[14px] py-3 xl:max-h-none xl:self-stretch">
    <div className="flex flex-wrap items-baseline gap-2"><h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#5c6571]">Demandes de bilans précédentes</h2><span className="ml-auto text-[12px] text-[#59626e]">{entries.length} élément{entries.length === 1 ? "" : "s"}</span></div>
    <p className="mt-1 text-[12px] leading-[1.45] text-[#59626e]">Consultez les demandes ou reprenez leurs analyses après vérification.</p>
    {!can("results.view") && <p className="mt-2 text-[12px] text-[#59626e]">Les demandes conservées dans les documents nécessitent l’autorisation de consulter les résultats.</p>}
    {entries.length === 0 ? <p className="mt-3 rounded-lg bg-white px-3 py-3 text-[12px] text-[#59626e] ring-1 ring-inset ring-[#e4e9f0]">Aucune demande précédente disponible pour ce patient.</p> : <ul className="mt-3 space-y-2">{entries.map(entry => {
      const isConsult = entry.type === "consult";
      const who = isConsult ? (() => { const member = state.members.find(m => m.id === entry.item.doctorId); return member ? memberDisplayName(member, state.signedInId) : "Médecin non attribué"; })() : entry.item.author;
      const tests = isConsult ? entry.item.tests : entry.item.labOrder ? entry.item.labOrder.tests.map(t => t.name) : (entry.item.excerpt ?? "").split(",").map(t => t.trim()).filter(Boolean);
      const key = `${entry.type}-${entry.item.id}`;
      const reliable = isConsult || !!entry.item.labOrder;
      const { missing, allowed } = renewalCheck(tests, reliable, catalogNames);
      return <li key={key}><details className="group rounded-lg bg-white ring-1 ring-inset ring-[#dfe6ef]">
        <summary className="clinical-touch cursor-pointer list-none rounded-lg px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] [&::-webkit-details-marker]:hidden"><span className="flex items-center justify-between gap-2 text-[12px] font-semibold text-[#40536d]"><span>{dateLabel(entry.item.date)} · {entry.item.time}</span><Plus aria-hidden="true" className="size-[16px] shrink-0 transition-transform group-open:rotate-45" /></span><span className="mt-1 block break-words text-[13px] font-semibold text-[#17233b]">{isConsult ? "Analyses sélectionnées en consultation" : "Demande d’analyses"}</span><span className="mt-1 block break-words text-[12px] text-[#59626e]">{who} · {isConsult ? "Consultation terminée" : "Document du dossier"}</span></summary>
        <div className="space-y-2 border-t border-[#e8edf3] px-3 py-3 text-[12px] leading-[1.5] text-[#344054]">
          <p>{isConsult ? "Analyses enregistrées dans cette consultation ; impression ou réalisation non confirmée." : entry.item.labOrder ? "Demande enregistrée ; la réalisation des analyses n’est pas confirmée." : "Ancienne demande : liste issue du résumé, détails d’origine indisponibles."}</p>
          {tests.length ? <ul className="list-disc space-y-1 pl-4">{tests.map((name, i) => <li key={`${i}-${name}`} className="break-words">{name}</li>)}</ul> : <p>Analyses non renseignées.</p>}
          {!isConsult && entry.item.labOrder && <p>{entry.item.labOrder.urgency === "urgent" ? "Urgent" : "Routine"}{entry.item.labOrder.fasting ? " · À jeun" : ""}{entry.item.labOrder.indication ? ` · ${entry.item.labOrder.indication}` : ""}</p>}
          {!reliable && <p className="text-[#805827]">Reprise indisponible : cette ancienne liste est reconstituée. Sélectionnez les analyses manuellement après vérification.</p>}
          {reliable && missing.length > 0 && <p className="break-words text-[#805827]">Reprise indisponible : analyses absentes du catalogue : {missing.join(" · ")}. Sélectionnez les analyses manuellement après vérification.</p>}
          {allowed && <><button type="button" onClick={() => {onRenew(tests); setRenewedId(key);}} className="clinical-touch min-h-[40px] rounded-full bg-[#eef2f8] px-3 text-left text-[12px] font-semibold text-[#172b4d] hover:bg-[#dfe8f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Renouveler ce bilan</button><p className="text-[#59626e]">Ajoute les analyses à la demande en cours, à vérifier avant impression.</p>{renewedId === key && <p role="status" className="font-semibold text-[#315610]">Analyses ajoutées ou déjà présentes dans la demande.</p>}</>}
        </div>
      </details></li>;
    })}</ul>}
  </aside>;
}
