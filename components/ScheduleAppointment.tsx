"use client";
import { doctorUnavailable } from "@/lib/doctor-absence";
import { doctorSchedule } from "@/lib/agenda-slots";
import { useDiscardChanges } from "./DiscardChangesDialog";
import { memberDisplayName } from "@/lib/member-display";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, CalendarDays, Clock3, LockKeyhole, Timer, UserPlus } from "lucide-react";

import { Combobox } from "./Combobox";
import { SearchSelect } from "./SearchSelect";

/* One appointment of the week, opened from the week grid: who it is for, when and with whom, the
   free slots of that doctor it can slide into, and the two ways out — move it or cancel it. The
   same sheet books a free slot, from a date, a time and a patient of the panel. */
import { useEffect, useRef, useState } from "react";

import { useDashboard } from "@/lib/dashboard-context";
import type { Member, Patient, ScheduleSlot } from "@/lib/mock-data";
import { Modal } from "./Modal";
import { PatientPicker } from "./PatientPicker";
import { DatePicker } from "./DatePicker";

/** "2026-10-20" -> "Tue 20 Oct" */
function dayLabel(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
}

/** Formate une heure au format 24 heures, courant en français. */
function clock(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

const FIELD =
  "w-full rounded-[8px] border border-[#e0e5ec] bg-white px-[10px] py-[8px] font-text text-[13px] leading-none text-[#050515] outline-none transition-colors hover:border-[#c9d1db] focus-visible:border-[#232c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";

/**
 * The appointment sheet. With a patient it adjusts an existing appointment; without one it books
 * the slot. Moving applies at once — the free slot the desk picks is the answer — so the sheet
 * carries no Save button, only the two destructive ways out of an appointment.
 */
export function ScheduleAppointment({
  slot,
  patient,
  presetPatient,
  doctor,
  doctorId,
  doctors,
  roomOf,
  freeSlots,
  patients,
  busy,
  onBook,
  onMove,
  onCancel,
  onDoctor,
  onOpenRecord,
  onClose,
  editable = true,
  durationMinutes,
  isAvailable,
}: {
  slot: ScheduleSlot;
  /** the patient of the appointment, or undefined when the slot is free */
  patient?: Patient;
  presetPatient?: Patient;
  /** the name of the doctor the appointment is with */
  doctor: string;
  /** that doctor's id: the slot's own until the desk gives it another */
  doctorId: string;
  /** the clinic's doctors, to hand the appointment to another of them */
  doctors: Member[];
  /** the room each doctor sits in, as Settings has it */
  roomOf: (doctorId: string) => string;
  /** the free slots this week the appointment can slide into */
  freeSlots: ScheduleSlot[];
  /** the panel, for the patient picker */
  patients: Patient[];
  /** patients already holding an appointment this week */
  busy: string[];
  onBook: (patientId: string, doctorId: string) => void;
  onMove: (slotId: string) => void;
  onCancel: () => void;
  /** an existing appointment handed to another doctor */
  onDoctor: (doctorId: string) => void;
  onOpenRecord?: (patientId: string) => void;
  onClose: () => void;
  /** Whether this user may change or cancel an existing appointment. */
  editable?: boolean;
  durationMinutes?: number;
  isAvailable?: (patientId: string, doctorId: string) => boolean;
}) {
  // Ne jamais présélectionner un patient inconnu lors d’une réservation.
  const [picked, setPicked] = useState(patient?.id ?? presetPatient?.id ?? "");
  /* who takes a free slot: the one it was drawn for until the desk says otherwise */
  const [chosenDoctor, setChosenDoctor] = useState(doctorId);
  const [patientQuery, setPatientQuery] = useState("");
  const [doctorQuery, setDoctorQuery] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [moveDate, setMoveDate] = useState("");
  useEffect(() => { setMoveDate(""); }, [slot.id, doctorId]);
  const availableDays = [...new Set(freeSlots.map(item => item.date))].sort();
  const daySlots = freeSlots.filter(item => item.date === moveDate);

  const { requestClose, dialog: discardDialog } = useDiscardChanges(!patient && (chosenDoctor !== doctorId || picked !== (presetPatient?.id ?? "") || !!patientQuery || !!doctorQuery), onClose);
  const keepAppointment = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (confirmCancel) keepAppointment.current?.focus(); }, [confirmCancel]);

  useEffect(() => {
    setPicked(patient?.id ?? presetPatient?.id ?? "");
  }, [patient?.id, presetPatient?.id]);

  useEffect(() => {
    setChosenDoctor(doctorId);
  }, [doctorId]);

  /* the room and the length are the practice's, set in Settings */
  const { state, can, dispatch } = useDashboard();
  const [creatingPatient, setCreatingPatient] = useState(false);
  const creation = useRef<{ ids: Set<string>; opened: boolean } | null>(null);
  useEffect(() => {
    const pending = creation.current;
    if (!pending) return;
    if (state.patientDialogOpen) { pending.opened = true; return; }
    if (!pending.opened) return;
    const added = state.patients.find(item => !pending.ids.has(item.id));
    if (added) setPicked(added.id);
    creation.current = null;
    setCreatingPatient(false);
  }, [state.patientDialogOpen, state.patients]);
  const startPatientCreation = () => {
    if (!can("patients.register")) return;
    creation.current = { ids: new Set(state.patients.map(item => item.id)), opened: false };
    setCreatingPatient(true);
    dispatch({ type: "patientDialog", open: true });
  };
  const who = doctors.find((m) => m.id === (patient ? doctorId : chosenDoctor));
  const room = roomOf(patient ? doctorId : chosenDoctor);
  const nameOf = (member?: Member) => (member ? memberDisplayName(member, state.signedInId) : doctor);

  const facts: [string, string][] = [
    ["Jour", dayLabel(slot.date)],
    ["Heure", clock(slot.time)],
    ["Durée", `${patient ? (durationMinutes ?? state.slotMinutes) : doctorSchedule(state, chosenDoctor).slotMinutes} min`],
    ["Médecin", patient ? doctor : nameOf(who)],
    ["Salle de consultation", room],
  ];

  /** Sélection rapide pour une petite équipe, recherche au-delà de quatre médecins. */
  const doctorField = (value: string, onChange: (id: string) => void) => {
    const roomHint = room === "Accueil"
      ? "Aucune salle de consultation attribuée — le patient sera appelé à l’accueil"
      : room;
    if (doctors.length > 4) return (
      <div className="mt-[12px]">
        <Combobox id="appointment-doctor" label="Médecin" value={value}
          options={doctors.map((member) => ({ id: member.id, label: `${memberDisplayName(member, state.signedInId)} — ${member.unit}`, keywords: `${member.name} ${member.unit}` }))}
          onChange={(id) => { setDoctorQuery(""); onChange(id); }} onInputEdit={setDoctorQuery} placeholder="Rechercher un médecin…" emptyLabel="Aucun médecin correspondant" fieldClassName={FIELD} hint={roomHint} />
      </div>
    );
    const currentAvailable = doctors.some((member) => member.id === value);
    return (
      <div className="mt-[12px]">
        <p id="appointment-doctor-label" className="font-text text-[12px] font-semibold uppercase tracking-[0.06em] text-[#5c6571]">Médecin</p>
        {!currentAvailable && patient && <p className="mt-[7px] font-text text-[13px] text-[#697586]">Médecin actuel : {doctor} (indisponible)</p>}
        {doctors.length === 0 ? (
          <p className="mt-[7px] font-text text-[13px] text-[#9b1c1c]">Aucun médecin disponible pour la réservation.</p>
        ) : doctors.length === 1 && currentAvailable ? (
          <p className="mt-[7px] rounded-[8px] bg-[#f7f9fb] px-[12px] py-[10px] font-text text-[13px] font-semibold leading-[1.4] text-[#232c44]">{memberDisplayName(doctors[0], state.signedInId)} · {doctors[0].unit}</p>
        ) : (
          <div role="group" aria-labelledby="appointment-doctor-label" className="mt-[7px] flex flex-wrap gap-[6px]">
            {doctors.map((member) => (
              <button key={member.id} type="button" aria-pressed={member.id === value} onClick={() => onChange(member.id)} className={`min-h-[34px] rounded-full px-[12px] py-[7px] text-left font-text text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${member.id === value ? "bg-navy text-white" : "bg-white text-[#566276] ring-1 ring-inset ring-[#dce3eb] hover:bg-[#f1f4f8]"}`}>
                {memberDisplayName(member, state.signedInId)}
              </button>
            ))}
          </div>
        )}
        {value && <p className="mt-[6px] font-text text-[12px] leading-[1.4] text-[#5c6571]">{room !== "Accueil" ? "Salle de consultation : " : ""}{roomHint}</p>}
      </div>
    );
  };

  return (
    <><Modal
      open={!creatingPatient}
      compact={confirmCancel}
      allowPopovers
      onClose={confirmCancel ? () => setConfirmCancel(false) : requestClose}
      labelledBy="appointment-title"
      title={confirmCancel ? "Confirmer l’annulation" : patient ? "Rendez-vous" : "Nouveau rendez-vous"}
      subtitle={
        patient
          ? `${patient.name} · ${patient.mrn}`
          : `Créneau libre · ${dayLabel(slot.date)} · ${clock(slot.time)}`
      }
      footer={
        <>
          {confirmCancel ? (
            <div className="flex w-full flex-col gap-[8px] sm:flex-row sm:justify-end">
              <button ref={keepAppointment} type="button" onClick={() => setConfirmCancel(false)} className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-[#f1f4f8] px-[12px] py-[7px] font-text text-[13px] font-semibold text-[#232c44] focus-visible:outline-2 focus-visible:outline-[#232c44]">Conserver le rendez-vous</button>
              <button type="button" onClick={onCancel} className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-[#9b1c1c] px-[12px] py-[7px] font-text text-[13px] font-semibold text-white hover:bg-[#7f1d1d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9b1c1c]">Confirmer l’annulation</button>
            </div>
          ) : <>
          {patient && editable && (
            <button
              type="button"
              onClick={() => setConfirmCancel(true)}
              className="clinical-touch min-h-[40px] cursor-pointer rounded-full px-[12px] py-[7px] font-text text-[12px] font-semibold leading-none text-[#9b1c1c] transition-colors hover:bg-[#fde2e1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9b1c1c]"
            >
              Annuler le rendez-vous
            </button>
          )}
          <div className="ml-auto flex w-full flex-col gap-[8px] sm:w-auto sm:flex-row sm:items-center sm:justify-end">
            <Button variant={null} size={null} type="button" onClick={requestClose} className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-[#f1f4f8] px-[16px] font-text text-[13px] font-semibold text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Fermer</Button>
            {!patient && (
              <Button variant={null} size={null} type="button" onClick={() => onBook(picked, chosenDoctor)} disabled={!picked || !doctors.some((member) => member.id === chosenDoctor) || !!(isAvailable && !isAvailable(picked, chosenDoctor))} className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-navy px-[16px] font-text text-[13px] font-semibold text-[#f5fdff] transition-[filter,transform] hover:brightness-125 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020] disabled:cursor-not-allowed disabled:opacity-40">Réserver le rendez-vous</Button>
            )}
          </div>
          </>}
        </>
      }
    >
      <div className="px-[20px] py-[16px]">
        {confirmCancel ? (
          <p className="rounded-[8px] bg-[#fff5f3] px-[12px] py-[11px] font-text text-[12px] leading-[1.5] text-[#7f1d1d]">Annuler le rendez-vous de {patient?.name} prévu le {dayLabel(slot.date)} à {clock(slot.time)} ? Le créneau sera libéré. Aucune notification ne sera envoyée au patient.</p>
        ) : patient ? (
          <>
            <section aria-label="Rendez-vous actuel">
              <dl className="grid grid-cols-3 gap-[7px]">
                {facts.slice(0, 3).map(([label, value]) => <div key={label} className="min-w-0 rounded-[12px] border border-[#e8edf3] bg-[#f8fafc] px-[12px] py-[10px]">
                  <dt className="font-text text-[12px] font-semibold uppercase leading-none tracking-[0.05em] text-[#5c6571]">{label}</dt>
                  <dd className="mt-[5px] break-words font-text text-[13px] font-semibold leading-[1.3] text-[#232c44]">{value}</dd>
                </div>)}
              </dl>
            </section>
            {(!editable || (onOpenRecord && can("records.view"))) && <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              {onOpenRecord && can("records.view") && <button type="button" data-autofocus onClick={() => onOpenRecord(patient.id)} className="clinical-touch inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#eef2f7] px-[14px] text-[13px] font-semibold text-[#232c44] hover:bg-[#e2eaf3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Dossier patient <ArrowUpRight aria-hidden="true" className="size-[14px]" /></button>}
              {!editable && <span className="inline-flex items-center gap-[6px] rounded-full bg-[#f1f4f8] px-[10px] py-[6px] text-[12px] font-medium text-[#596579]"><LockKeyhole aria-hidden="true" className="size-[13px]" />Rendez-vous en lecture seule.</span>}
            </div>}

            {doctorUnavailable(state.doctorAbsences, doctorId, slot.date, slot.time, durationMinutes ?? doctorSchedule(state, doctorId).slotMinutes) && <p role="status" className="mt-3 rounded-lg bg-[#fff8e9] p-3 text-[13px] leading-[1.45] text-[#705018]">Médecin indisponible sur ce rendez-vous : vérifiez-le. Il reste réservé et n’a pas été déplacé ni annulé.</p>}
            {patient.archived && <p role="status" className="mt-2 rounded-lg bg-[#fff5e5] p-3 text-[12px] leading-[1.5] text-[#77480a]">Dossier archivé : le rendez-vous reste réservé. Réactivez le dossier avant de déplacer le rendez-vous ou d’enregistrer l’arrivée.</p>}
            {editable && !patient.archived ? (
              <>
                <div className="mt-[12px]">
                  <label htmlFor="appointment-current-doctor" className="mb-[5px] block font-text text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Médecin</label>
                  <SearchSelect id="appointment-current-doctor" aria-label="Médecin du rendez-vous" value={doctorId} searchable={doctors.length > 4} onChange={event => { if (event.target.value !== doctorId) onDoctor(event.target.value); }}>
                    {!doctors.some(member => member.id === doctorId) && <option value={doctorId} disabled>{doctor} · indisponible</option>}
                    {doctors.map(member => <option key={member.id} value={member.id} data-search={`${member.name} ${member.unit}`}>{memberDisplayName(member, state.signedInId)} · {member.unit}</option>)}
                  </SearchSelect>
                  <p className="mt-[6px] text-[12px] leading-[1.4] text-[#5c6571]">{room === "Accueil" ? "Aucune salle de consultation attribuée — le patient sera appelé à l’accueil" : `${room} · salle de consultation du médecin sélectionné`}</p>
                </div>
                <section aria-labelledby="appointment-move-title" className="mt-3">
                <h3 id="appointment-move-title" className="sr-only">Déplacer le rendez-vous</h3>
                {freeSlots.length === 0 ? (
                  <p className="mt-[8px] rounded-[8px] bg-[#f7f9fb] px-[10px] py-[9px] font-text text-[12px] leading-[1.45] text-[#5c6571]">
                    Aucun autre créneau n’est disponible cette semaine pour {doctor}.
                  </p>
                ) : (
                  <div className="mt-3">
                    <label htmlFor="appointment-move-date" className="mb-[5px] block font-text text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Déplacer le rendez-vous</label>
                    <DatePicker id="appointment-move-date" label="la date du nouveau rendez-vous" value={moveDate} onChange={setMoveDate} min={availableDays[0]} max={availableDays[availableDays.length - 1]} initialMonth={availableDays[0]} />
                    <div aria-live="polite" className="mt-3">
                      {!moveDate ? <p className="text-[12px] text-[#59626e]">Choisissez une date pour voir les créneaux disponibles cette semaine.</p> : daySlots.length === 0 ? <p className="text-[12px] text-[#59626e]">Aucun créneau disponible à cette date. Choisissez un autre jour.</p> : <>
                        <p className="text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Créneaux disponibles · {dayLabel(moveDate)}</p>
                        <ul aria-label="Créneaux disponibles" className="mt-[8px] grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {daySlots.map((free) => <li key={free.id}><button type="button" aria-label={`${dayLabel(free.date)} · ${free.time} — déplacer le rendez-vous`} onClick={() => onMove(free.id)} className="clinical-touch min-h-[40px] w-full cursor-pointer rounded-[8px] bg-white px-[12px] py-[6px] font-text text-[12px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0] transition-colors hover:bg-[#f7f9fb] hover:ring-[#232c44]/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">{free.time}</button></li>)}
                        </ul>
                      </>}
                    </div>
                  </div>
                )}
                </section>
              </>
            ) : (
              <div className="mt-[12px] rounded-[12px] border border-[#e8edf3] bg-[#f8fafc] px-[14px] py-[12px] font-text text-[13px] text-[#232c44]">
                <span className="block text-[12px] font-semibold uppercase tracking-[0.05em] text-[#59626e]">Médecin et salle de consultation</span>
                <span className="mt-[6px] block font-semibold">{patient ? doctor : nameOf(who)} · {room}</span>
              </div>
            )}
          </>
        ) : (
          <>
            {/* Un résumé de créneau clairement distinct des choix de réservation. */}
            <section aria-label="Créneau choisi" className="overflow-hidden rounded-[14px] border border-[#e3eaf2] bg-[#f8fafc]">
              <div className="flex items-center gap-[7px] border-b border-[#e8edf3] px-[13px] py-[9px]">
                <CalendarDays aria-hidden="true" className="size-[15px] text-[#41617f]" />
                <h3 className="font-text text-[11px] font-semibold uppercase tracking-[0.07em] text-[#59626e]">Créneau choisi</h3>
              </div>
              <dl className="grid grid-cols-3 divide-x divide-[#e8edf3]">
                {facts.slice(0, 3).map(([label, value], index) => {
                  const Icon = [CalendarDays, Clock3, Timer][index];
                  return <div key={label} className="min-w-0 px-[11px] py-[12px] sm:px-[14px]">
                    <dt className="flex items-center gap-[5px] font-text text-[10px] font-semibold uppercase leading-none tracking-[0.07em] text-[#697586]"><Icon aria-hidden="true" className="size-[13px]" />{label}</dt>
                    <dd className="mt-[7px] truncate font-text text-[14px] font-semibold leading-[1.2] tracking-[-0.01em] text-[#1d2b43]">{value}</dd>
                  </div>;
                })}
              </dl>
            </section>

            {presetPatient ? (
              <div className="mt-[12px] rounded-[8px] bg-[#f7f9fb] px-[12px] py-[10px] font-text text-[13px] text-[#232c44]">
                <span className="block text-[12px] uppercase text-[#59626e]">
                  Médecin affecté au créneau
                </span>
                <span className="mt-[4px] block font-semibold">
                  {nameOf(who)} · {room}
                </span>
              </div>
            ) : (
              doctorField(chosenDoctor, setChosenDoctor)
            )}

            <div className="mt-[16px]">
              {presetPatient ? (
                <div className="rounded-[8px] bg-[#f7f9fb] px-[12px] py-[10px] font-text text-[13px] text-[#232c44]">
                  <span className="block text-[12px] uppercase text-[#59626e]">
                    Patient
                  </span>
                  <span className="mt-[4px] block font-semibold">
                    {presetPatient.name} · {presetPatient.mrn}
                  </span>
                </div>
              ) : (
                <section aria-labelledby="appointment-patient-heading" className="rounded-[14px] border border-[#e3eaf2] bg-white p-[13px] sm:p-[15px]">
                  <div className="mb-[10px]">
                    <h3 id="appointment-patient-heading" className="font-text text-[13px] font-semibold text-[#1d2b43]">Patient <span className="font-normal text-[#9aa4b2]">· obligatoire</span></h3>
                    <p className="mt-[3px] font-text text-[12px] leading-[1.4] text-[#697586]">Recherchez par nom ou numéro de dossier.</p>
                  </div>
                  <PatientPicker
                    id="appointment-patient"
                    label="Choisir un patient"
                    patients={patients}
                    value={picked}
                    onChange={setPicked}
                    onSearchChange={setPatientQuery}
                    busy={busy}
                    doctorId={chosenDoctor}
                    hint="Aucune notification ne sera envoyée au patient."
                  />
                  {can("patients.register") && <div className="mt-[12px] flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[#eef1f5] pt-[10px]">
                    <button type="button" onClick={startPatientCreation} className="clinical-touch inline-flex min-h-[38px] items-center gap-[7px] rounded-full px-[9px] text-left font-text text-[13px] font-semibold text-[#234c78] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"><UserPlus aria-hidden="true" className="size-[16px]" />Créer un nouveau patient</button>
                    <p className="font-text text-[11px] leading-[1.4] text-[#778294]">La création seule ne réserve pas le créneau.</p>
                  </div>}
                </section>
              )}
              {!presetPatient && picked && isAvailable && !isAvailable(picked, chosenDoctor) && <p role="status" className="mt-2 text-[13px] font-semibold text-[#9b1c1c]">Créneau indisponible : vérifiez les horaires et les conflits du patient ou du médecin, ou choisissez un autre créneau.</p>}
            </div>
          </>
        )}


      </div>
    </Modal>{discardDialog}</>
  );
}
