"use client";
import { isActiveClinicalStatus } from "@/lib/pathology-status";
import { PathologyChip } from "./PathologyChip";


import { useId, useState } from "react";
import { ALLERGEN_KIND } from "@/lib/dashboard-context";
import {
  allergiesOf,
  fileOf,
  type Patient,
  type Pathology,
} from "@/lib/mock-data";

/** Conservative status for the context strip: ambiguous histories are not labelled active. */
export function contextPathologyStatus(
  pathology: Pathology,
): "active" | "cured" | "unknown" {
  let status: "active" | "cured" | "unknown" = "unknown";
  let lastTime = "";
  let explicit = false;
  for (const event of pathology.events) {
    const when = `${event.date} ${event.time || "00:00"}`;
    if (
      !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(when) ||
      (lastTime && when < lastTime)
    )
      return "unknown";
    lastTime = when;
    if (event.kind === "diagnosed" || event.kind === "reactivated")
      { status = "active"; explicit = false; }
    else if (event.kind === "cured") { status = "cured"; explicit = false; }
    else if (event.kind === "status-changed") { status = event.clinicalStatus === "unknown" || !event.clinicalStatus ? "unknown" : isActiveClinicalStatus(event.clinicalStatus) ? "active" : "cured"; explicit = true; }
    else if (event.kind === "treated" && !explicit && status !== "active")
      status = "unknown";
  }
  return status;
}

function PathologyChips({
  items,
  label,
  hideLabel = false,
}: {
  items: Pathology[];
  label: string;
  hideLabel?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const shown = expanded ? items : items.slice(0, 3);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-[5px]">
      <span className={`${hideLabel ? "sr-only" : "font-text text-[12px] font-semibold uppercase tracking-[0.05em] text-[#59626e]"}`}>
        {label}
      </span>
      {items.length ? (
        <>
          <ul id={id} className="flex min-w-0 flex-wrap items-center gap-[4px]">
            {shown.map((item) => (
              <PathologyChip key={item.id}>{item.name}</PathologyChip>
            ))}
          </ul>
          {items.length > 3 && (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={id}
              onClick={() => setExpanded((prev) => !prev)}
              className="rounded-full px-[7px] py-[4px] text-[12px] font-semibold text-[#315880] underline underline-offset-2 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {expanded ? "Afficher moins" : `+${items.length - 3} autres`}
            </button>
          )}
        </>
      ) : (
        <span className="font-text text-[12px] text-[#5c6571]">
          Aucun renseignement
        </span>
      )}
    </div>
  );
}

