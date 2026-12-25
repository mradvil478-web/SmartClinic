"use client";
import { ArrowLeft } from "lucide-react";
import { adultReferenceEligible, localCalendarDay, recordedLocalDay } from "@/lib/patient-age";
import { memberDisplayName } from "@/lib/member-display";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";


import { PatientAvatar } from "./PatientAvatar";

/* "Pre-consultation": the sheet the nurse fills in the waiting room, before the doctor calls the
   patient in. Eight constants, each read against the range an adult is expected in, the patient's
   and one line for the doctor. What is saved here is what the
   doctor's consultation opens on — the same sheet, read from the other side of the door. */

import { useEffect, useRef, useState } from "react";

import {
  allergiesOf,
  fileOf,
  type Patient,
  type Vitals,
} from "@/lib/mock-data";
import { resolveAgendaSlot } from "@/lib/agenda-slots";
import { localAgendaStamp } from "@/lib/record-appointment";
import { useDashboard, preconsultReasonFor, preconsultHasEncounter } from "@/lib/dashboard-context";
import { specialtyReasonOptions, specialtyOf } from "@/lib/clinical-catalog";
import { Combobox } from "./Combobox";
import {
  LEVEL_CLASS,
  NO_VITALS,
  VITAL_FIELDS,
  DEFAULT_VITAL_KEYS,
  readings,
  takenCount,
  validateVitals,
  tally,
  type VitalKey,
} from "@/lib/vitals";

const CARD =
  "rounded-[10px] bg-[#f7f9fb] px-[14px] py-[12px] ring-inset ring-1 ring-[#eef2f7]";
const HEADING =
  "font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]";
const LABEL =
  "font-text text-[12px] font-semibold uppercase leading-none tracking-[0.05em] text-[#5c6571]";

const FIELD =
  "h-[40px] w-full rounded-[7px] bg-white px-[9px] font-text text-[14px] font-medium leading-none tabular-nums tracking-[-0.01em] border border-[#75808f] transition-[border-color,box-shadow] placeholder:text-[#5c6571] focus:outline-none focus:border-[#232c44] focus:ring-2 focus:ring-[#232c44]";

