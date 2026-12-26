"use client";
import { patientAgeLabel } from "@/lib/patient-age";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { useDashboard } from "@/lib/dashboard-context";
import type { PrescriptionSetup } from "@/lib/dashboard-context";
import { PRESCRIPTION_IMAGE_LAYOUT } from "@/lib/prescription-layout";
import type { Practice, Member, Patient, PatientFile } from "@/lib/mock-data";
import { padDate, padSex } from "@/lib/format";

export function LabOrderSheet({
  tests,
  anthropometry = [],
  urgency,
  fasting,
  indication,
  date,
  patient,
  doctor,
  file,
  cabinet,
  ink = "colour",
  letterhead,
  printJob,
}: {
  tests: string[];
  anthropometry?: { label: string; value: string; unit: string; date: string }[];
  urgency: "routine" | "urgent";
  fasting: boolean;
  indication: string;
  date: string;
  patient?: Patient;
  doctor?: Member;
  file?: PatientFile;
  cabinet: Practice;
  ink?: "colour" | "gray";
  letterhead: Pick<PrescriptionSetup, "headerImage" | "footerImage">;
  printJob: number;
}) {
  const [mounted, setMounted] = useState(false);
  const { dispatch } = useDashboard();
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    let outer = 0, inner = 0, timer = 0;
    const images = Array.from(document.querySelectorAll<HTMLImageElement>(".lab-order-sheet img[data-letterhead-image]"));
    void Promise.all([document.fonts?.ready ?? Promise.resolve(), ...images.map(image => image.decode())]).then(() => {
      if (cancelled) return;
      outer = requestAnimationFrame(() => { inner = requestAnimationFrame(() => {
        timer = window.setTimeout(() => { if (!cancelled) window.print(); }, 50);
      }); });
    }).catch(() => {
      if (!cancelled) dispatch({ type: "toast", persistent: true, text: "Impossible de charger les images de l’ordonnance. Vérifiez-les dans les paramètres avant d’imprimer." });
    });
    return () => { cancelled = true; cancelAnimationFrame(outer); cancelAnimationFrame(inner); clearTimeout(timer); };
  }, [mounted, printJob, letterhead.headerImage, letterhead.footerImage, dispatch]);
  if (!mounted) return null;

  const patientName = patient?.name ?? "Patient";
  const age = patient ? patientAgeLabel(patient, /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined) : "";
  const sex = padSex(file?.sex) || "—";
  const printedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00`)) ? padDate(date) : date;


  const sheet = (
    <div
      className={`print-sheet lab-order-sheet hidden bg-white text-[#141923] print:block ${ink === "gray" ? "grayscale" : ""}`}
      data-print-mode="plain"
      style={{ fontFamily: "var(--font-text), system-ui, sans-serif", printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
    >
      <style>{`@page { size: A5; margin: 0; }
        @media print {
          .lab-order-sheet { width: 148mm; }
          .lab-order-sheet table { width: ${PRESCRIPTION_IMAGE_LAYOUT.header.width}px; margin: 0 auto; border-collapse: collapse; }
          .lab-order-sheet thead { display: table-header-group; }
          .lab-order-sheet tfoot { display: table-footer-group; }
          .lab-order-sheet .lab-header-cell { height: 40mm; vertical-align: top; padding: 25px 0 0; }
          .lab-order-sheet .lab-footer-cell { height: 20mm; }
          .lab-order-sheet .lab-letterhead-header { width: ${PRESCRIPTION_IMAGE_LAYOUT.header.width}px; height: ${PRESCRIPTION_IMAGE_LAYOUT.header.height}px; object-fit: contain; }
          .lab-order-sheet .lab-letterhead-footer { position: fixed; left: 33px; bottom: 38px; width: ${PRESCRIPTION_IMAGE_LAYOUT.footer.width}px; height: ${PRESCRIPTION_IMAGE_LAYOUT.footer.height}px; object-fit: contain; }
          .lab-order-sheet li { break-inside: avoid; }
        }`}</style>
      <img data-letterhead-image="footer" className="lab-letterhead-footer" src={letterhead.footerImage} alt="" />
      <table><thead><tr><td className="lab-header-cell"><img data-letterhead-image="header" className="lab-letterhead-header" src={letterhead.headerImage} alt="" /></td></tr></thead>
      <tfoot><tr><td className="lab-footer-cell" /></tr></tfoot><tbody><tr><td>
          {/* Title */}
          <div className="mt-[10px] flex items-center justify-between">
            <p className="text-[11pt] font-bold tracking-[0.05em] text-[#141923]">
              BILAN BIOLOGIQUE
            </p>
            <div className="flex items-center gap-[6px]">
              {urgency === "urgent" && (
                <span className="rounded-full border border-[#9b1c1c] px-[7px] py-[1px] text-[7.5pt] font-bold uppercase text-destructive">
                  URGENT
                </span>
              )}
              {fasting && (
                <span className="rounded-full border border-[#1c2a44] px-[7px] py-[1px] text-[7.5pt] font-semibold text-[#1c2a44]">
                  À JEUN
                </span>
              )}
            </div>
          </div>

          {/* Patient & date */}
          <div className="mt-[7px] flex flex-wrap justify-between gap-y-[3px] border-b border-dashed border-[#c5ccd6] pb-[6px] text-[8.5pt]">
            <span>
              <strong>Patient :</strong> {patientName}
              {age ? `, ${age}` : ""} · <strong>Sexe :</strong> {sex}
            </span>
            <span>
              {cabinet.city.trim() ? `${cabinet.city.trim()}, le ` : "Date : "}{printedDate}
            </span>
          </div>

          {anthropometry.length > 0 && (
            <div className="mt-[7px] flex flex-wrap gap-x-[14px] gap-y-[3px] text-[8.5pt] text-[#3d4757]">
              {anthropometry.map((measure) => (
                <span key={measure.label}><strong>{measure.label} :</strong> {measure.value} {measure.unit} <span className="text-[7.5pt]">(saisie le {measure.date})</span></span>
              ))}
            </div>
          )}

          {/* Ordered tests */}
          <ol className="mt-[12px] flex flex-col gap-[6px] text-[9.5pt]">
            {tests.map((test, idx) => (
              <li key={test} className="font-semibold text-[#141923]">
                {idx + 1}. {test}
              </li>
            ))}
          </ol>

          {indication.trim() && (
            <div className="mt-[14px] border-t border-dashed border-[#d8dee6] pt-[7px] text-[8.5pt] text-[#3d4757]">
              <strong>Renseignements cliniques :</strong> {indication.trim()}
            </div>
          )}
      </td></tr></tbody></table>
    </div>
  );

  return createPortal(sheet, document.body);
}
