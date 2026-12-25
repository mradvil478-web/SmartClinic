"use client";
import { X } from "lucide-react";
import { ChevronDown } from "lucide-react";
import { SearchSelect } from "./SearchSelect";
import { prescriptionMedicineDisplayName } from "@/lib/medicine-display";
import { memberDisplayName } from "@/lib/member-display";
import { patientAgeLabel, patientAgeYears, adultReferenceEligible, recordedLocalDay } from "@/lib/patient-age";
import { Stethoscope, FileText, FlaskConical, ReceiptText, ArrowLeft, Clock, Check, Pause } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";
import { ConsultationLabComparisons, emptyLabComparisonDraft } from "./ConsultationLabComparisons";
import { ConsultationHistoryPanel } from "./ConsultationHistoryPanel";
import { PrescriptionHistoryLines } from "./PrescriptionHistoryLines";
import { ConsultationPrescriptionPanel } from "./ConsultationPrescriptionPanel";
import { SearchableSelect } from "./SearchableSelect";
import { diagnosisDisplayLabel } from "@/lib/diagnosis-display";
import { diagnosisOptions } from "@/lib/clinical-catalog";


import { PatientAvatar } from "./PatientAvatar";

/* The window a consultation opens in. It takes the section the record stands in, and keeps a link
   back to it, so the dossier is one press away while the patient is in. The first tab is the visit
   itself — the reason, the clinical examination, the diagnoses, the vitals — and the ＋ beside it
   opens the things a doctor adds while they work: a prescription and lab tests. Each one
   becomes a tab of its own. */
import { useEffect, useId, useMemo, useRef, useState } from "react";

import type { Consult } from "@/lib/dashboard-context";
import {
  CHRONIC_KIND,
  useDashboard,
  type ConsultTab,
} from "@/lib/dashboard-context";
import { prescriptionNumber, shortDay } from "@/lib/format";
import { examStarters } from "@/lib/exam-models";
import {
  consultBook,
  diagnosisLabel,
  habitsFor,
  suggestDose,
  type DoseSubject,
  type LearningCase,
} from "@/lib/learning";
import {
  CONTAINERS,
  DIAGNOSES,
  PAST_PRESCRIPTIONS,
  SEED_MEDICINES,
  SOUCHES,
  clockOf,
  fileOf,
  latestOf,
  minutesOf,
  patientFiles,
  runningOf,
  supplyLabel,
  type PastPrescription,
} from "@/lib/mock-data";
import {
  LEVEL_CLASS,
  NO_VITALS,
  VITAL_FIELDS,
  DEFAULT_VITAL_KEYS,
  judgeBmi,
  tally as tallyVitals,
  type VitalLevel,
} from "@/lib/vitals";
import { PrescriptionSheet } from "./PrescriptionSheet";
import { PrescriptionTemplates } from "./PrescriptionTemplates";
import { LabTestsPanel } from "./LabTestsPanel";
import { LabOrderSheet } from "./LabOrderSheet";
import { PatientClinicalContext } from "./PatientClinicalContext";
import { Modal } from "./Modal";
import { ConsultationBilling } from "./ConsultationBilling";
import { EditConsultationReason } from "./EditConsultationReason";

/** The tabs of a visit, in the order a visit is written. */
const TABS: { id: "consultation" | ConsultTab | "billing"; label: string }[] = [
  { id: "consultation", label: "Consultation" },
  { id: "prescription", label: "Ordonnance" },
  { id: "labs", label: "Biologie" },
  { id: "billing", label: "Facturation" },
];
const COMPACT_TAB_LABEL: Record<(typeof TABS)[number]["id"], string> = {
  consultation: "Consult.",
  prescription: "Ordo",
  labs: "Bio",
  billing: "Fact.",
};


function ConsultationTabIcon({ id }: { id: (typeof TABS)[number]["id"] }) {
  const Icon = { consultation: Stethoscope, prescription: FileText, labs: FlaskConical, billing: ReceiptText }[id];
  return <Icon aria-hidden="true" className="size-[14px] shrink-0" strokeWidth={1.75} />;
}

/* the visit's eight: the four the desk takes, then the four that say how the patient
   is doing — how well the blood is carrying oxygen, how fast they are breathing, the build the
   weight means something against, and the sugar */
const VITALS = VITAL_FIELDS;

const FIELD =
  "h-[40px] w-full rounded-[7px] bg-white px-[9px] font-text text-[14px] font-medium leading-none tracking-[-0.01em] text-[#232c44] border border-[#75808f] transition-[border-color,box-shadow] placeholder:text-[#b3b9c2] focus:outline-none focus:border-[#232c44] focus:ring-2 focus:ring-[#232c44]";

/* the same field with no ink of its own: a vital wears the colour of its reading */
const VITAL_FIELD =
  "h-[40px] w-full rounded-[7px] border border-[#75808f] px-[9px] font-text text-[14px] font-medium leading-none tracking-[-0.01em] transition-[border-color,box-shadow] placeholder:text-[#b3b9c2] focus:outline-none focus:border-[#232c44] focus:ring-2 focus:ring-[#232c44]";

const CARD = "rounded-[10px] bg-[#f7f9fb] px-[14px] py-[12px]";

/** The window's colours for a reading: the field it sits in, the word after the label, the dot
    beside it. Only where a reading leaves its range does the window raise its voice. */

const HEADING =
  "font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]";

