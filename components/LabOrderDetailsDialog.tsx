"use client";

import { useEffect, useState } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { fileOf, isExpressLabOrder, type Patient, type Result } from "@/lib/mock-data";
export { isExpressLabOrder } from "@/lib/mock-data";
import { LabOrderSheet } from "./LabOrderSheet";
import { Modal } from "./Modal";

export function LabOrderDetails({ result }: { result: Result }) {
  const order = result.labOrder;
  const tests = order
    ? order.tests.map((test) => test.name)
    : (result.excerpt ?? "")
        .split(",")
        .map((test) => test.trim())
        .filter(Boolean);
  return (
    <div className="space-y-5 px-5 py-5 font-text text-[12px] text-[#232c44]">
      <section>
        <h3 className="text-[13px] font-semibold uppercase tracking-wide text-[#5c6571]">
          Examens prescrits
        </h3>
        {tests.length ? (
          <ol className="mt-2 space-y-1.5">
            {tests.map((test, index) => (
              <li
                key={`${index}-${test}`}
                className="rounded-lg bg-[#f7f9fb] px-3 py-2"
              >
                <span className="mr-2 text-[#8993a1]">{index + 1}.</span>
                {test}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 text-[#59626e]">Examens non renseignés.</p>
        )}
        {!order && (
          <p className="mt-2 text-[#5c6571]">
            Ancienne ordonnance : liste reconstituée à partir du résumé. Les
            détails d’origine ne sont pas disponibles.
          </p>
        )}
        {order && (
          <div className="mt-3 flex flex-wrap gap-2">
            {order.urgency === "urgent" && (
              <span className="rounded-full bg-[#fde2e1] px-2 py-1 font-semibold text-[#9b1c1c]">
                Urgent
              </span>
            )}
            {order.fasting && (
              <span className="rounded-full bg-[#e3ecff] px-2 py-1 font-semibold text-[#1e3d8f]">
                À jeun
              </span>
            )}
          </div>
        )}
        {order?.indication.trim() && (
          <p className="mt-3">
            <strong>Renseignements cliniques :</strong> {order.indication}
          </p>
        )}
      </section>
      <section className="border-t border-[#eef1f5] pt-4">
        <h3 className="text-[13px] font-semibold uppercase tracking-wide text-[#5c6571]">
          Résultats biologiques
        </h3>
        {!result.values?.length && (
          <p className="mt-2 text-[#59626e]">
            Aucun résultat enregistré pour cette ordonnance.
          </p>
        )}
        {!!result.values?.length && (
          <div className="mt-3 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f7f9fc] px-4 py-3 sm:px-5">
              <div>
                <p className="text-[12px] font-semibold text-[#17243a]">
                  Résultats enregistrés
                </p>
                <p className="mt-1 text-[13px] text-[#788493]">
                  {result.values.length}{" "}
                  {result.values.length === 1 ? "paramètre" : "paramètres"} ·
                  Vérifiez les valeurs avec le document original
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold ${result.status === "reviewed" ? "bg-[#eaf5ed] text-[#287347]" : "bg-[#fff4df] text-[#8a5b10]"}`}
              >
                <span
                  aria-hidden="true"
                  className={`size-1.5 rounded-full ${result.status === "reviewed" ? "bg-[#35a268]" : "bg-[#d99a28]"}`}
                />
                {result.status === "reviewed"
                  ? "Validés par le médecin"
                  : "À vérifier"}
              </span>
            </div>
            <ul
              aria-label="Résultats biologiques et valeurs de référence"
              className="grid grid-cols-2 gap-x-4 gap-y-5 border-t border-[#e9eef4] px-4 py-4 sm:grid-cols-3 sm:gap-x-6 sm:px-5 sm:py-5"
            >
              {result.values.map((value, index) => (
                <li key={`${value.label}-${index}`} className="min-w-0">
                  <p className="break-words text-[12px] font-semibold uppercase leading-[1.35] tracking-[0.05em] text-[#8994a3]">
                    {value.label}
                  </p>
                  <p
                    className={`mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 break-words text-[12px] font-semibold leading-[1.35] tabular-nums ${value.flag ? "text-[#b43a2c]" : "text-[#14243b]"}`}
                  >
                    <span>{value.value}</span>
                    {value.flag && (
                      <span className="text-[12px] font-semibold uppercase tracking-wide">
                        {value.flag === "high" ? "Élevé" : "Bas"}
                      </span>
                    )}
                  </p>
                  <p className="mt-1 break-words text-[13px] leading-[1.35] text-[#8994a3]">
                    {value.range
                      ? `Réf. ${value.range}`
                      : "Référence non renseignée"}
                  </p>
                </li>
              ))}
            </ul>
            <p className="border-t border-[#edf1f5] bg-[#fbfcfd] px-4 py-2.5 text-[13px] leading-relaxed text-[#788493] sm:px-5">
              Les indicateurs affichés sont ceux enregistrés ; l’absence
              d’indicateur ne signifie pas que le résultat est normal.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export function LabOrderDetailsDialog({
  result,
  patient,
  onClose,
  onReview,
}: {
  result: Result | null;
  patient: Patient;
  onClose: () => void;
  onReview?: (id: string) => void;
}) {
  const { state, can } = useDashboard();
  const [printJob, setPrintJob] = useState(0);
  useEffect(() => {
    if (!result) setPrintJob(0);
  }, [result]);
  const order = result?.labOrder;
  const doctor =
    order && state.members.find((member) => member.id === order.doctorId);
  const hasResults = !!result?.values?.length;
  return (
    <>
      <Modal
        open={!!result}
        onClose={onClose}
        labelledBy="lab-order-details-title"
        title="ordonnance de bilan biologique"
        subtitle={
          result
            ? `${patient.name} · ${patient.mrn} · ${result.date} ${result.time} · ${result.author}`
            : ""
        }
        wide
        fullScreenMobile
        footer={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Fermer</button>
            {result && can("results.sign") && onReview && <button type="button" onClick={() => onReview(result.id)} className="clinical-touch min-h-[40px] rounded-full bg-[#eef2f7] px-4 text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Vérifier les résultats</button>}
            {order && doctor && <button type="button" onClick={() => setPrintJob(job => job + 1)} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Imprimer le bilan</button>}
          </div>
        }
      >
        {result && (
          <>
            <div className="px-5 pt-4 text-[11px] font-semibold text-[#77500a]">
              Prescrit ·{" "}
              {hasResults ? "résultats enregistrés" : "résultats en attente"}
            </div>
            <LabOrderDetails result={result} />
          </>
        )}
      </Modal>
      {printJob > 0 && order && doctor && result && (
        <LabOrderSheet
          tests={order.tests.map((test) => test.name)}
          urgency={order.urgency}
          fasting={order.fasting}
          indication={order.indication}
          date={result.date}
          patient={patient}
          doctor={doctor}
          file={fileOf(patient)}
          cabinet={state.cabinet}
          ink={state.prescription.ink}
          letterhead={state.prescription}
          printJob={printJob}
        />
      )}
    </>
  );
}
