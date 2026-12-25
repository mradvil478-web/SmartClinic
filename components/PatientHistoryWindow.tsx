"use client";
import { memberDisplayName } from "@/lib/member-display";

import { PatientAvatar } from "./PatientAvatar";
import { AddAllergyDialog } from "./AddAllergyDialog";
import { AddPathologyDialog } from "./AddPathologyDialog";
import { ClinicalCorrectionDialog } from "./ClinicalCorrectionDialog";
import { clinicalClock } from "@/lib/clinical-clock";
import { Combobox } from "./Combobox";
import { Textarea } from "@/components/ui/textarea";
import { CLINICAL_STATUSES, CLINICAL_STATUS_LABELS, CLINICAL_STATUS_DESCRIPTIONS, clinicalStatusOf, isActiveClinicalStatus, type ClinicalStatus, type RecordedClinicalStatus } from "@/lib/pathology-status";
import { Button } from "@/components/ui/button";
import { FollowUpToggle } from "./FollowUpToggle";
import { Badge } from "@/components/ui/badge";
import { Modal } from "./Modal";
import { ArrowLeft, Plus, Trash2, Pencil } from "lucide-react";
import { motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";

/* "History": the page the record opens on what the patient reacts to and what they went through.
   Left, the allergens — an allergy and an intolerance told apart, with the reaction, the day it was
   written down and the doctor who wrote it; beside them the pathologies, active ones above the
   cured ones, each with its own signed actions. Nothing here is one doctor's: the page signs every
   action with the doctor who took it, and the cabinet reads the same list. */

import { useEffect, useMemo, useState } from "react";

import {
  allergiesOf,
  fileOf,
  type Allergen,
  type Pathology,
  type PathologyEventKind,
} from "@/lib/mock-data";
import {
  ALLERGEN_KIND,
  PATHOLOGY_KIND,
  useDashboard,
} from "@/lib/dashboard-context";

const CARD =
  "rounded-[10px] bg-[#f7f9fb] px-[14px] py-[12px] ring-inset ring-1 ring-[#eef2f7]";
const HEADING =
  "font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]";
const SMALL_BUTTON =
  "clinical-touch min-h-[40px] cursor-pointer rounded-full bg-white px-[8px] py-[4px] font-text text-[12px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0] transition-colors hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";

/** Formate une date complète selon les usages français. */
function dayLong(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Affiche la date sans l’année lorsqu’elle appartient à l’année courante du cabinet. */
function dayOn(iso: string) {
  const short = new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
  return iso.slice(0, 4) === clinicalClock().date.slice(0, 4)
    ? short
    : `${short} ${iso.slice(0, 4)}`;
}



export function PatientHistoryWindow() {
  const { state, dispatch, can } = useDashboard();
  const reduceMotion = useSafeReducedMotion();
  const mayEdit = can("records.edit");

  const patient = state.patients.find(
    (item) => item.id === state.historyPatientId,
  );
  /* Whoever is signed in signs what the page writes — the cabinet's record, one doctor's name on
     each action. */
  const doctor =
    state.members.find(
      (item) => item.id === state.signedInId,
    ) ?? null;

  const [pendingAction, setPendingAction] = useState<
    {kind: "remove"; item: Allergen} | {kind: "status"; item: Pathology; previous: RecordedClinicalStatus} | null
  >(null);
  const [actionError, setActionError] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [allergyDialog, setAllergyDialog] = useState(false);
  const [pathologyDialog, setPathologyDialog] = useState(false);
  const [correction, setCorrection] = useState<{kind: "allergy"; item: Allergen} | {kind: "pathology"; item: Pathology} | null>(null);

  /* Escape leaves the page, back to the record it was opened from */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || allergyDialog || pathologyDialog || correction || pendingAction) return;
      dispatch({ type: "history", patientId: null });
      requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[aria-label="Actions du patient"]')?.focus({ preventScroll: true }));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dispatch, allergyDialog, pathologyDialog, correction, pendingAction]);

  const allergies = useMemo(
    () => allergiesOf(patient ? fileOf(patient).allergies : []),
    [patient],
  );
  const pathologies = useMemo(
    () => (patient ? (fileOf(patient).pathologies ?? []) : []),
    [patient],
  );
  const invalidAllergies = (patient ? fileOf(patient).allergies ?? [] : []).filter(item => item.enteredInError);
  const active = pathologies.filter((item) => isActiveClinicalStatus(clinicalStatusOf(item)));
  const other = pathologies.filter((item) => !isActiveClinicalStatus(clinicalStatusOf(item)));

  if (!patient) return null;

  const memberOf = (id: string) => state.members.find((item) => item.id === id);
  const nameOfDoctor = (id: string) => {
    const member = memberOf(id);
    if (!member) return "Non attribué";
    return memberDisplayName(member, state.signedInId);
  };
  const allergyCount = allergies.filter(
    (item) => item.kind === "allergy",
  ).length;
  const intoleranceCount = allergies.filter(item => item.kind === "intolerance").length;
  const unknownCount = allergies.filter(item => item.kind === "unknown").length;

  const record = (
    item: Pathology,
    action: PathologyEventKind,
    note: string,
    clinicalStatus?: ClinicalStatus,
  ) => {
    dispatch({
      type: "pathologyEvent",
      patientId: patient.id,
      id: item.id,
      event: {
        id: `pe-status-${crypto.randomUUID()}`,
        date: clinicalClock().date,
        time: clinicalClock().time,
        kind: action,
        clinicalStatus,
        note,
        doctorId: doctor?.id ?? "",
      },
    });
  };

  const askAction = (action: NonNullable<typeof pendingAction>) => {

    setActionError("");
    setSelectedStatus("");
    setStatusNote("");
    setPendingAction(action);
  };
  const submitAction = (event: React.FormEvent) => {
    event.preventDefault();
    if (!pendingAction || !mayEdit || !doctor) return;
    if (pendingAction.kind === "remove") {
      if (!statusNote.trim()) { setActionError("Indiquez le motif de la saisie erronée."); return; }
      if (allergies.some((item) => item.id === pendingAction.item.id))
        dispatch({ type: "allergyRemove", patientId: patient.id, id: pendingAction.item.id, reason: statusNote.trim() });
    } else {
      const current = pathologies.find((item) => item.id === pendingAction.item.id);
      if (!current || clinicalStatusOf(current) !== pendingAction.previous) {
        setActionError("La pathologie a changé. Fermez cette fenêtre et vérifiez son état avant de continuer.");
        return;
      }
      if (!CLINICAL_STATUSES.includes(selectedStatus as ClinicalStatus) || selectedStatus === pendingAction.previous) {
        setActionError("Choisissez un statut différent du statut actuel.");
        return;
      }
      const status = selectedStatus as ClinicalStatus;
      record(current, "status-changed", statusNote.trim() || `Statut clinique : ${CLINICAL_STATUS_LABELS[status]}`, status);
    }
    setPendingAction(null);
    requestAnimationFrame(() => document.getElementById("history-content")?.focus({ preventScroll: true }));
  };
  const patientName = patient.name;
  const auditValue = (value: string) => { try { const parsed = JSON.parse(value); if (parsed && typeof parsed === 'object' && typeof parsed.name === 'string') return `${parsed.name} · ${ALLERGEN_KIND[parsed.kind as keyof typeof ALLERGEN_KIND]?.label ?? 'Type inconnu'} · ${parsed.reaction || 'Réaction non précisée'}`; } catch { /* Une pathologie est enregistrée sous forme de libellé simple. */ } return value; };
  const auditTrail = (entries: import("@/lib/mock-data").ClinicalAuditEntry[] | undefined) => entries?.length ? <details className="w-full rounded-md bg-[#f7f9fb] p-2 text-[12px]"><summary className="cursor-pointer font-semibold">Historique des corrections · {entries.length}</summary><ul className="mt-2 space-y-2">{entries.map((entry, index) => <li key={`${entry.at}-${index}`} className="break-words"><span>{new Date(entry.at).toLocaleString("fr-FR")} · {nameOfDoctor(entry.actorId)} · {entry.action === 'entered-in-error' ? 'Saisie erronée' : entry.action === 'follow-up' ? 'Suivi modifié' : 'Correction'}</span><span className="block">Avant : {auditValue(entry.before)}</span>{entry.after && <span className="block">Après : {auditValue(entry.after)}</span>}<span className="block">Motif : {entry.reason}</span></li>)}</ul></details> : null;

  /** The actions under a pathology: what was done to it, oldest first, and who did it. */
  const trail = (item: Pathology) => (
    <details open className="mt-[5px]"><summary className="cursor-pointer text-[12px] font-semibold text-[#59626e]">Historique · {item.events.length} {item.events.length === 1 ? "événement" : "événements"}</summary><ol className="mt-[5px] flex flex-col gap-[3px] border-t border-dashed border-[#e1e6ee] pt-[5px]">
      {item.events.map((entry) => (
        <li
          key={entry.id}
          className="flex flex-wrap items-baseline gap-[5px] font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]"
        >
          <span className="shrink-0 tabular-nums text-[#5c626b]">
            {entry.clinicalDateUnknown ? `Saisi le ${dayOn(entry.date)}` : dayOn(entry.date)} {entry.time}
          </span>
          <span
            className={`shrink-0 rounded-full px-[5px] py-[2px] text-[12px] font-semibold ${PATHOLOGY_KIND[entry.kind].className}`}
          >
            {entry.kind === "status-changed" && entry.clinicalStatus ? CLINICAL_STATUS_LABELS[entry.clinicalStatus] : PATHOLOGY_KIND[entry.kind].label}
          </span>
          <span className="min-w-0 flex-1 whitespace-pre-wrap break-words leading-[1.4]">{entry.note}</span>
          <span className="shrink-0 text-[#5c6571]">
            {nameOfDoctor(entry.doctorId)}
          </span>
        </li>
      ))}
    </ol></details>
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section role="region" aria-label="Allergies et antécédents" className="flex min-h-0 min-w-0 flex-1 flex-col rounded-[12px] bg-white px-[22px] py-[20px]">
        {/* who, and the way out */}
        <div className="flex flex-wrap items-center gap-[8px]">
          <button
            type="button"
            aria-label="Retour au dossier patient"
            onClick={() => { dispatch({ type: "record", id: patient.id }); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[aria-label="Actions du patient"]')?.focus({ preventScroll: true })); }}
            className="clinical-touch flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#f1f4f8] text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
          >
            <ArrowLeft aria-hidden="true" className="size-[16px] shrink-0" strokeWidth={1.75} />
          </button>
          <span className="flex min-w-0 flex-wrap items-center gap-[7px] rounded-full bg-[#f7f9fb] px-[9px] py-[5px] ring-inset ring-1 ring-[#eef2f7]">
            <PatientAvatar patient={patient} size={20} />
            <span className="break-words font-text text-[13px] font-semibold leading-[1.35] tracking-[-0.02em] text-[#050515]">
              {patientName}
            </span>
            <span className="shrink-0 font-text text-[12px] leading-none tracking-[0.02em] text-[#5c6571]">
              {patient.mrn}
            </span>
          </span>

          <span className="ml-auto flex flex-wrap items-center gap-[6px]">
            <h1 className="rounded-full bg-[#eef1f5] px-[10px] py-[5px] font-text text-[12px] font-semibold uppercase leading-none tracking-[0.04em] text-[#59626e]">
              Allergies et antécédents
            </h1>
            <span className="font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
              {allergies.length}{" "}
              {allergies.length === 1 ? "allergène" : "allergènes"} ·{" "}
              {active.length} {active.length === 1 ? "pathologie active" : "pathologies actives"} · {other.length} {other.length === 1 ? "autre statut" : "autres statuts"}
            </span>
          </span>
        </div>

        {/* Les allergies et les pathologies restent distinctes ; les événements propres à chaque pathologie sont conservés. */}
        <div id="history-content" role="region" aria-label="Contenu allergies et antécédents" tabIndex={0} className="scroll-thin mt-[14px] grid min-h-0 flex-1 content-start grid-cols-1 gap-[10px] overflow-y-auto pb-24 [scroll-padding-bottom:100px] lg:grid-cols-2">
          {/* what the patient reacts to */}
          <div
            className={`${CARD} flex min-w-0 flex-col`}
          >
            <div className="flex flex-wrap items-baseline gap-[6px]">
              <p className={HEADING}>Allergies et intolérances</p>
              <span className="ml-auto font-text text-[12px] leading-none tabular-nums tracking-[-0.01em] text-[#5c6571]">
                {allergyCount} {allergyCount === 1 ? "allergie" : "allergies"} ·{" "}
                {intoleranceCount}{" "}
                {intoleranceCount === 1 ? "intolérance" : "intolérances"} · {unknownCount} mécanisme inconnu
              </span>
            </div>

            {mayEdit && <Button type="button" variant="secondary" size={null} onClick={() => setAllergyDialog(true)} className="clinical-touch mt-3 min-h-[40px] w-fit max-w-full whitespace-normal rounded-full bg-white px-3 py-2 text-left text-[13px] font-semibold leading-[1.35] text-[#232c44] ring-1 ring-inset ring-[#e4e9f0]"><Plus aria-hidden="true" className="size-4" /> Ajouter une allergie ou intolérance</Button>}

            {allergies.length === 0 ? (
              <p className="mt-[9px] rounded-[8px] bg-white px-[10px] py-[9px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c6571] ring-inset ring-1 ring-[#eef2f7]">
                Aucune allergie ni intolérance renseignée au dossier.
              </p>
            ) : (
              <ul className="mt-[9px] flex flex-col gap-[5px]">
                {allergies.map((item) => {
                  const kindOf = ALLERGEN_KIND[item.kind];
                  return (
                    <motion.li
                      key={item.id}
                      initial={reduceMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: reduceMotion ? 0 : 0.12 }}
                      className="flex flex-wrap items-center gap-[8px] rounded-[8px] bg-white px-[10px] py-[8px] ring-inset ring-1 ring-[#eef2f7]"
                    >
                      <span
                        className={`flex size-[18px] shrink-0 items-center justify-center rounded-full font-text text-[12px] font-semibold leading-none ${kindOf.className}`}
                        aria-hidden="true"
                      >
                        {kindOf.short}
                      </span>
                      <span className="min-w-0 flex-1 basis-[calc(100%-28px)] sm:basis-0">
                        <span className="flex flex-wrap items-baseline gap-[5px]">
                          <span className="break-words font-text text-[13px] font-semibold leading-[1.35] tracking-[-0.02em] text-[#050515]">
                            {item.name}
                          </span>
                          <Badge variant="outline" className={`border-0 rounded-full px-[6px] py-[2px] font-text text-[12px] font-semibold leading-none tracking-[-0.02em] ${kindOf.className}`}>
                            {kindOf.label}
                          </Badge>
                        </span>
                        <span className="mt-[4px] block break-words font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
                          {item.reaction || "Réaction non précisée"} · Gravité : {item.reactionSeverity === 'mild' ? 'légère' : item.reactionSeverity === 'moderate' ? 'modérée' : item.reactionSeverity === 'severe' ? 'grave' : 'non précisée'} · {item.reactionDate ? `Réaction le ${dayLong(item.reactionDate)}` : "Date de réaction non renseignée"} · {item.since ? `Au dossier depuis le ${dayLong(item.since)}` : "Date de saisie non renseignée"} ·{" "}
                          {nameOfDoctor(item.doctorId)}
                        </span>
                      </span>
                      {mayEdit && doctor?.role === "doctor" && <button type="button" aria-label={`Modifier ${item.name}`} onClick={() => {  setCorrection({kind: "allergy", item}); }} className={`${SMALL_BUTTON} clinical-touch min-h-[40px]`}><Pencil aria-hidden="true" className="mr-1 inline size-[13px]" />Modifier</button>}
                      {mayEdit && <button
                        type="button"
                        onClick={() => askAction({ kind: "remove", item })}
                        aria-label={`Retirer ${item.name} du dossier`}
                        className="clinical-touch min-h-[40px] shrink-0 cursor-pointer rounded-full bg-white px-[8px] py-[4px] font-text text-[12px] font-semibold leading-none text-[#9b1c1c] ring-inset ring-1 ring-[#f0d6d4] transition-colors hover:bg-[#fdf2f1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9b1c1c]"
                      >
                        <Trash2 aria-hidden="true" className="mr-[4px] inline size-[10px]" strokeWidth={1.75} />Retirer (erreur)
                      </button>}
                      {auditTrail(item.audit)}
                    </motion.li>
                  );
                })}
              </ul>
            )}
            {invalidAllergies.length > 0 && <details className="mt-3 rounded-md bg-white p-3 text-[12px]"><summary className="cursor-pointer font-semibold">Saisies erronées · {invalidAllergies.length}</summary>{invalidAllergies.map(item => <div key={item.id} className="mt-2"><p className="font-semibold">{item.name} · saisie erronée</p>{auditTrail(item.audit)}</div>)}</details>}

          </div>

          <div className={`${CARD} flex min-w-0 flex-col`}>
            <div className="flex flex-wrap items-baseline gap-[6px]">
              <p className={HEADING}>Pathologies</p>
              <span className="ml-auto font-text text-[12px] text-[#5c6571]">{pathologies.length} {pathologies.length === 1 ? "pathologie" : "pathologies"}</span>
            </div>
            {mayEdit && <Button type="button" variant="secondary" size={null} onClick={() => setPathologyDialog(true)} className="clinical-touch mt-3 min-h-[40px] w-fit max-w-full whitespace-normal rounded-full bg-white px-3 py-2 text-left text-[13px] font-semibold leading-[1.35] text-[#232c44] ring-1 ring-inset ring-[#e4e9f0]"><Plus aria-hidden="true" className="size-4" /> Ajouter une pathologie</Button>}
            {([['Actives', active], ['Autres statuts', other]] as const).map(([title, items]) => <div key={title}>
              <p className="mt-[12px] font-text text-[12px] font-semibold uppercase tracking-[0.05em] text-[#59626e]">{title} · {items.length}</p>
              {items.length === 0 ? <p className="mt-[6px] text-[12px] text-[#5c6571]">{title === 'Actives' ? 'Aucune pathologie active renseignée.' : 'Aucune pathologie avec un autre statut.'}</p> : <ul className="mt-[6px] flex flex-col gap-[5px]">{items.map(item => {
                const status = clinicalStatusOf(item);
                return <li key={item.id} className="rounded-[8px] bg-white px-[10px] py-[8px] ring-inset ring-1 ring-[#eef2f7]">
                  <div className="flex flex-wrap items-center gap-[8px]">
                    <span className="min-w-0 flex-1 basis-full sm:basis-0">
                      <span className="flex flex-wrap items-baseline gap-[5px]"><span className="break-words font-text text-[13px] font-semibold leading-[1.35] text-[#050515]">{item.name}</span><span className={`rounded-full px-[6px] py-[2px] text-[12px] font-semibold ${isActiveClinicalStatus(status) ? 'bg-lime text-[#315610]' : 'bg-[#e6eaf0] text-[#3f4652]'}`}>{CLINICAL_STATUS_LABELS[status]}</span></span>
                      <span className="mt-[4px] block break-words text-[12px] leading-[1.4] text-[#5c6571]">{item.events[0]?.date && !item.events[0].clinicalDateUnknown ? `Diagnostic initial du ${dayLong(item.events[0].date)}` : 'Date du diagnostic non renseignée'} · {nameOfDoctor(item.events[0]?.doctorId ?? '')} · {item.events.length} {item.events.length === 1 ? 'événement' : 'événements'}</span>
                    </span>
                    {mayEdit && <span className="flex flex-wrap gap-[4px]">{doctor?.role === 'doctor' && <button type="button" aria-label={`Modifier ${item.name}`} onClick={() => setCorrection({kind:'pathology', item})} className={SMALL_BUTTON}><Pencil aria-hidden="true" className="mr-1 inline size-[13px]" />Modifier</button>}<button type="button" aria-label={`Modifier le statut de ${item.name}`} onClick={() => askAction({kind:'status', item, previous:status})} className={SMALL_BUTTON}>Modifier le statut</button><FollowUpToggle name={item.name} followed={item.careFollowUp ?? isActiveClinicalStatus(status)} onChange={enabled => dispatch({type:'pathologyFollowUp',patientId:patient.id,id:item.id,enabled})} /></span>}
                  </div>{!mayEdit && <div className="mt-2 text-[12px]">{(item.careFollowUp ?? isActiveClinicalStatus(status)) ? "Suivi" : "Non suivi"}</div>}{trail(item)}{auditTrail(item.audit)}
                </li>;
              })}</ul>}
            </div>)}
          </div>
        </div>

      </section>
      <Modal open={!!pendingAction} touchClose onClose={() => setPendingAction(null)} onSubmit={submitAction} labelledBy="history-action-title"
        title={pendingAction?.kind === 'remove' ? 'Retirer cette allergie ou intolérance ?' : 'Modifier le statut clinique'}
        subtitle={`${patient.name} · ${patient.mrn}`}
        footer={<div className="ml-auto flex w-full flex-col gap-2 sm:w-auto sm:flex-row"><Button type="button" variant="secondary" size={null} onClick={() => setPendingAction(null)} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Annuler</Button><Button type="submit" size={null} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white">{pendingAction?.kind === 'remove' ? 'Confirmer le retrait' : 'Enregistrer le statut'}</Button></div>}>
        {pendingAction && <div className="space-y-3 px-5 py-4 text-[13px] leading-[1.45] text-[#232c44]">
          <p className="font-semibold break-words">{pendingAction.item.name}</p>
          {pendingAction.kind === 'remove' ? <><p>Cette information sera signalée comme saisie erronée et masquée des allergies actives. Ce retrait n’indique pas que l’allergie a disparu.</p><label htmlFor="allergy-error-reason" className="block font-semibold">Motif de la correction *</label><Textarea id="allergy-error-reason" value={statusNote} onChange={e=>setStatusNote(e.target.value)} rows={2} className="bg-white" /></> : <>
            <p>Statut actuel : <strong>{CLINICAL_STATUS_LABELS[pendingAction.previous]}</strong></p>
            <Combobox id="pathology-status" label="Nouveau statut clinique" required value={selectedStatus} options={CLINICAL_STATUSES.filter(status => status !== pendingAction.previous).map(status => ({id:status, label:CLINICAL_STATUS_LABELS[status], meta:CLINICAL_STATUS_DESCRIPTIONS[status]}))} onChange={setSelectedStatus} placeholder="Choisir un statut…" />
            {selectedStatus && <p>{CLINICAL_STATUS_DESCRIPTIONS[selectedStatus as ClinicalStatus]}</p>}
            <div><label htmlFor="pathology-status-note" className="block font-semibold">Précisions <span className="font-normal">· facultatif</span></label><Textarea id="pathology-status-note" value={statusNote} onChange={event => setStatusNote(event.target.value)} rows={2} className="mt-1 bg-white" /></div>
            <p className="text-[#5c6571]">Choisissez selon votre évaluation clinique. Le statut clinique et l’inclusion dans les suivis sont distincts. Une rémission peut nécessiter un suivi.</p>
          </>}
          {actionError && <p role="alert" className="font-semibold text-[#9b1c1c]">{actionError}</p>}
          <p className="text-[#5c6571]">Les modifications sont conservées uniquement pendant cette session de démonstration.</p>
        </div>}
      </Modal>
      <AddAllergyDialog open={allergyDialog} onClose={() => setAllergyDialog(false)} patientId={patient.id} patientName={patient.name} taken={allergies.map(item => item.name)} />
      <AddPathologyDialog open={pathologyDialog} onClose={() => setPathologyDialog(false)} patientId={patient.id} patientName={patient.name} taken={pathologies} />
      {correction && <ClinicalCorrectionDialog key={`${correction.kind}-${correction.item.id}`} patientId={patient.id} correction={correction} taken={(correction.kind === "allergy" ? allergies : pathologies).filter(item => item.id !== correction.item.id).map(item => item.name)} onClose={() => setCorrection(null)} />}
    </div>
  );
}
