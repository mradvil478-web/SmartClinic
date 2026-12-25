"use client";

import { useDashboard } from "@/lib/dashboard-context";
import { labResultsAwaited, type Result } from "@/lib/mock-data";
import { DOCUMENT_KIND, DOCUMENT_STATUS } from "@/lib/ui-status";
import { Modal } from "./Modal";
import { StatusBadge } from "./StatusBadge";

/** Résultat clinique du dossier, sans dépôt de pièces ni données initiales. */
export function PatientDocumentDialog({ result, onClose, onReview }: { result: Result | null; onClose: () => void; onReview: (id: string) => void }) {
  const { dispatch, can } = useDashboard();
  if (!result) return null;
  const maySign = can("results.sign");
  const status = DOCUMENT_STATUS[result.status];
  const kind = DOCUMENT_KIND[result.kind];
  return <Modal open onClose={onClose} labelledBy="patient-document-title" title={result.title} subtitle={`${result.patient} · ${result.date.split("-").reverse().join("/")} à ${result.time} · ${result.author || "Auteur non renseigné"}`} footer={<div className="ml-auto flex w-full flex-col gap-2 sm:w-auto sm:flex-row"><button type="button" onClick={onClose} className="clinical-touch min-h-[42px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#34415a] hover:bg-[#e6ebf2]">Fermer</button>{maySign && result.status !== "reviewed" && !labResultsAwaited(result) && <button type="button" onClick={() => dispatch({ type: "reviewResult", id: result.id })} className="clinical-touch min-h-[42px] rounded-full bg-[#eef2f7] px-4 text-[13px] font-semibold text-[#34415a] hover:bg-[#e6ebf2]">Marquer comme consulté</button>}{result.kind === "lab" && maySign && <button type="button" onClick={() => onReview(result.id)} className="clinical-touch min-h-[42px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white hover:brightness-125">Vérifier les résultats</button>}</div>}>
    <div className="space-y-4 px-5 py-4 text-[13px] leading-[1.5] text-[#344054]">
      <div className="flex flex-wrap gap-2"><StatusBadge tone={kind.tone}>{kind.label}</StatusBadge><StatusBadge tone={status.tone}>{status.label}</StatusBadge></div>
      {result.impression && <section><h3 className="font-semibold text-[#152238]">Conclusion</h3><p className="mt-1 whitespace-pre-wrap break-words">{result.impression}</p></section>}
      {result.excerpt && <section><h3 className="font-semibold text-[#152238]">Compte rendu</h3><p className="mt-1 whitespace-pre-wrap break-words">{result.excerpt}</p></section>}
      {result.values?.length ? <section><h3 className="font-semibold text-[#152238]">Résultats biologiques</h3><ul className="mt-2 grid gap-2 sm:grid-cols-2">{result.values.map((value, index) => <li key={`${value.label}-${index}`} className="rounded-lg bg-[#f7f9fb] px-3 py-2"><p className="font-semibold">{value.label} : {value.value}</p>{value.range && <p className="text-[12px] text-[#59626e]">Référence : {value.range}</p>}{value.flag && <p className="text-[12px] font-semibold text-[#9b1c1c]">{value.flag === "high" ? "Élevé" : "Bas"}</p>}</li>)}</ul></section> : null}
    </div>
  </Modal>;
}
