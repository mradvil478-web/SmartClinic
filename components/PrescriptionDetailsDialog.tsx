"use client";
import { PrescriptionHistoryLines } from "./PrescriptionHistoryLines";

import type { Consult } from "@/lib/dashboard-context";
import type { Result } from "@/lib/mock-data";
import { Modal } from "./Modal";

export function PrescriptionDetailsDialog({ result, consult, patientName, doctorName, onClose, onOpenConsult }: {
  result?: Result;
  consult?: Consult;
  patientName: string;
  doctorName: string;
  onClose: () => void;
  onOpenConsult?: () => void;
}) {
  const date = result?.date ?? consult?.date;
  const time = result?.time ?? consult?.time;
  const dateLabel = date ? new Date(`${date}T00:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "Date non renseignée";
  const lines = result ? (result.medications ?? []).map(item => ({
    name: item.medicineName || [item.drug, item.strength !== "—" ? item.strength : ""].filter(Boolean).join(" "),
    medicineId: item.medicineId,
    posology: item.directions,
    quantity: item.duration,
  })) : (consult?.meds ?? []);

  return (
    <Modal open touchClose onClose={onClose} labelledBy="prescription-details-title" title="Détails de l’ordonnance"
      subtitle={`${dateLabel}${time ? ` · ${time}` : ""} · ${doctorName || "Auteur non renseigné"}`}
      footer={<div className="flex w-full flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Fermer</button>
        {onOpenConsult && <button type="button" onClick={onOpenConsult} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Ouvrir la consultation</button>}
      </div>}>
      <div className="space-y-4 px-5 py-4 text-[#232c44]">
        <div className="break-words text-[13px] leading-[1.5]"><p><strong>Patient :</strong> {patientName}</p>{result?.title && <p className="mt-1"><strong>Document :</strong> {result.title}</p>}</div>
        {result && <p className="rounded-lg bg-[#f7f9fb] p-3 text-[13px] leading-[1.5]">Consultation d’origine non renseignée pour ce document.</p>}
        {consult && <p className="rounded-lg bg-[#f7f9fb] p-3 text-[13px] leading-[1.5]">Saisie enregistrée dans la consultation de la session ; le dossier médical n’a pas été mis à jour.</p>}
        <section aria-labelledby="prescription-medicines-title">
          <h3 id="prescription-medicines-title" className="text-[13px] font-semibold">Médicaments</h3>
          {lines.length ? (
            <div className="mt-2 rounded-lg bg-[#f7f9fb] p-3 text-[13px] leading-[1.5]"><PrescriptionHistoryLines lines={lines} /></div>
          ) : <p className="mt-2 text-[13px] leading-[1.5]">Aucun détail de médicament n’est enregistré pour ce document.</p>}
        </section>
        {consult?.prescriptionInstructions && <section><h3 className="text-[13px] font-semibold">Consignes de la consultation</h3><p className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-[1.5]">{consult.prescriptionInstructions}</p><p className="mt-1 text-[12px] text-[#5c6571]">Non incluses sur l’ordonnance imprimée.</p></section>}
        {result?.excerpt && <section><h3 className="text-[13px] font-semibold">Consignes enregistrées</h3><p className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-[1.5]">{result.excerpt}</p></section>}
      </div>
    </Modal>
  );
}