/** A native select wearing the window's field: the list is the browser's, the shell is ours. */
function Pick({
  label,
  value,
  onChange,
  width,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  width?: string;
  children: React.ReactNode;
}) {
  return (
    <span className={`relative block ${width ?? ""}`}>
      <SearchSelect
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${FIELD} cursor-pointer appearance-none pr-[22px]`}
      >
        {children}
      </SearchSelect>
    </span>
  );
}

/** Diagnostics sélectionnés avec recherche par libellé ou code. */
function Diagnoses({ consult, onToggle }: { consult: Consult; onToggle: (code: string) => void }) {
  const { state } = useDashboard();
  const doctor = state.members.find(member => member.id === consult.doctorId);
  const options = diagnosisOptions(doctor?.unit, state.doctorLists[consult.doctorId]?.diagnoses ?? []).map(option => ({ ...option, meta: DIAGNOSES.find(item => item.code === option.id)?.group }));
  return <div className={`${CARD} flex min-h-[132px] shrink-0 flex-col`}>
    <div className="flex flex-wrap items-baseline gap-[6px]"><p className={HEADING}>Diagnostic</p><span className="ml-auto text-[12px] text-[#5c6571]">{consult.diagnoses.length === 0 ? "Aucun pour le moment" : `${consult.diagnoses.length} ${consult.diagnoses.length === 1 ? "diagnostic" : "diagnostics"}`}</span></div>
    <div className="mt-[7px]"><SearchableSelect id="consultation-diagnosis" label="Rechercher un diagnostic" placeholder="Rechercher un diagnostic…" options={options} selected={consult.diagnoses} onSelect={onToggle} keepOpen /></div>
    <p className="mt-[6px] text-[12px] leading-[1.45] text-[#5c6571]">Catalogue importé : recherchez par libellé ou synonyme et vérifiez le diagnostic avant sélection.</p>
    <ul className="scroll-thin mt-[6px] flex min-h-0 flex-1 flex-col gap-[4px] overflow-y-auto">
      {consult.diagnoses.length === 0 && <li className="rounded-[7px] bg-white px-[10px] py-[10px] text-[12px] leading-[1.4] text-[#5c6571] ring-1 ring-inset ring-[#e4e9f0]">Aucun diagnostic pour le moment — recherchez un diagnostic ci-dessus.</li>}
      {consult.diagnoses.map(code => { const item = DIAGNOSES.find(entry => entry.code === code); const label = diagnosisDisplayLabel(code); return <li key={code} className="flex shrink-0 items-center gap-[8px] rounded-[7px] bg-white px-[9px] py-[6px] ring-1 ring-inset ring-[#dfe6f2]"><span className="min-w-0 flex-1"><span className="block break-words text-[13px] font-semibold leading-[1.35] text-[#050515]">{label}</span>{item?.group && <span className="mt-[3px] block break-words text-[12px] leading-[1.4] text-[#5c6571]">{item.group}</span>}</span><button type="button" onClick={() => onToggle(code)} aria-label={`Retirer le diagnostic ${label}`} className="clinical-touch grid min-h-[40px] min-w-[40px] shrink-0 place-items-center rounded-full text-[18px] text-[#5c6571] hover:bg-[#eef1f5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"><X aria-hidden="true" className="size-[14px]" /></button></li>})}
    </ul>
  </div>;
}

/** The prescriptions the patient already had, newest first: the day, the doctor, the lines as they
    were printed — and a Renew that puts an old prescription back on this one. */
function Prescriptions({
  patientId,
  consultId,
}: {
  patientId: string;
  consultId: string;
}) {
  const { state, dispatch } = useDashboard();
  const [openId, setOpenId] = useState<string | null>(null);
  const past = PAST_PRESCRIPTIONS[patientId] ?? [];

  /* Traitement patient, distinct d’une ordonnance de consultation. */
  const treatment = state.treatments
    .filter((item) => item.patientId === patientId)
    .sort((a, b) =>
      `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`),
    )[0];
  const running = treatment ? runningOf(treatment) : [];
  /* the day it last moved, the way the record dates the treatment: the start is on the sub-line */
  const chronicDay = treatment
    ? `${shortDay(latestOf(treatment).date)} ${latestOf(treatment).date.slice(0, 4)}`
    : "";
  const chronic: Omit<PastPrescription, "consultId"> | null = treatment
    ? {
        date: chronicDay,
        doctorId: latestOf(treatment).doctorId,
        lines: running.map((event) => ({
          name: event.name,
          medicineId: event.medicineId,
          posology: event.posology,
          quantity: event.duration,
        })),
      }
    : null;
  const chronicOpen = openId === "chronic";
  const lastActions = treatment
    ? [...treatment.events].reverse().slice(0, 4)
    : [];

  const renew = (item: Pick<PastPrescription, "lines">) => {
    for (const line of item.lines) {
      dispatch({
        type: "medAdd",
        id: consultId,
        med: {
          medicineId:
            line.medicineId ?? SEED_MEDICINES.find((seed) => seed.name === line.name)?.id ?? "",
          name: line.name,
          posology: line.posology,
          quantity: line.quantity,
        },
      });
    }
    dispatch({
      type: "toast",
      text: `${item.lines.length} ${
        item.lines.length === 1 ? "médicament" : "médicaments"
      } réintégré${item.lines.length === 1 ? "" : "s"} à l’ordonnance`,
    });
  };

  return (
    <div className={`${CARD} flex min-h-0 shrink-0 flex-col`}>
      <div className="flex flex-wrap items-baseline gap-[6px]">
        <p className={HEADING}>Traitement patient et ordonnances précédentes</p>
        <span className="ml-auto font-text text-[12px] leading-none text-[#5c6571]">
          {past.length === 0
            ? "Aucune ordonnance"
            : `${past.length} ordonnance${past.length === 1 ? "" : "s"} enregistrée${past.length === 1 ? "" : "s"}`}
        </span>
      </div>

      <ul className="no-scrollbar mt-[8px] flex max-h-[260px] flex-initial flex-col gap-[5px] overflow-y-auto md:max-h-none md:min-h-0 md:flex-1">
        {past.length === 0 && (
          <li className="rounded-[7px] bg-white px-[10px] py-[10px] font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571] ring-inset ring-1 ring-[#e4e9f0]">
            Aucune ordonnance antérieure enregistrée.
          </li>
        )}

        {/* Aperçu du traitement patient ; ce n’est pas une ordonnance. */}
        {chronic && treatment && (
          <li className="shrink-0">
            <button
              type="button"
              onClick={() => setOpenId(chronicOpen ? null : "chronic")}
              aria-expanded={chronicOpen}
              aria-label={`${chronicOpen ? "Fermer" : "Ouvrir"} le traitement chronique du ${chronic.date}`}
              className="w-full cursor-pointer rounded-[7px] bg-[#f7f9ff] px-[9px] py-[7px] text-left ring-inset ring-1 ring-[#d3dcee] transition-colors hover:ring-[#b9c7e0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
            >
              <span className="flex items-center gap-[5px]">
                <span className="flex size-[14px] shrink-0 items-center justify-center rounded-[4px] bg-[#e3ecff] font-text text-[7px] font-bold uppercase leading-none tracking-[0.02em] text-[#1e3d8f]">
                  Rx
                </span>
                <span className="min-w-0 flex-1 truncate font-text text-[13px] font-semibold leading-none tracking-[-0.01em] text-[#232c44]">
                  Traitement chronique · dossier patient
                </span>
                <span className="shrink-0 font-text text-[12px] leading-none tabular-nums text-[#5c6571]">
                  {chronic.date}
                </span>
                <ChevronDown aria-hidden="true" className={`size-[12px] shrink-0 text-[#5c6571] transition-transform ${chronicOpen ? "rotate-180" : ""}`} />
              </span>
              <span className="mt-[4px] flex items-center gap-[4px] truncate font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                {(() => {
                  const doctor = state.members.find(
                    (member) => member.id === chronic.doctorId,
                  );
                  return doctor
                    ? memberDisplayName(doctor, state.signedInId)
                    : "Médecin non attribué";
                })()}
                {` · ${
                  running.length === 0
                    ? "Aucun médicament en cours"
                    : `${running.length} ${running.length === 1 ? "médicament" : "médicaments"} en cours`
                } · depuis le ${shortDay(treatment.date)}`}
              </span>
            </button>

            {chronicOpen && (
              <div className="mt-[4px] rounded-[7px] bg-white px-[9px] py-[7px] ring-inset ring-1 ring-[#e4e9f0]">
                {running.length > 0 ? (
                  <ul className="flex flex-col gap-[6px]">
                    {running.map((line, index) => (
                      <li key={prescriptionMedicineDisplayName(line.name, line.medicineId)}>
                        <div className="flex items-baseline gap-[4px]">
                          <span className="w-[11px] shrink-0 font-text text-[12px] font-semibold leading-none tabular-nums tracking-[-0.02em] text-[#5c6571]">
                            {index + 1}.
                          </span>
                          <span className="min-w-0 truncate font-text text-[12px] font-semibold leading-none tracking-[-0.02em] text-[#050515]">
                            {prescriptionMedicineDisplayName(line.name, line.medicineId)}
                          </span>
                          <span
                            aria-hidden="true"
                            className="mx-[3px] min-w-[8px] flex-1 border-b border-dotted border-[#c9d1de]"
                          />
                          <span className="shrink-0 font-text text-[12px] font-semibold leading-none tabular-nums tracking-[-0.01em] text-[#232c44]">
                            {line.duration}
                          </span>
                        </div>
                        {line.posology && (
                          <div className="mt-[4px] pl-[15px] font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                            {line.posology}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
                    Tous les médicaments de ce traitement ont été arrêtés — aucun ne peut être renouvelé.
                  </p>
                )}

                {/* what has been done to it, newest first */}
                <div className="mt-[7px] border-t border-dashed border-[#e4e9f0] pt-[6px]">
                  <p className="font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]">
                    Dernières actions
                    <span className="ml-[4px] font-normal normal-case tracking-[-0.01em]">
                      {treatment.events.length} dans l’historique
                    </span>
                  </p>
                  <ul className="mt-[5px] flex flex-col gap-[3px]">
                    {lastActions.map((event) => (
                      <li
                        key={event.id}
                        className="flex items-baseline gap-[4px] font-text text-[12px] leading-none tracking-[-0.01em]"
                      >
                        <span className="shrink-0 tabular-nums text-[#5c6571]">
                          {shortDay(event.date)} {event.time}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-[5px] py-[2px] text-[7.5px] font-semibold leading-none ${CHRONIC_KIND[event.kind].className}`}
                        >
                          {CHRONIC_KIND[event.kind].label}
                        </span>
                        <span className="min-w-0 truncate font-medium text-[#5c626b]">
                          {prescriptionMedicineDisplayName(event.name, event.medicineId)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {running.length > 0 && (
                  <button
                    type="button"
                    onClick={() => renew(chronic)}
                    aria-label={`Renouveler les ${running.length} médicaments du traitement chronique`}
                    className="mt-[7px] w-full cursor-pointer rounded-full bg-[#f1f4f8] py-[5px] font-text text-[12px] font-semibold leading-none text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                  >
                    Renouveler les {running.length} médicaments
                  </button>
                )}
              </div>
            )}
          </li>
        )}

        {past.map((item, index) => {
          const id = `${item.date}-${index}`;
          const open = openId === id;
          const doctor = state.members.find(
            (member) => member.id === item.doctorId,
          );
          return (
            <li key={id} className="shrink-0">
              <button
                type="button"
                onClick={() => setOpenId(open ? null : id)}
                aria-expanded={open}
                aria-label={`${open ? "Fermer" : "Ouvrir"} l’ordonnance fictive de la consultation du ${item.date}`}
                className="w-full cursor-pointer rounded-[7px] bg-white px-[9px] py-[7px] text-left ring-inset ring-1 ring-[#dfe6f2] transition-colors hover:ring-[#c7d3e6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
              >
                <span className="flex items-center gap-[6px]">
                  <span className="min-w-0 flex-1 truncate font-text text-[13px] font-semibold leading-none tracking-[-0.01em] text-[#232c44]">
                    {item.lines[0] ? prescriptionMedicineDisplayName(item.lines[0].name, item.lines[0].medicineId) : "Ordonnance"}
                    {item.lines.length > 1 ? ` +${item.lines.length - 1}` : ""}
                  </span>
                  <span className="shrink-0 font-text text-[12px] leading-none tabular-nums text-[#5c6571]">
                    {item.date}
                  </span>
                  <ChevronDown aria-hidden="true" className={`size-[12px] shrink-0 text-[#5c6571] transition-transform ${open ? "rotate-180" : ""}`} />
                </span>
                <span className="mt-[4px] flex items-center gap-[4px] truncate font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                  {doctor
                    ? memberDisplayName(doctor, state.signedInId)
                    : "Médecin non attribué"}
                  {` · Consultation fictive associée · ${item.lines.length} ${
                    item.lines.length === 1 ? "médicament" : "médicaments"
                  }`}
                </span>
              </button>

              {open && (
                <div className="mt-[4px] rounded-[7px] bg-white px-[9px] py-[7px] ring-inset ring-1 ring-[#e4e9f0]">
                  <div className="font-text text-[12px] leading-[1.4] text-[#232c44]"><PrescriptionHistoryLines lines={item.lines} label="Médicaments de l’ordonnance fictive" /></div>
                  <button
                    type="button"
                    onClick={() => renew(item)}
                    aria-label={`Renouveler l’ordonnance du ${item.date}`}
                    className="mt-[7px] w-full cursor-pointer rounded-full bg-[#f1f4f8] py-[5px] font-text text-[12px] font-semibold leading-none text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                  >
                    Renouveler cette ordonnance
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ConsultationWindow() {
  const { state, dispatch, can } = useDashboard();
  const reduceMotion = useSafeReducedMotion();
  const consult = state.consults.find((item) => item.id === state.consultId);
  const readOnly = !can("records.edit") || (!!consult && (consult.doctorId !== state.signedInId || !!consult.finishedAt));
  const patient = consult
    ? state.patients.find((item) => item.id === consult.patientId)
    : undefined;
  const doctor = consult
    ? state.members.find((member) => member.id === consult.doctorId)
    : undefined;
  const setup = state.prescription;
  /* weight and height, read together: the pad's own units, a comma or a point either way */
  const bmi = (() => {
    const number = (value: string) => Number(value.replace(",", "."));
    const weight = number(consult?.vitals.weight ?? "");
    const height = number(consult?.vitals.height ?? "") / 100;
    if (!weight || !height || !Number.isFinite(weight / height ** 2)) return "";
    const value = weight / height ** 2;
    return value > 0 ? value.toFixed(1) : "";
  })();

  /* how many of the eight are filled at all: an empty sheet is not "all in range" */
  const visibleVitals = VITALS.filter(
    (vital) =>
      (
        state.doctorVitals[consult?.doctorId ?? ""] ?? DEFAULT_VITAL_KEYS
      ).includes(vital.key) ||
      Boolean((consult?.vitals[vital.key] ?? "").trim()),
  );

  const takenVitals = VITALS.filter((vital) =>
    (consult?.vitals[vital.key] ?? "").trim(),
  ).length;

  /* the visit's vitals against the ranges an adult is expected in: the field, the words under
     them, and the worst of them for the card's own dot */
  const copiedPreconsult = Boolean(consult?.vitalsFromPreconsult || consult?.vitalsAt || consult?.vitalsBy);
  const referenceAvailable = adultReferenceEligible(patient, consult?.date) && (!copiedPreconsult || adultReferenceEligible(patient, recordedLocalDay(consult?.vitalsRecordedAt)));
  const vitalsTally = useMemo(
    () => tallyVitals(consult?.vitals ?? NO_VITALS, referenceAvailable),
    [consult?.vitals, referenceAvailable],
  );
  const bmiRead = judgeBmi(bmi, referenceAvailable);

  const [active, setActive] = useState<"consultation" | ConsultTab | "billing">(
    "consultation",
  );
  const [labDraft, setLabDraft] = useState(emptyLabComparisonDraft);
  const [examModelsOpen, setExamModelsOpen] = useState(false);
  const [reasonOpen, setReasonOpen] = useState(false);
  const [chosenExamModel, setChosenExamModel] = useState("");
  const examRef = useRef<HTMLTextAreaElement>(null);
  const examListId = useId();
  const [examQuery, setExamQuery] = useState<{
    text: string;
    start: number;
    end: number;
  } | null>(null);
  const [examActive, setExamActive] = useState(0);
  const [examFocused, setExamFocused] = useState(false);
  const suppressExamSelection = useRef(false);
  const updateExamQuery = (el: HTMLTextAreaElement) => {
    if (el.selectionStart !== el.selectionEnd || !el.value) {
      setExamQuery(null);
      return;
    }
    const caret = el.selectionStart;
    const before = el.value.slice(0, caret);
    const line = before.slice(before.lastIndexOf("\n") + 1);
    const word = line.match(/[\p{L}\p{N}]+$/u);
    if (!word) {
      setExamQuery(null);
      return;
    }
    const clean = (value: string) =>
      value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase();
    const glossary = state.doctorLists[consult?.doctorId ?? ""]?.glossary ?? [];
    const prefix = line.trimStart();
    const wholeLine =
      prefix && glossary.some((term) => clean(term).startsWith(clean(prefix)));
    const query = wholeLine ? prefix : word[0];
    const after = el.value.slice(caret).match(/^[\p{L}\p{N}]*/u)?.[0] ?? "";
    setExamQuery({
      text: query,
      start: caret - query.length,
      end: caret + after.length,
    });
    setExamActive(0);
  };
  const normalizeExam = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase();
  const examSuggestions =
    examQuery && examFocused
      ? (state.doctorLists[consult?.doctorId ?? ""]?.glossary ?? [])
          .filter((term) => {
            const query = normalizeExam(examQuery.text);
            const normalized = normalizeExam(term);
            return (
              normalized.startsWith(query) ||
              normalized
                .split(/[^\p{L}\p{N}]+/u)
                .some((word) => word.startsWith(query))
            );
          })
          .slice(0, 5)
      : [];
  useEffect(() => {
    if (!examSuggestions.length) return;
    const closeSuggestions = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setExamQuery(null);
    };
    window.addEventListener("keydown", closeSuggestions, true);
    return () => window.removeEventListener("keydown", closeSuggestions, true);
  }, [examSuggestions.length]);
  const applyExamSuggestion = (term: string) => {
    if (!consult || !examQuery) return;
    const next =
      consult.exam.slice(0, examQuery.start) +
      term +
      consult.exam.slice(examQuery.end);
    const cursor = examQuery.start + term.length;
    suppressExamSelection.current = true;
    setExamQuery(null);
    dispatch({ type: "consultPatch", id: consult.id, patch: { exam: next } });
    requestAnimationFrame(() => {
      examRef.current?.focus();
      examRef.current?.setSelectionRange(cursor, cursor);
      setExamQuery(null);
      requestAnimationFrame(() => {
        suppressExamSelection.current = false;
      });
    });
  };
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmSuspend, setConfirmSuspend] = useState(false);
  const [confirmResume, setConfirmResume] = useState(false);
  const [timerNow, setTimerNow] = useState(() => Date.now());
  useEffect(() => {
    setTimerNow(Date.now());
    if (!consult?.startedAtMs || consult.finishedAt || consult.suspendedAtMs !== undefined) return;
    const timer = window.setInterval(() => setTimerNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [consult?.id, consult?.startedAtMs, consult?.finishedAt, consult?.suspendedAtMs]);
  const [labPrint, setLabPrint] = useState<{
    urgency: "routine" | "urgent";
    fasting: boolean;
    indication: string;
    job: number;
  } | null>(null);
  useEffect(() => {
    if (active !== "labs") setLabPrint(null);
  }, [active]);
  useEffect(() => {
    setLabPrint(null);
    setAsModel(null);
    setExamQuery(null);
    setLabDraft(emptyLabComparisonDraft());
  }, [consult?.id]);

  /* a medicine off the stock list, its posology, and a duration or a count of containers */
  const [seedId, setSeedId] = useState("");
  const [posology, setPosology] = useState("");
  const [mode, setMode] = useState<"duration" | "quantity">("duration");
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<"days" | "months">("days");
  const [medError, setMedError] = useState("");
  /* the pad as a modèle: what is on the sheet, kept under a name of its own — the draft is null
     until the doctor asks for it, and nothing is written until they say so */
  const [asModel, setAsModel] = useState<{
    name: string;
    diagnosis: string;
    problem: string;
  } | null>(null);
  /* what the paper is being asked for: the sheet as it has always printed, or its three souches.
     The counter is the job, so pressing the same button twice prints twice; the mode itself is only
     ever changed by a press, never while the printer is working — a browser fires `afterprint` the
     moment the dialog takes over, long before the paper is drawn, and unmounting the pad then
     prints one blank page */
  const [printJob, setPrintJob] = useState<{
    mode: "plain" | "souches";
    n: number;
  } | null>(null);
  const souches = printJob?.mode === "souches";
  /* Which paper leaves. Both papers are already on the page — every sheet is mounted the moment the
     prescription has a line — so a press only says which of them the printer takes. */
  const print = (mode: "plain" | "souches") => {
    document.body.dataset.print = mode;
    setPrintJob((job) => ({ mode, n: (job?.n ?? 0) + 1 }));
  };

  /** back to the dossier the consultation was started from */
  const back = () => {
    dispatch({ type: "consult", id: null });
    dispatch({
      type: "toast",
      text: "Retour au dossier — la consultation figure dans son historique",
    });
  };

  /* Escape leaves the window for the record, unless a sheet is what is open */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      if (
        document.querySelector(
          "[role=\"listbox\"][aria-label=\"Suggestions d’examen clinique\"]",
        )
      )
        return;
      back();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.consultId]);

  /* The paper is on the page before the press, so nothing is inserted while the dialog opens: the
     sheets are mounted with the prescription, and `body[data-print]` says which of them leaves.
     Handing it over waits for the faces to be ready and for the frame that carries the choice to be
     painted — a print taken from the frame the paper appears in comes out blank. That is exactly
     how the first press of "Print 3 souches" used to go: it replaced the pad with three new sheets
     and printed before they were there, and the second press — with the souches already mounted —
     printed them. */
  useEffect(() => {
    if (!printJob) return;
    let cancelled = false;
    let outer = 0;
    let inner = 0;
    let timer = 0;
    const faces = document.fonts?.ready ?? Promise.resolve();
    void faces.then(() => {
      if (cancelled) return;
      outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => {
          timer = window.setTimeout(() => {
            if (!cancelled) window.print();
          }, 50);
        });
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
      window.clearTimeout(timer);
    };
  }, [printJob]);

  /* the choice of paper belongs to the window that made it */
  useEffect(
    () => () => {
      delete document.body.dataset.print;
    },
    [],
  );

  if (!consult || !patient) return null;
  const anthropometry = (["weight", "height"] as const).flatMap((key) => {
    const value = (consult.vitals[key] ?? "").trim();
    const recordedAt = consult.anthropometryRecordedAt?.[key];
    if (!recordedAt || !/^\d+(?:[.,]\d+)?$/.test(value) || Number(value.replace(",", ".")) <= 0 || !Number.isFinite(Number(value.replace(",", "."))) || Number.isNaN(Date.parse(recordedAt))) return [];
    return [{ label: key === "weight" ? "Poids" : "Taille", value, unit: key === "weight" ? "kg" : "cm", date: new Date(recordedAt).toLocaleDateString("fr-FR") }];
  });
  const savedExamModels = state.examModels.filter(
    (item) => item.doctorId === consult.doctorId,
  );
  const starterExamModels = examStarters(doctor?.unit ?? "").map(
    (item, index) => ({ ...item, id: `starter:${index}` }),
  );
  const selectedExamModel = chosenExamModel.startsWith("saved:")
    ? savedExamModels.find((item) => `saved:${item.id}` === chosenExamModel)
    : starterExamModels.find((item) => item.id === chosenExamModel);

  /* what the patient reacts to and what is still running: a visit reads its prescription against
     these, so they stay on screen whichever tab it is on */
  const file = fileOf(patient);
  const safety = [
    patientAgeLabel(patient),
    file.sex === "Femme" ? "F" : file.sex === "Homme" ? "H" : file.sex ?? "",
    file.blood ?? "",
  ].filter(Boolean);
  const fullSafety = [patientAgeLabel(patient), file.sex ?? "", file.blood ?? ""].filter(Boolean);

  // Le point signale des données présentes, pas la validation clinique de l’onglet.
  const tabHasData: Record<(typeof TABS)[number]["id"], boolean> = {
    consultation: Boolean(consult.exam.trim() || consult.diagnoses.length || (consult.labComparisons?.length ?? 0) > 0 || Object.values(consult.vitals).some((value) => value.trim())),
    prescription: consult.meds.length > 0,
    labs: consult.tests.length > 0,
    billing: state.invoices.some((invoice) => invoice.consultId === consult.id),
  };

  const seed = SEED_MEDICINES.find((item) => item.id === seedId);
  const container = seed?.container ? CONTAINERS[seed.container] : undefined;

  /* The patient as the dose is measured against: the age on the record, the sex on the file, the
     weight this visit took, and the diagnoses on the tab. */
  const read: DoseSubject = {
    age: patientAgeYears(patient),
    sex: fileOf(patient).sex ?? "",
    weight: (() => {
      const text = consult.vitals.weight.trim().replace(",", ".");
      const number = Number(text);
      return text && Number.isFinite(number) && number > 0 ? number : null;
    })(),
    diagnoses: consult.diagnoses,
  };

  /* the book the model reads: every prescription the cabinet has written, the seeded years of it
     plus the consultations written in this session — a dose prescribed this morning counts now */
  const cases: LearningCase[] = useMemo(
    () =>
      consultBook(state.consults, (patientId) => {
        const person = state.patients.find(
          (candidate) => candidate.id === patientId,
        );
        return {
          age: person?.age ?? 0,
          sex: person ? (fileOf(person).sex ?? "") : "",
        };
      }),
    [state.consults, state.patients],
  );

  /* What this doctor reaches for when the visit says this: the picker leads with these, and the
     dose each one comes with is read off the same cases. */
  const habits = habitsFor(cases, consult.doctorId, consult.diagnoses, 6);
  const suggestion = seed
    ? suggestDose(cases, {
        doctorId: consult.doctorId,
        medicineId: seed.id,
        ...read,
      })
    : null;

  /** picking a medicine reads the doctor's own cases: the dose the nearest patients were written
      goes in the field, with the supply it was handed over in */
  const pickMedicine = (id: string) => {
    setSeedId(id);
    if (medError) setMedError("");
    const learned = suggestDose(cases, {
      doctorId: consult.doctorId,
      medicineId: id,
      ...read,
    });
    setPosology(learned ? learned.posology : "");
    setMode(learned ? learned.mode : "duration");
    setAmount(learned ? learned.amount : "");
    setUnit(learned ? learned.unit : "days");
  };
  /* one prescription, one line per stock medicine */
  const duplicate =
    Boolean(seed) && consult.meds.some((line) => line.medicineId === seed?.id);
  /* "1 day" / "30 days", "1 box" / "3 boxes" — the same reading the learned supply keeps */
  const quantity = supplyLabel(mode, amount, unit, seed?.container);

  const addMedicine = (event: React.FormEvent) => {
    event.preventDefault();
    if (!seed) {
      setMedError("Sélectionnez un médicament dans le catalogue.");
      return;
    }
    if (duplicate) {
      setMedError(`${seed.name} figure déjà sur cette ordonnance.`);
      return;
    }
    dispatch({
      type: "medAdd",
      id: consult.id,
      med: {
        medicineId: seed.id,
        name: seed.name,
        posology: posology.trim(),
        quantity,
      },
    });
    setSeedId("");
    setPosology("");
    setAmount("");
    setMedError("");
    dispatch({ type: "toast", text: `${seed.name} ajouté à l’ordonnance` });
  };

  const tabClass = (on: boolean) =>
    `clinical-touch flex min-h-[40px] cursor-pointer items-center gap-[5px] rounded-full px-[12px] font-text text-[13px] font-semibold leading-none tracking-[-0.02em] transition-colors xl:gap-[4px] xl:px-[8px] xl:text-[12px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${
      on
        ? "bg-navy text-[#e6eff9]"
        : "text-[#59626e] hover:bg-white/70 hover:text-[#2c3037]"
    }`;

  /* what the visit holds, in the words the finish button counts it by */
  const recorded = [
    consult.diagnoses.length
      ? `${consult.diagnoses.length} ${
          consult.diagnoses.length === 1 ? "diagnostic" : "diagnostics"
        }`
      : "",
    consult.meds.length
      ? `${consult.meds.length} ${
          consult.meds.length === 1 ? "médicament" : "médicaments"
        }`
      : "",
    consult.tests.length
      ? `${consult.tests.length} ${consult.tests.length === 1 ? "examen biologique" : "examens biologiques"}`
      : "",
    consult.exam.trim() ? "examen clinique" : "",
  ].filter(Boolean);

  const elapsedSeconds = consult.startedAtMs
    ? Math.max(
        0,
        Math.floor(
          ((consult.suspendedAtMs ?? consult.endedAtMs ?? timerNow) - consult.startedAtMs - (consult.suspendedTotalMs ?? 0)) / 1000,
        ),
      )
    : null;
  const elapsedLabel =
    elapsedSeconds === null
      ? "Non disponible"
      : `${String(Math.floor(elapsedSeconds / 3600)).padStart(2, "0")}:${String(Math.floor((elapsedSeconds % 3600) / 60)).padStart(2, "0")}:${String(elapsedSeconds % 60).padStart(2, "0")}`;
  const finishVisit = () => {
    const endedAtMs = Date.now();
    const time = new Date(endedAtMs).toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    setConfirmFinish(false);
    dispatch({ type: "consultFinish", id: consult.id, time, endedAtMs });
    dispatch({
      type: "toast",
      text: `Consultation terminée · ${patient.name} · ${time}`,
    });
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section className="flex min-h-0 flex-1 flex-col rounded-[12px] bg-white px-[22px] py-[20px]">
        <h1 className="sr-only">
          Consultation avec {patient.name}, commencée à {consult.time}
        </h1>

        <Modal open={confirmSuspend} onClose={() => setConfirmSuspend(false)} labelledBy="suspend-consult-title" title="Mettre la consultation en attente ?" subtitle={`${patient.name} · ${patient.mrn}`} footer={<div className="flex w-full flex-wrap justify-end gap-2"><button type="button" data-autofocus onClick={() => setConfirmSuspend(false)} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Annuler</button><button type="button" onClick={() => {setConfirmSuspend(false); dispatch({type:"consultSuspend",id:consult.id,atMs:Date.now()});}} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white">Confirmer : patient sorti de la salle de consultation</button></div>}><div className="space-y-2 px-5 py-4 text-[13px] leading-[1.5] text-[#344054]"><p>Confirmez que le patient a quitté la salle de consultation. Celle-ci sera libérée pour un autre patient ; la consultation restera ouverte et non terminée.</p><p>Les données déjà enregistrées restent disponibles pendant cette session. Ajoutez d’abord tout résultat ou médicament encore en cours de saisie : les formulaires non validés ne seront pas conservés.</p></div></Modal>
        <Modal open={confirmResume} onClose={() => setConfirmResume(false)} labelledBy="resume-consult-title" title="Reprendre en salle de consultation ?" subtitle={`${patient.name} · ${patient.mrn}`} footer={<div className="flex w-full flex-wrap justify-end gap-2"><button type="button" data-autofocus onClick={() => setConfirmResume(false)} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Annuler</button><button type="button" onClick={() => {setConfirmResume(false); dispatch({type:"consultResume",id:consult.id,atMs:Date.now()});}} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white">Confirmer la reprise en salle de consultation</button></div>}><p className="px-5 py-4 text-[13px] leading-[1.5] text-[#344054]">Confirmez que le patient est de retour en salle de consultation. La reprise est possible si le médecin et la salle de consultation partagée sont libres. Vous pouvez aussi compléter la saisie sans reprendre en salle de consultation.</p></Modal>
        {!consult.finishedAt && consult.suspendedAtMs !== undefined && <p role="status" className="mt-2 text-[12px] leading-[1.4] text-[#77480a]">Consultation en attente : la saisie reste possible sans occuper la salle de consultation.</p>}

        <Modal
          open={confirmFinish}
          onClose={() => setConfirmFinish(false)}
          labelledBy="finish-consultation-title"
          title="Terminer la consultation ?"
          subtitle={`Vérifiez la consultation de ${patient.name} · ${patient.mrn}`}
          footer={
            <div className="ml-auto flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <button
                type="button"
                onClick={() => setConfirmFinish(false)}
                className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-[14px] py-[8px] font-text text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Continuer la modification
              </button>
              <button
                type="button"
                onClick={finishVisit}
                className="clinical-touch min-h-[40px] rounded-full bg-navy px-[14px] py-[8px] font-text text-[13px] font-semibold text-white hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Confirmer la fin de consultation
              </button>
            </div>
          }
        >
          <div className="px-[20px] py-[16px] font-text text-[13px] leading-[1.5] text-[#232c44]">
            <p>
              <strong>Durée de la consultation :</strong> {elapsedLabel}
            </p>
            <p className="mt-[8px]">
              <strong>Éléments enregistrés :</strong>{" "}
              {recorded.length
                ? recorded.join(" · ")
                : "Aucun examen clinique, diagnostic ou examen complémentaire enregistré."}
            </p>
            <p className="mt-[8px] text-[#59626e]">
              La consultation sera clôturée et ajoutée au dossier patient. Les données sont
              conservées uniquement pendant la session.
            </p>
          </div>
        </Modal>

        <Tabs value={active} onValueChange={(value) => {
          if (TABS.some((tab) => tab.id === value && (value !== "billing" || can("billing.view")))) setActive(value as typeof active);
        }} className="min-h-0 flex-1 gap-0">
          <div className="mt-[8px] flex min-w-0 flex-wrap items-center gap-[6px] xl:flex-nowrap">
            <button
              type="button"
              onClick={back}
              aria-label="Retour au dossier patient"
              className="clinical-touch flex size-[38px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#f1f4f8] text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
            >
              <ArrowLeft aria-hidden="true" className="size-[16px] shrink-0" strokeWidth={1.75} />
            </button>
            <span className="flex min-w-0 max-w-full shrink-0 flex-nowrap items-center gap-x-[6px] overflow-hidden rounded-full bg-[#f7f9fb] py-[5px] pr-[10px] pl-[5px] ring-inset ring-1 ring-[#e4e9f0]" title={`${patient.name} · ${patient.mrn}${fullSafety.length ? ` · ${fullSafety.join(" · ")}` : ""}`}>
              <PatientAvatar patient={patient} size={22} />
              <span className="shrink-0 whitespace-nowrap font-text text-[13px] font-semibold leading-none tracking-[-0.02em] text-[#050515]">{patient.name}</span>
              <span className="shrink-0 whitespace-nowrap font-text text-[11px] leading-none tabular-nums text-[#5c6571]">{patient.mrn}</span>
              {safety.length > 0 && <span className="min-w-0 truncate whitespace-nowrap font-text text-[11px] leading-none text-[#5c6571]">{safety.join(" · ")}</span>}
            </span>
            <PatientClinicalContext patient={patient} inline hideLabels hideEmptyAllergies hideTooltips compactHeader />
            <div className="min-w-0 max-w-full flex-1 overflow-x-auto">
            <TabsList unstyled aria-label="Onglets de consultation" className="flex w-max min-w-full items-center gap-[2px] rounded-full bg-[#eef1f5] p-[3px]">
              {TABS.filter((tab) => tab.id !== "billing" || can("billing.view")).map((tab) => {
                const on = active === tab.id;
                return (
                  <TabsTrigger
                    unstyled
                    key={tab.id}
                    value={tab.id}
                    id={`tab-${tab.id}`}
                    aria-label={`${tab.label}${tabHasData[tab.id] ? " — données renseignées" : " — aucune donnée renseignée"}`}
                    aria-controls={`panel-${tab.id}`}
                    className={tabClass(on)}
                  >
                    <ConsultationTabIcon id={tab.id} />
                    <span className="xl:hidden">{tab.label}</span>
                    <span className="hidden xl:inline" title={tab.label}>{COMPACT_TAB_LABEL[tab.id]}</span>
                    {tabHasData[tab.id] && <motion.span initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.15 }} aria-hidden="true" className="size-[6px] shrink-0 rounded-full bg-[#71b62c] ring-1 ring-inset ring-[#4f8f1c]" />}
                  </TabsTrigger>
                );
              })}
            </TabsList>
            </div>
          <div className="flex max-w-full flex-wrap items-center justify-end gap-[6px] sm:ml-auto sm:shrink-0 xl:flex-nowrap">
            {!consult.finishedAt && consult.suspendedAtMs !== undefined && <span className="rounded-full bg-[#fff1d6] px-[10px] py-[6px] text-[12px] font-semibold text-[#77480a]">En attente</span>}
            {consult.finishedAt && (
              <span className="flex items-center gap-[5px] rounded-full bg-lime px-[10px] py-[5px] font-text text-[12px] font-semibold leading-none tracking-[-0.02em] text-[#315610]">
                <span
                  aria-hidden="true"
                  className="size-[4px] rounded-full bg-[#315610]"
                />
                Terminée
              </span>
            )}

            <span
              className="flex items-center gap-[5px] rounded-full bg-[#f1f4f8] px-[10px] py-[6px] font-text text-[12px] font-semibold leading-none tabular-nums text-[#3f4652]"
              aria-label={`Durée de la consultation : ${elapsedLabel}`}
            >
              <Clock aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.75} />
              {elapsedLabel}
            </span>

            {!consult.finishedAt && !readOnly && (consult.suspendedAtMs === undefined ? <button type="button" aria-label="Mettre en attente" title="Mettre en attente" onClick={() => setConfirmSuspend(true)} className="clinical-touch inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-[14px] text-[13px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#cdd7e3] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] xl:px-[10px]"><Pause aria-hidden="true" className="size-[13px]" /><span className="xl:hidden">Mettre en attente</span><span className="hidden xl:inline">Attente</span></button> : <button type="button" aria-label="Reprendre en salle de consultation" title="Reprendre en salle de consultation" onClick={() => setConfirmResume(true)} className="clinical-touch inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-[14px] text-[13px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#cdd7e3] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] xl:px-[10px]"><Pause aria-hidden="true" className="size-[13px]" /><span className="xl:hidden">Reprendre en salle de consultation</span><span className="hidden xl:inline">Reprendre</span></button>)}
            {!consult.finishedAt && (readOnly ? (
              <span className="rounded-full bg-[#eef1f5] px-[10px] py-[6px] font-text text-[12px] font-semibold text-[#5c6571]">Lecture seule</span>
            ) : (
              <button
                type="button"
                onClick={() => {  setConfirmFinish(true); }}
                className="clinical-touch flex min-h-[40px] items-center gap-[6px] rounded-full bg-navy px-[14px] py-[8px] font-text text-[13px] font-semibold leading-none text-[#f5fdff] transition-[filter,transform] hover:brightness-125 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020]"
              >
                <Check aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.75} />
                Terminer
              </button>
            ))}
          </div>
          </div>

        {active === "consultation" && (
          <div
            role="tabpanel"
            id="panel-consultation"
            aria-labelledby="tab-consultation"
            className="mt-[12px] flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto xl:flex-row xl:overflow-hidden"
          >
            <fieldset disabled={readOnly} aria-label="Formulaire de consultation" className="no-scrollbar flex min-w-0 flex-col gap-[8px] xl:min-h-0 xl:flex-[2_1_0%] xl:overflow-y-auto">
            <div className="flex flex-wrap items-center gap-x-[12px] gap-y-[7px] rounded-[10px] bg-[#f7f9fb] px-[14px] py-[10px] ring-inset ring-1 ring-[#eef2f7]">
              <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                <p className={HEADING}>Motif de consultation</p>
                <p className="mt-[5px] break-words font-display text-[14px] font-medium leading-[1.25] tracking-[-0.004em] text-[#050616]">
                  {consult.reason}
                </p>
              </div>
              {!consult.finishedAt && can("records.edit") && state.signedInId === consult.doctorId && <button type="button" onClick={() => {  setReasonOpen(true); }} className="rounded-full bg-white px-[10px] py-[6px] font-text text-[13px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#dce3eb] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Modifier le motif</button>}
              <span className="rounded-full bg-white px-[9px] py-[4px] font-text text-[12px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0]">
                {doctor ? memberDisplayName(doctor, state.signedInId) : "Médecin non attribué"}
              </span>
            </div>

            {/* Clinical examination and diagnoses. */}
            <div className="flex min-w-0 flex-col gap-[8px]">
              {/* what the visit found: the examination itself, then the diagnoses it leads to */}
              <div className="flex min-w-0 flex-col gap-[8px]">
                <div className="grid shrink-0 grid-cols-1 items-start gap-3 md:grid-cols-2" aria-label="Mesures et résultats biologiques">
                <section aria-label="Constantes de la consultation" className="min-w-0 rounded-xl border border-[#dce5ee] bg-[#f8fafc] px-[14px] py-[12px]">
                  <div className="flex flex-wrap items-baseline gap-[6px]">
                    <p className={HEADING}>Constantes</p>
                    <span className="flex flex-wrap items-center gap-x-[5px] gap-y-1 font-text text-[12px] leading-[1.4] sm:ml-auto">
                      <span
                        className={`size-[5px] shrink-0 rounded-full ${
                          takenVitals === 0
                            ? "bg-[#c9ced6]"
                            : LEVEL_CLASS[vitalsTally.worst].dot
                        }`}
                      />
                      <span
                        className={`tabular-nums ${
                          takenVitals === 0
                            ? "text-[#5c6571]"
                            : LEVEL_CLASS[vitalsTally.worst].word
                        }`}
                      >
                        {!referenceAvailable
                          ? "Références indisponibles pour cette mesure"
                          : takenVitals === 0
                          ? "Aucune mesure saisie"
                          : vitalsTally.out.length === 0
                            ? "Aucune mesure hors des valeurs de référence"
                            : `${vitalsTally.out.length} hors des valeurs de référence`}
                      </span>
                      <span
                        className={`tabular-nums ${LEVEL_CLASS[bmiRead.level].word}`}
                      >
                        {bmi ? `· IMC ${bmi}${referenceAvailable ? ` · ${bmiRead.word || "dans la plage de référence"}` : " · sans interprétation"}` : "· IMC —"}
                      </span>
                    </span>
                  </div>
                  {/* whose numbers these are: the nurse took them in the waiting room, or they
                      were taken here in the room */}
                  <p className="mt-[5px] flex flex-wrap items-center gap-[5px] font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                    {consult.vitalsBy ? (
                      <>
                        <span className="rounded-full bg-[#f0f7e6] px-[6px] py-[3px] font-semibold uppercase leading-none tracking-[0.04em] text-[#3f6116]">
                          Préconsultation
                        </span>
                        <span className="tabular-nums">
                          Mesurées par {consult.vitalsBy}
                          {consult.vitalsAt ? ` · ${consult.vitalsAt}` : ""} —
                          dans la salle d’attente
                        </span>
                      </>
                    ) : (
                      <span>
                        Saisie en salle de consultation
                      </span>
                    )}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-x-2 gap-y-2">
                    {visibleVitals.map((vital) => {
                      const read = vitalsTally.readings[vital.key];
                      const ink = LEVEL_CLASS[read.level];
                      const out =
                        read.level === "warning" || read.level === "danger";
                      return (
                        <label key={vital.key}
                          className="flex min-w-0 flex-col gap-[4px]"
                        >
                          <span className="flex min-h-[24px] flex-wrap items-baseline gap-x-[4px] gap-y-[2px] font-text text-[12px] font-semibold uppercase leading-[1.2] tracking-[0.05em] text-[#5c6571]">
                            {vital.key === "resp" ? "Fréq. respiratoire" : vital.label}
                            <span className="text-[12px] font-normal normal-case tracking-normal text-[#5c6571]">
                              {vital.unit}
                            </span>
                            {out && (
                              <span
                                className={`ml-[5px] flex items-center gap-[3px] font-text text-[12px] font-semibold uppercase leading-none tracking-[0.04em] ${ink.word}`}
                              >
                                <span
                                  aria-hidden="true"
                                  className={`size-[4px] rounded-full ${ink.dot}`}
                                />
                                {read.word}
                              </span>
                            )}
                          </span>
                          <input
                            aria-label={vital.label}
                            type={["bp", "temp", "weight", "height", "glucose", "waist", "headCircumference"].includes(vital.key) ? "text" : "number"}
                            step={["bp", "temp", "weight", "height", "glucose", "waist", "headCircumference"].includes(vital.key) ? undefined : "1"}
                            inputMode={vital.key === "bp" ? "text" : "decimal"}
                            placeholder={vital.placeholder}
                            aria-invalid={read.level === "danger"}
                            value={consult.vitals[vital.key] ?? ""}
                            onChange={(event) =>
                              dispatch({
                                type: "consultPatch",
                                id: consult.id,
                                patch: {
                                  vitals: {
                                    ...consult.vitals,
                                    [vital.key]: event.target.value,
                                  },
                                  ...((vital.key === "weight" || vital.key === "height") ? {
                                    anthropometryRecordedAt: {
                                      ...consult.anthropometryRecordedAt,
                                      [vital.key]: event.target.value.trim() ? new Date().toISOString() : undefined,
                                    },
                                  } : {}),
                                },
                              })
                            }
                            className={`${VITAL_FIELD} ${ink.field} clinical-touch min-w-0 text-[16px] sm:text-[14px]`}
                          />
                        </label>
                      );
                    })}
                  </div>
                  {/* what the window is saying, in words, under the fields */}
                  <p
                    className="mt-[7px] font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]"
                    aria-live="polite"
                  >
                    {!referenceAvailable
                      ? "Références non disponibles : les valeurs sont affichées sans interprétation automatique."
                      : takenVitals === 0
                      ? ""
                      : vitalsTally.out.length === 0
                        ? "Aucune mesure ne dépasse les valeurs de référence. L’absence d’alerte ne garantit pas que les résultats soient normaux."
                        : `${vitalsTally.out
                            .map(
                              (key) =>
                                `${
                                  VITALS.find((vital) => vital.key === key)
                                    ?.short
                                } ${vitalsTally.readings[key].word}`,
                            )
                            .join(" · ")} — hors des valeurs de référence pour un adulte.`}
                  </p>
                </section>
                <ConsultationLabComparisons consult={consult} draft={labDraft} setDraft={setLabDraft} />
                </div>
                <div className="flex min-h-[180px] shrink-0 flex-col rounded-[10px] bg-[#f7f9fb] px-[14px] py-[12px]">
                  <div className="flex flex-wrap items-baseline gap-[6px]">
                    <p className={HEADING}>Examen clinique</p>
                    <button
                      type="button"
                      disabled={Boolean(consult.finishedAt)}
                      onClick={() => {

                        setChosenExamModel("");
                        setExamModelsOpen(true);
                      }}
                      className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-white px-[9px] py-[5px] font-text text-[12px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#dce3eb] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Charger un modèle
                    </button>
                    <span className="ml-auto font-text text-[12px] leading-none text-[#5c6571]">
                      {consult.exam.trim()
                        ? `${consult.exam.trim().split(/\s+/).length} mots`
                        : "Description de l’examen clinique"}
                    </span>
                  </div>
                  <div className="relative mt-[8px] flex min-h-[96px] flex-1 flex-col">
                    <textarea
                      ref={examRef}
                      aria-label="Examen clinique de la consultation"
                      aria-autocomplete="list"
                      aria-controls={
                        examSuggestions.length ? examListId : undefined
                      }
                      aria-activedescendant={
                        examSuggestions.length
                          ? `${examListId}-${examActive}`
                          : undefined
                      }
                      value={consult.exam}
                      onFocus={() => setExamFocused(true)}
                      onBlur={() => {
                        setExamFocused(false);
                        setExamQuery(null);
                      }}
                      onSelect={(event) => {
                        if (!suppressExamSelection.current)
                          updateExamQuery(event.currentTarget);
                      }}
                      onChange={(event) => {
                        dispatch({
                          type: "consultPatch",
                          id: consult.id,
                          patch: { exam: event.target.value },
                        });
                        updateExamQuery(event.currentTarget);
                      }}
                      onKeyDown={(event) => {
                        if (
                          !examSuggestions.length ||
                          event.nativeEvent.isComposing
                        )
                          return;
                        if (
                          event.key === "ArrowDown" ||
                          event.key === "ArrowUp"
                        ) {
                          event.preventDefault();
                          setExamActive(
                            (active) =>
                              (active +
                                (event.key === "ArrowDown" ? 1 : -1) +
                                examSuggestions.length) %
                              examSuggestions.length,
                          );
                        } else if (event.key === "Enter" && !event.shiftKey) {
                          event.preventDefault();
                          applyExamSuggestion(examSuggestions[examActive]);
                        } else if (event.key === "Escape") {
                          event.preventDefault();
                          event.stopPropagation();
                          setExamQuery(null);
                        }
                      }}
                      placeholder="État général, cœur et poumons, abdomen, membres…"
                      className="min-h-[96px] w-full flex-1 resize-none rounded-[8px] bg-white px-[10px] py-[9px] font-text text-[13px] leading-[1.55] tracking-[-0.01em] text-[#232c44] border border-[#75808f] transition-[border-color,box-shadow] placeholder:text-[#5c6571] focus:outline-none focus:ring-2 focus:ring-[#232c44]"
                    />
                    {examSuggestions.length > 0 && (
                      <ul
                        id={examListId}
                        role="listbox"
                        aria-label="Suggestions d’examen clinique"
                        className="absolute bottom-full left-0 right-0 z-20 mb-[4px] max-h-[180px] overflow-y-auto rounded-[9px] bg-white p-[4px] shadow-lg ring-1 ring-[#dbe2ec]"
                      >
                        {examSuggestions.map((term, index) => (
                          <li
                            key={`${term}-${index}`}
                            id={`${examListId}-${index}`}
                            role="option"
                            aria-selected={index === examActive}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => applyExamSuggestion(term)}
                            onMouseEnter={() => setExamActive(index)}
                            className={`cursor-pointer rounded-[6px] px-[10px] py-[8px] font-text text-[13px] leading-[1.4] text-[#232c44] ${index === examActive ? "bg-[#eef4fb]" : "hover:bg-[#f7f9fb]"}`}
                          >
                            {term}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <Diagnoses
                  consult={consult}
                  onToggle={(code) =>
                    dispatch({ type: "diagnosis", id: consult.id, code })
                  }
                />
              </div>

            </div>
            </fieldset>
            <aside aria-label="Historique des consultations" className="min-w-0 xl:min-h-0 xl:flex-[1_1_0%] xl:overflow-y-auto">
              <ConsultationHistoryPanel current={consult} />
            </aside>
          </div>
        )}

        {active === "prescription" && (
          <fieldset disabled={readOnly} className="contents">
          <div role="tabpanel" id="panel-prescription" aria-labelledby="tab-prescription" className="mt-[12px] flex min-h-0 flex-1 flex-col overflow-y-auto">
            <ConsultationPrescriptionPanel key={consult.id} consultationId={consult.id} />
          </div>
          </fieldset>
        )}

        {active === "labs" && (
          <fieldset disabled={readOnly} className="contents">
          <LabTestsPanel
            consult={consult}
            doctorId={consult.doctorId}
            anthropometry={anthropometry}
            picked={consult.tests}
            onToggle={(value) =>
              dispatch({
                type: "order",
                id: consult.id,
                kind: "tests",
                value,
              })
            }
            onReorder={(next) =>
              dispatch({
                type: "consultPatch",
                id: consult.id,
                patch: { tests: next },
              })
            }
            onPrint={(opts) => {
              setLabPrint(previous => ({ ...opts, job: (previous?.job ?? 0) + 1 }));
            }}
          />
          </fieldset>
        )}
        {can("billing.view") && <ConsultationBilling key={consult.id} consult={consult} active={active === "billing"} />}
        {labPrint && active === "labs" && (
          <LabOrderSheet
            anthropometry={anthropometry}
            tests={consult.tests}
            urgency={labPrint.urgency}
            fasting={labPrint.fasting}
            indication={labPrint.indication}
            date={consult.date}
            patient={patient}
            doctor={doctor}
            file={file}
            cabinet={state.cabinet}
            ink={state.prescription.ink}
            letterhead={state.prescription}
            printJob={labPrint.job}
          />
        )}
        </Tabs>
      </section>

      {reasonOpen && <EditConsultationReason consult={consult} onClose={() => setReasonOpen(false)} />}
      <Modal
        open={examModelsOpen}
        onClose={() => setExamModelsOpen(false)}
        labelledBy="load-exam-model"
        title="Charger un modèle d’examen"
        subtitle="Relisez et modifiez le texte pour ce patient. Les modèles sont des suggestions et ne prouvent pas qu’un examen a été réalisé."
        footer={
          <div className="ml-auto flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-end">
            <button
              type="button"
              onClick={() => setExamModelsOpen(false)}
              className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-[#f1f4f8] px-[12px] py-[7px] font-text text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Annuler
            </button>
            {(() => {
              const model = selectedExamModel;
              const load = (replace: boolean) => {
                if (!model || consult.finishedAt) return;
                dispatch({
                  type: "consultPatch",
                  id: consult.id,
                  patch: {
                    exam:
                      replace || !consult.exam.trim()
                        ? model.body
                        : `${consult.exam.trimEnd()}\n\n${model.body}`,
                  },
                });
                setExamModelsOpen(false);
                setExamQuery(null);
              };
              return (
                <>
                  {consult.exam.trim() && (
                    <button
                      type="button"
                      disabled={!model}
                      onClick={() => load(true)}
                      className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-[#f1f4f8] px-[12px] py-[7px] font-text text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-40"
                    >
                      Remplacer le texte existant
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!model}
                    onClick={() => load(false)}
                    className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-navy px-[12px] py-[7px] font-text text-[13px] font-semibold text-white hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-40"
                  >
                    {consult.exam.trim()
                      ? "Ajouter à la suite du texte existant"
                      : "Charger le modèle"}
                  </button>
                </>
              );
            })()}
          </div>
        }
      >
        <div className="flex flex-col gap-[10px] px-[20px] py-[16px]">
          <label className="font-text text-[13px] font-semibold text-[#232c44]">
            Modèle
            <SearchSelect
              data-autofocus
              value={chosenExamModel}
              onChange={(event) => setChosenExamModel(event.target.value)}
              className="clinical-touch mt-[5px] min-h-[40px] w-full rounded-[8px] bg-white px-[10px] py-[8px] font-text text-[16px] sm:text-[14px] ring-1 ring-inset ring-[#75808f] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <option value="">Choisir un modèle</option>
              {savedExamModels.length > 0 && (
                <optgroup label="Modèles enregistrés par le médecin">
                  {savedExamModels.map((model) => (
                    <option key={model.id} value={`saved:${model.id}`}>
                      {model.title}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Modèles proposés">
                {starterExamModels.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.title}
                  </option>
                ))}
              </optgroup>
            </SearchSelect>
          </label>
          <p className="font-text text-[12px] leading-[1.5] text-[#59626e]">
            Les modèles proposés sont des trames à compléter{doctor?.unit ? ` pour ${doctor.unit}` : ""}. Créez et modifiez vos modèles personnels dans Profil → Modèles.
          </p>
          {selectedExamModel && (
            <div>
              <p className="font-text text-[12px] font-semibold uppercase text-[#5c6571]">
                Aperçu
              </p>
              <p className="mt-[5px] max-h-[220px] overflow-y-auto whitespace-pre-wrap break-words rounded-[8px] bg-[#f7f9fb] p-[10px] font-text text-[13px] leading-[1.5] text-[#232c44]">
                {selectedExamModel.body}
              </p>
            </div>
          )}
        </div>
      </Modal>


    </div>
  );
}