export function PreConsultationWindow() {
  const {
    state,
    dispatch,
    setPreconsultLeaveGuard,
    preconsultOf,
    preconsultTaker,
    can,
    me,
  } = useDashboard();

  const patient: Patient | undefined = state.patients.find(
    (p) => p.id === state.preconsultId,
  );
  const name = patient?.name ?? "";
  const existing = patient ? preconsultOf(patient.id) : undefined;
  /** the sheet is the nurse's to write; a doctor may take it, the desk only reads it */
  const mayTake = can("preconsult.take");
  const mayView = can("preconsult.view") || mayTake;

  const [draft, setDraft] = useState<Vitals>(existing?.vitals ?? NO_VITALS);
  const [note, setNote] = useState(existing?.note ?? "");
  const initialReason = patient ? preconsultReasonFor(state, patient.id) : "";
  const [reason, setReason] = useState(initialReason);
  const [error, setError] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const pendingLeave = useRef<(() => void) | null>(null);
  const leaveFocus = useRef<HTMLElement | null>(null);
  const clearButton = useRef<HTMLButtonElement>(null);

  /* opening another patient's sheet starts from that patient, not from the last one */
  useEffect(() => {
    setDraft(existing?.vitals ?? NO_VITALS);
    setNote(existing?.note ?? "");
    setReason(patient ? preconsultReasonFor(state, patient.id) : "");
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.preconsultId]);

  const dirty =
    JSON.stringify(draft) !== JSON.stringify(existing?.vitals ?? NO_VITALS) ||
    note !== (existing?.note ?? "") || reason !== initialReason;
  const leave = () => dispatch({ type: "preconsult", patient: null });
  useEffect(() => {
    setPreconsultLeaveGuard((proceed) => {
      if (!dirty) return true;
      pendingLeave.current = proceed;
      leaveFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setConfirmLeave(true);
      return false;
    });
    return () => setPreconsultLeaveGuard(null);
  }, [dirty, setPreconsultLeaveGuard]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector('[role="alertdialog"]') && !event.composedPath().some((node) => node instanceof HTMLElement && node.getAttribute("role") === "alertdialog")) leave();
    };
    const onOneload = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onOneload);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onOneload);
    };
  });

  const today = localAgendaStamp().slice(0, 10);
  const checkedAppointment = state.queueChecked.find(item => item.patientId === patient?.id && !state.queueDone.includes(item.id) && !state.queueCancelled.includes(item.id) && item.appointmentSlotId);
  const booking = state.scheduleBookings.find(item => item.patientId === patient?.id && (checkedAppointment ? item.slotId === checkedAppointment.appointmentSlotId : resolveAgendaSlot(item.slotId)?.date === today));
  const visitSlot = booking && resolveAgendaSlot(booking.slotId);
  const visit = booking && visitSlot ? { doctorId: booking.doctorId, time: visitSlot.time, reason: "" } : undefined;
  const walkIn = state.queueChecked.find((item) => item.patientId === patient?.id && !state.queueDone.includes(item.id) && !state.queueCancelled.includes(item.id) && item.walkIn);
  const allergies = patient ? allergiesOf(fileOf(patient).allergies) : [];
  /* the doctor who follows the patient in the file, whatever today's list says */
  const pointee = patient
    ? state.members.find((member) => member.id === fileOf(patient).doctorId)
    : undefined;
  const doctor = state.members.find((member) => member.id === (walkIn?.doctorId ?? visit?.doctorId));
  const doctorTag = doctor
    ? memberDisplayName(doctor, state.signedInId)
    : "le médecin";

  // The queue is the current encounter when present; never choose an arbitrary doctor
  // if the mock data contains multiple assignments for the same patient name.
  const queueAssignments = state.queueChecked.filter(item => item.patientId === patient?.id && !state.queueDone.includes(item.id) && !state.queueCancelled.includes(item.id));
  const scheduledAssignments = state.scheduleBookings.filter(item => item.patientId === patient?.id && resolveAgendaSlot(item.slotId)?.date === today);
  const encounterAssignments = queueAssignments.length
    ? queueAssignments
    : scheduledAssignments;
  const doctorIds = [
    ...new Set(encounterAssignments.map((item) => item.doctorId)),
  ];
  const selectedDoctorId =
    doctorIds.length === 1
      ? doctorIds[0]
      : doctorIds.length === 0 && patient
        ? fileOf(patient).doctorId
        : undefined;
  const selectedDoctor = state.members.find(
    (member) => member.id === selectedDoctorId && member.role === "doctor",
  );
  const reasonChoices = specialtyReasonOptions(selectedDoctor?.unit, state.doctorLists[selectedDoctor?.id ?? ""]?.reasons ?? []);
  const visibleVitals = VITAL_FIELDS.filter(
    (vital) =>
      (
        state.doctorVitals[selectedDoctor?.id ?? ""] ?? DEFAULT_VITAL_KEYS
      ).includes(vital.key) || Boolean((draft[vital.key] ?? "").trim()),
  );
  const visibleFilled = visibleVitals.filter((vital) =>
    (draft[vital.key] ?? "").trim(),
  ).length;
  const referenceAvailable = adultReferenceEligible(patient, existing ? recordedLocalDay(existing.recordedAt) : localCalendarDay());
  const taken = readings(draft, referenceAvailable);
  const tallyNow = tally(draft, referenceAvailable);
  const filled = takenCount(draft);
  const taker = existing ? preconsultTaker(existing) : undefined;
  const takerTag = taker
    ? memberDisplayName(taker, state.signedInId)
    : "";

  if (!patient || !mayView) return null;

  const set = (key: VitalKey, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const save = () => {
    const validation = validateVitals(draft);
    if (validation) {
      setError(validation);
      return;
    }
    dispatch({
      type: "preconsultSave",
      patientId: patient.id,
      recordedAt: new Date().toISOString(),
      vitals: draft,
      note,
      reason,
    });
  };

  const clear = () => {
    setDraft(NO_VITALS);
    setNote("");
    setReason("");
    setError("");
  };

  return (
    <>
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section aria-label="Fiche de préconsultation" className="flex min-h-0 flex-1 flex-col rounded-[12px] bg-white px-[22px] py-[20px]">
        {/* the sheet scrolls under the action strip: Save is on screen at any height */}
        <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto pr-[2px]">
          {/* who, and the way out */}
          <div className="flex flex-wrap items-center gap-[8px]">
            <button
              type="button"
              onClick={leave}
              className="flex cursor-pointer items-center gap-[5px] rounded-full bg-[#f1f4f8] px-[12px] py-[7px] font-text text-[13px] font-semibold leading-none text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
            >
              <ArrowLeft aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.8} />
              {state.recordId ? "Dossier patient" : "Salle d’attente"}
            </button>
            <span className="rounded-full bg-[#eef1f5] px-[8px] py-[4px] font-text text-[12px] font-semibold uppercase leading-none tracking-[0.04em] text-[#59626e]">
              Préconsultation
            </span>
            <span className="font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
              Constantes vitales · salle d’attente
            </span>
            <span
              className={`ml-auto rounded-full px-[9px] py-[4px] font-text text-[12px] font-semibold leading-none ${
                existing
                  ? "bg-lime text-[#315610]"
                  : "bg-[#fff4e5] text-[#77480a]"
              }`}
            >
              {existing
                ? `Saisie à ${existing.at} · ${takerTag}`
                : "Pas encore saisie"}
            </span>
          </div>

          {/* the patient, and why they are here */}
          <div className="mt-[14px] flex flex-wrap items-center gap-[11px]">
            <PatientAvatar patient={patient} size={42} />
            <span className="min-w-0">
              <h1 className="font-display text-[17px] font-medium leading-none tracking-[-0.004em] text-[#050616]">
                {patient.name}
              </h1>
              <p className="mt-[5px] font-text text-[13px] leading-none tracking-[-0.01em] text-[#5c6571]">
                {patient.mrn}
              </p>
            </span>
            <span className="ml-auto flex flex-wrap items-center gap-[6px]">
              <span className="rounded-full bg-white px-[9px] py-[5px] font-text text-[12px] font-semibold leading-none text-[#5c626b] ring-inset ring-1 ring-[#e4e9f0]">
                pour {doctorTag}
                {visit ? ` · ${visit.time}` : ""}
              </span>
              {walkIn && <span className="rounded-full bg-white px-[9px] py-[5px] font-text text-[12px] text-[#77480a] ring-inset ring-1 ring-[#e4e9f0]">Sans rendez-vous{walkIn.reason ? ` · ${walkIn.reason}` : ""}</span>}
              {visit?.reason && (
                <span className="rounded-full bg-white px-[9px] py-[5px] font-text text-[12px] leading-none tracking-[-0.01em] text-[#59626e] ring-inset ring-1 ring-[#e4e9f0]">
                  {visit.reason}
                </span>
              )}
              {!mayTake && (
                <span
                  className="rounded-full bg-[#f1f4f8] px-[9px] py-[5px] font-text text-[12px] font-semibold leading-none text-[#5c6571]"
                >
                  Consultation seule
                </span>
              )}
            </span>
          </div>

          <div className="mt-[14px] grid grid-cols-1 items-start gap-[10px] lg:grid-cols-3">
            {/* the eight constants */}
            <div
              className={`${CARD} lg:col-span-2`}
              role="group"
              aria-label="Constantes"
            >
              <div className="mb-4 border-b border-[#e9edf3] pb-4">
                <Combobox id="preconsult-reason" label="Motif de consultation · facultatif" value={reason} disabled={!mayTake || !preconsultHasEncounter(state, patient.id)}
                  options={[...reasonChoices, ...(reason && !reasonChoices.some(item => item.id === reason) ? [{ id: reason, label: reason, meta: "Motif précédemment renseigné" }] : [])]}
                  onChange={setReason}
                  placeholder="Sélectionner un motif" hint={preconsultHasEncounter(state, patient.id) ? selectedDoctor && specialtyOf(selectedDoctor.unit) ? undefined : "Spécialité non reconnue : aucun motif du référentiel ne peut être proposé." : "Le motif nécessite un rendez-vous du jour ou un passage en attente identifié sans ambiguïté."} />
              </div>
              <div className="flex flex-wrap items-baseline gap-[6px]">
                <h2 className={HEADING}>Constantes</h2>
                <span className="font-text text-[12px] leading-none tabular-nums tracking-[-0.01em] text-[#5c6571]">
                  {visibleFilled} sur {visibleVitals.length} mesure(s) saisie(s)
                </span>
                <span
                  className={`ml-auto flex items-center gap-[5px] font-text text-[12px] leading-none ${
                    !referenceAvailable ? "text-[#59626e]" : tallyNow.out.length ? "text-[#8f1d18]" : "text-[#315610]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`size-[5px] rounded-full ${
                      !referenceAvailable ? "bg-[#c9ced6]" : tallyNow.out.length ? "bg-[#c9372c]" : "bg-lime"
                    }`}
                  />
                  {!referenceAvailable
                    ? "Références indisponibles pour cette mesure"
                    : filled === 0
                    ? "Aucune constante saisie"
                    : tallyNow.out.length === 0
                      ? "Aucune valeur hors des plages de démonstration"
                      : `${tallyNow.out.length} valeur(s) hors des plages de démonstration`}
                </span>
              </div>

              {!selectedDoctor && <p className="mt-1 text-[12px] text-[#805827]">Médecin non identifié sans ambiguïté : constantes par défaut affichées.</p>}
              <div className="mt-[10px] grid grid-cols-2 gap-[8px] xl:grid-cols-4">
                {visibleVitals.map((vital) => {
                  const read = taken[vital.key];
                  const ink = LEVEL_CLASS[read.level];
                  const out =
                    read.level === "warning" || read.level === "danger";
                  return (
                    <label key={vital.key}
                      className="flex flex-col gap-[4px]"
                    >
                      <span aria-hidden="true" className="min-h-[30px] font-text text-[12px] font-semibold uppercase leading-[15px] tracking-[0.05em] text-[#5c6571]">
                        {vital.key === "resp" ? "Fréq. respiratoire" : vital.label}{" "}
                        <span className="whitespace-nowrap text-[12px] font-normal normal-case tracking-normal text-[#5c6571]">{vital.unit}</span>
                      </span>
                      <input
                        aria-label={vital.label}
                        type={["bp", "temp", "weight", "height", "glucose", "waist", "headCircumference"].includes(vital.key) ? "text" : "number"}
                        step={["bp", "temp", "weight", "height", "glucose", "waist", "headCircumference"].includes(vital.key) ? undefined : "1"}
                        inputMode={vital.key === "bp" ? "text" : "decimal"}
                        value={draft[vital.key] ?? ""}
                        placeholder={vital.placeholder}
                        disabled={!mayTake}
                        onChange={(event) => {
                          set(vital.key, event.target.value);
                          setError("");
                        }}
                        className={`${FIELD} ${ink.field} clinical-touch min-w-0 text-[16px] sm:text-[14px] disabled:cursor-not-allowed disabled:bg-[#f2f4f7] disabled:text-[#5c6571]`}
                      />
                      <span
                        className={`font-text text-[12px] leading-none tracking-[-0.01em] ${
                          out ? ink.word : "text-[#5c6571]"
                        }`}
                      >
                        {read.range || "—"}
                        {out ? ` · ${read.word}` : ""}
                      </span>
                    </label>
                  );
                })}
              </div>

              {/* the line the nurse leaves for the doctor */}
              <div className="mt-[12px] flex flex-col">
                <div className="flex items-baseline gap-[6px]">
                  <span className={LABEL}>Note pour le médecin</span>
                  <span className="font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                    facultatif — apparence et propos du patient
                  </span>
                </div>
                <textarea
                  aria-label="note pour le médecin"
                  value={note}
                  disabled={!mayTake}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Oppression thoracique, phrases courtes, légère amélioration après nébulisation…"
                  className="mt-[6px] h-[132px] resize-none rounded-[8px] border border-[#75808f] bg-white px-[10px] py-[8px] font-text text-[13px] leading-[1.5] tracking-[-0.01em] text-[#232c44] transition-[border-color,box-shadow] placeholder:text-[#5c6571] focus:outline-none focus:border-[#232c44] focus:ring-2 focus:ring-[#232c44] disabled:cursor-not-allowed disabled:bg-[#f2f4f7] disabled:text-[#5c6571]"
                />
              </div>


            </div>

            {/* what the nurse needs beside the fields */}
            <div className="flex min-h-0 flex-col gap-[10px]">
              <div className={CARD}>
                <h2 className={HEADING}>Informations du dossier</h2>
                <ul className="mt-[8px] flex flex-col gap-[6px]">
                  <li className="grid grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-[10px] font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#5c626b]">
                    <span className="w-[146px] whitespace-nowrap text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">
                      Allergies
                    </span>
                    <span className="min-w-0 break-words text-[#232c44]">
                      {allergies.length
                        ? allergies.map((item) => item.name).join(" · ")
                        : "Aucune donnée enregistrée"}
                    </span>
                  </li>
                  <li className="grid grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-[10px] font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#5c626b]">
                    <span className="w-[146px] whitespace-nowrap text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">
                      Médecin référent
                    </span>
                    <span className="min-w-0 break-words text-[#232c44]">
                      {pointee
                        ? memberDisplayName(pointee, state.signedInId)
                        : "Aucun médecin désigné"}
                    </span>
                  </li>
                  <li className="grid grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-[10px] font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#5c626b]">
                    <span className="w-[146px] whitespace-nowrap text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">
                      Rendez-vous
                    </span>
                    <span className="min-w-0 break-words text-[#232c44]">
                      {walkIn ? "Sans rendez-vous" : visit
                        ? `Rendez-vous · ${visit.time}`
                        : "Absent de la liste du jour"}
                    </span>
                  </li>
                </ul>
              </div>

              {existing && (
                <div className="rounded-[10px] bg-white px-[14px] py-[12px] ring-inset ring-1 ring-[#e4e9f0]">
                  <div className="flex items-baseline gap-[6px]">
                    <h2 className={HEADING}>Déjà enregistré</h2>
                    <span className="ml-auto font-text text-[12px] leading-none tabular-nums tracking-[-0.01em] text-[#5c6571]">
                      {existing.at}
                    </span>
                  </div>
                  <p className="mt-[7px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c626b]">
                    {takerTag} a enregistré ces informations à {existing.at}. L’enregistrement crée une nouvelle version de la séance ; la vérification par le médecin n’est pas suivie.
                  </p>
                  {(state.preconsultHistory[patient.id]?.length ?? 0) > 0 && (
                    <details className="mt-[8px] font-text text-[12px] text-[#5c626b]">
                      <summary className="cursor-pointer font-semibold">
                        Versions précédentes de la séance (
                        {state.preconsultHistory[patient.id].length})
                      </summary>
                      {state.preconsultHistory[patient.id]
                        .slice()
                        .reverse()
                        .map((version, index) => (
                          <div
                            key={index}
                            className="mt-[8px] border-t border-[#eef2f7] pt-[6px]"
                          >
                            <p>
                              {state.members.find((m) => m.id === version.byId)
                                ?.name ?? "Auteur inconnu"}{" "}
                              ·{" "}
                              {version.recordedAt
                                ? new Date(version.recordedAt).toLocaleString("fr-FR")
                                : `${version.at} (donnée de démonstration)`}
                            </p>
                            <p className="mt-[4px]">
                              {VITAL_FIELDS.filter((v) =>
                                (version.vitals[v.key] ?? "").trim(),
                              )
                                .map(
                                  (v) =>
                                    `${v.label}: ${version.vitals[v.key]} ${v.unit}`,
                                )
                                .join(" · ")}
                            </p>
                            {version.note && (
                              <p className="mt-[4px] whitespace-pre-wrap break-words">
                                {version.note}
                              </p>
                            )}
                          </div>
                        ))}
                    </details>
                  )}
                  {existing.note && (
                    <p className="mt-[6px] border-t border-[#eef2f7] pt-[6px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c6571]">
                      “{existing.note}”
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* what the sheet is saying, and the way out of it */}
        </div>

        <div className="mt-[12px] flex shrink-0 flex-wrap items-center gap-[10px] rounded-[10px] bg-navy px-[14px] py-[11px] text-[#f5fdff]">
          <span className="font-text text-[12px] font-medium uppercase leading-none tracking-[0.06em] text-[#a8b2c6]">
            Préconsultation
          </span>
          <span className="font-text text-[11px] font-semibold leading-none tracking-[-0.02em]">
            {visibleFilled} sur {visibleVitals.length} constants
            {tallyNow.out.length > 0 &&
              ` · ${tallyNow.out
                .map(
                  (key) =>
                    `${VITAL_FIELDS.find((vital) => vital.key === key)?.short} ${
                      tallyNow.readings[key].word
                    }`,
                )
                .join(" · ")}`}
          </span>
          {error ? (
            <span
              role="alert"
              className="font-text text-[12px] leading-none tracking-[-0.01em] text-[#ffd0a8]"
            >
              {error}
            </span>
          ) : (
            <span className="font-text text-[12px] leading-none tracking-[-0.01em] text-[#a8b2c6]">
              {mayTake
                ? existing
                  ? `Saisie par ${takerTag || memberDisplayName(me, state.signedInId)} · ${existing.at} · vérification non enregistrée`
                  : null
                : "Vous pouvez consulter cette fiche sans la modifier."}
            </span>
          )}
          <span className="ml-auto flex items-center gap-[6px]">
            {mayTake && (
              <button
                type="button"
                ref={clearButton}
                onClick={() => setConfirmClear(true)}
                className="cursor-pointer rounded-full bg-white/10 px-[11px] py-[6px] font-text text-[12px] font-semibold leading-none text-[#e6eff9] transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Effacer les champs
              </button>
            )}
            <button
              type="button"
              disabled={!mayTake}
              onClick={save}
              className="cursor-pointer rounded-full bg-white px-[14px] py-[6px] font-text text-[12px] font-semibold leading-none text-[#0a1024] transition-[filter,transform] hover:bg-[#eef2f7] active:scale-[0.99] disabled:cursor-default disabled:bg-white/20 disabled:text-[#a8b2c6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {existing ? "Enregistrer une nouvelle version" : "Enregistrer les constantes"}
            </button>
          </span>
        </div>

      </section>
    </div>
    <AlertDialog open={confirmLeave} onOpenChange={(open) => { setConfirmLeave(open); if (!open) pendingLeave.current = null; }}>
      <AlertDialogContent onCloseAutoFocus={(event) => { event.preventDefault(); leaveFocus.current?.focus(); }}>
        <div className="shrink-0 border-b border-[#eef1f5] px-5 pb-[13px] pt-4">
          <AlertDialogTitle>Abandonner les modifications ?</AlertDialogTitle>
        </div>
        <div className="min-h-0 overflow-y-auto px-5 py-4">
          <AlertDialogDescription>Les modifications non enregistrées du motif, des constantes et de la note seront perdues. Les informations déjà enregistrées restent inchangées.</AlertDialogDescription>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2 border-t border-[#eef1f5] px-5 py-[13px] sm:flex-row sm:justify-end">
          <AlertDialogCancel className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Continuer la saisie</AlertDialogCancel>
          <AlertDialogAction onClick={() => { const proceed = pendingLeave.current; pendingLeave.current = null; proceed?.(); }} className="clinical-touch min-h-[40px] rounded-full bg-[#9b1c1c] px-4 text-[13px] font-semibold text-white hover:bg-[#7f1d1d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9b1c1c]">Abandonner les modifications</AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
    <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
      <AlertDialogContent onCloseAutoFocus={(event) => { event.preventDefault(); clearButton.current?.focus(); }}>
        <div className="shrink-0 border-b border-[#eef1f5] px-5 pb-[13px] pt-4">
          <AlertDialogTitle>Effacer les champs ?</AlertDialogTitle>
        </div>
        <div className="min-h-0 overflow-y-auto px-5 py-4">
          <AlertDialogDescription>Le motif, les constantes et la note de ce brouillon seront effacés. Les informations déjà enregistrées restent inchangées.</AlertDialogDescription>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2 border-t border-[#eef1f5] px-5 py-[13px] sm:flex-row sm:justify-end">
          <AlertDialogCancel className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Conserver les champs</AlertDialogCancel>
          <AlertDialogAction onClick={clear} className="clinical-touch min-h-[40px] rounded-full bg-[#9b1c1c] px-4 text-[13px] font-semibold text-white hover:bg-[#7f1d1d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9b1c1c]">Effacer les champs</AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