export function PatientClinicalContext({
  patient,
  facts = [],
  inline = false,
  header,
  hideLabels = false,
  hideEmptyAllergies = false,
  hideTooltips = false,
  compactHeader = false,
}: {
  patient: Patient;
  facts?: string[];
  inline?: boolean;
  header?: React.ReactNode;
  /** Visually omit group labels while retaining them for assistive technology. */
  hideLabels?: boolean;
  hideEmptyAllergies?: boolean;
  hideTooltips?: boolean;
  /** One-row consultation toolbar: preserve allergy alerts and disclose diagnoses on demand. */
  compactHeader?: boolean;
}) {
  const file = fileOf(patient);
  const allergies = allergiesOf(file.allergies);
  const pathologies = file.pathologies ?? [];
  const active = pathologies.filter(
    (item) => contextPathologyStatus(item) === "active",
  );
  const unknown = pathologies.filter(
    (item) => contextPathologyStatus(item) === "unknown",
  );
  return (
    <section
      aria-label={`Contexte clinique de ${patient.name}`}
      className={`flex min-w-0 ${compactHeader ? "shrink-0 flex-nowrap items-center gap-[5px]" : "flex-wrap items-center gap-x-4 gap-y-2"} ${inline ? "" : `rounded-[9px] px-[10px] py-[9px] ring-1 ${allergies.length ? "bg-[#fdf6f5] ring-[#f2d8d4]" : "bg-[#f7f9fb] ring-[#eef2f7]"}`}`}
    >
      {header && (
        <div className="min-w-0 basis-full border-b border-[#e4e9f0] pb-[9px]">
          {header}
        </div>
      )}
      {(!hideEmptyAllergies || allergies.length > 0) && <div className="flex min-w-0 flex-wrap items-center gap-[5px]">
        <span className={`${hideLabels ? "sr-only" : "font-text text-[12px] font-semibold uppercase tracking-[0.05em] text-[#9b1c1c]"}`}>
          Allergies
        </span>
        {allergies.length ? (
          <ul className={`flex min-w-0 gap-[4px] ${compactHeader ? "flex-nowrap" : "flex-wrap"}`}>
            {allergies.map((allergy) => (
              <li
                key={allergy.id}
                aria-label={`${allergy.name} · ${ALLERGEN_KIND[allergy.kind].label}`}
                title={`${allergy.name} · ${ALLERGEN_KIND[allergy.kind].label}`}
                className={`${compactHeader ? "max-w-[148px] shrink-0 truncate whitespace-nowrap px-[7px] py-[4px]" : "max-w-full break-words px-[8px] py-[4px]"} rounded-full font-text text-[12px] font-semibold leading-[1.35] ${ALLERGEN_KIND[allergy.kind].className}`}
              >
                <span>{allergy.name} · {ALLERGEN_KIND[allergy.kind].label}</span>
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-[12px] text-[#5c6571]">{patient.allergyAssessment?.status === 'none-known' ? 'Aucune allergie ni intolérance connue, déclaré' : patient.allergyAssessment?.status === 'unable' ? 'Impossible à déterminer' : 'Non renseigné'}</span>
        )}
      </div>}
      {compactHeader && pathologies.length > 0 && <details className="group relative shrink-0">
        <summary aria-label={`Afficher les ${pathologies.length} pathologies du dossier`} className="clinical-touch flex min-h-[34px] cursor-pointer list-none items-center gap-[5px] rounded-full bg-[#fff3df] px-[9px] py-[5px] text-[11px] font-semibold text-[#77480a] ring-1 ring-inset ring-[#f0dfc3] marker:hidden hover:bg-[#ffebcf] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] [&::-webkit-details-marker]:hidden">
          Pathologies · {pathologies.length}
        </summary>
        <div className="absolute right-0 top-full z-50 mt-2 min-w-[240px] max-w-[min(320px,85vw)] rounded-[10px] border border-[#e4e9f0] bg-white p-3 shadow-[0_8px_24px_rgba(27,39,58,0.16)]">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#59626e]">Contexte clinique</p>
          <ul className="flex flex-col gap-1.5">{pathologies.map(item => <li key={item.id} className="flex items-center justify-between gap-3 text-[12px] text-[#344054]"><span className="min-w-0 truncate">{item.name}</span><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${contextPathologyStatus(item) === "active" ? "bg-lime text-[#315610]" : contextPathologyStatus(item) === "unknown" ? "bg-[#fff1d6] text-[#77480a]" : "bg-[#e6eaf0] text-[#3f4652]"}`}>{contextPathologyStatus(item) === "active" ? "Active" : contextPathologyStatus(item) === "unknown" ? "À vérifier" : "Résolue"}</span></li>)}</ul>
        </div>
      </details>}
      {!compactHeader && active.length > 0 && <PathologyChips
        key={`active-${patient.id}`}
        label="Pathologies actives"
        items={active}
        hideLabel={hideLabels}
      />}
      {!compactHeader && unknown.length > 0 && (
        <PathologyChips
          key={`unknown-${patient.id}`}
          label="Statut non précisé"
          items={unknown}
          hideLabel={hideLabels}
        />
      )}
      {facts.length > 0 && (
        <span className="ml-auto font-text text-[12px] text-[#5c6571]">
          {facts.join(" · ")}
        </span>
      )}
    </section>
  );
}
