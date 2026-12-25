"use client";
import { addDays, doctorSchedule, generateAgendaSlots } from "@/lib/agenda-slots";
import { localAgendaStamp } from "@/lib/record-appointment";
import { memberDisplayName } from "@/lib/member-display";

import { useMemo, useState } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { dashboard, fileOf, type Patient } from "@/lib/mock-data";
import { recordSlotAvailable } from "@/lib/record-appointment";
import { Field, Modal } from "./Modal";
import { DatePicker } from "./DatePicker";
import { useDiscardChanges } from "./DiscardChangesDialog";
import { Combobox } from "./Combobox";
import { Button } from "@/components/ui/button";

function dateLabel(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function clock(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Books an existing fixed demo slot, without leaving the patient's record. */
export function RecordAppointmentDialog({
  patient,
  onClose,
}: {
  patient: Patient;
  onClose: () => void;
}) {
  const { state, dispatch, can } = useDashboard();
  const doctors = state.members.filter((member) => member.role === "doctor" && !member.archived);
  const followed = fileOf(patient).doctorId ?? "";
  const initialDoctorId = doctors.some((doctor) => doctor.id === followed) ? followed : (doctors[0]?.id ?? "");
  const [doctorId, setDoctorId] = useState(initialDoctorId);
  const [slotId, setSlotId] = useState("");
  const [doctorQuery, setDoctorQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const { requestClose, dialog: discardDialog } = useDiscardChanges(Boolean(slotId || selectedDate || doctorId !== initialDoctorId || doctorQuery), onClose);
  const startDate = localAgendaStamp().slice(0, 10);
  const duration = doctorSchedule(state, doctorId).slotMinutes;
  const endDate = addDays(startDate, 29);
  const candidates = useMemo(() => selectedDate && doctorId ? generateAgendaSlots(selectedDate, { ...state, members: state.members.filter(member => member.id === doctorId) }) : [], [selectedDate, doctorId, state.hours, state.slotMinutes, state.doctorAvailability, state.doctorAbsences, state.members]);
  const slots = candidates
    .filter(
      (slot) =>
        slot.doctorId === doctorId &&
        recordSlotAvailable(
          slot,
          patient.id,
          state.scheduleBookings,
          state.hours,
          duration, doctorId, undefined, undefined, state,
        ),
    )
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  const chosen = slots.find((slot) => slot.id === slotId);
  const canBook = can("schedule.view") && can("schedule.book");
  const book = () => {
    if (!canBook || !chosen) return;
    dispatch({
      type: "bookRecordAppointment",
      patientId: patient.id,
      slotId: chosen.id,
    });
    onClose();
  };
  return (
    <><Modal
      open
      touchClose
      allowPopovers
      onClose={requestClose}
      labelledBy="record-appointment-title"
      title="Nouveau rendez-vous"
      subtitle={
        <>
          {chosen && <span className="block">Créneau libre · {dateLabel(chosen.date)} · {clock(chosen.time)}</span>}
          <span aria-label={`Patient du rendez-vous : ${patient.name} · ${patient.mrn}`} className={`${chosen ? "mt-[5px] " : ""}block break-words font-semibold text-[#232c44]`}>{patient.name} · {patient.mrn}</span>
        </>
      }
      footer={
        <div className="ml-auto flex w-full flex-col gap-[8px] sm:w-auto sm:flex-row sm:items-center sm:justify-end">
          <Button type="button" variant="secondary" size={null} onClick={requestClose} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-[16px] text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Fermer</Button>
          <Button type="button" size={null} onClick={book} disabled={!chosen || !canBook} className="clinical-touch min-h-[40px] rounded-full bg-navy px-[16px] text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Réserver le rendez-vous</Button>
        </div>
      }
    >
      <div className="flex flex-col gap-[12px] px-[20px] py-[16px]">
        <dl className="grid grid-cols-3 gap-[7px]">
          {(
            [
              ["Jour", selectedDate ? dateLabel(selectedDate) : "Choisissez une date"],
              ["Heure", chosen ? clock(chosen.time) : "Choisissez un créneau"],
              ["Durée", `${duration} min`],
            ] as [string, string][]
          ).map(([label, value]) => (
            <div
              key={label}
              className="min-w-0 rounded-[8px] bg-[#f7f9fb] px-[10px] py-[8px]"
            >
              <dt className="font-text text-[12px] font-semibold uppercase leading-none tracking-[0.05em] text-[#5c6571]">
                {label}
              </dt>
              <dd className="mt-[5px] break-words font-text text-[13px] font-semibold leading-[1.3] text-[#232c44]">
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <Combobox
          id="record-appointment-doctor"
          label="Médecin"
          required
          value={doctorId}
          options={doctors.map((doctor) => ({
            id: doctor.id,
            label: `${memberDisplayName(doctor, state.signedInId)} · ${doctor.unit}`,
            keywords: `${doctor.name} ${doctor.unit}`,
          }))}
          onChange={(id) => {
            setDoctorQuery("");
            setDoctorId(id);
            setSlotId("");
          }}
          onInputEdit={(query) => {
            setDoctorQuery(query);
            setDoctorId("");
            setSlotId("");
          }}
          placeholder="Rechercher un médecin"
          preserveQueryOnDismiss
          openOnFocus={false}
        />
        {doctorId && (
          <p className="-mt-[6px] font-text text-[12px] leading-[1.4] text-[#5c6571]">
            {state.rooms[doctorId]?.trim()
              ? `${state.rooms[doctorId].trim()} · salle de consultation du médecin sélectionné`
              : "Aucune salle de consultation attribuée"}
          </p>
        )}
        <Field id="record-appointment-date" label="Date du rendez-vous" required>
          <DatePicker id="record-appointment-date" label="la date du rendez-vous" value={selectedDate} min={startDate} max={endDate} initialMonth={startDate} required onChange={date => { setSelectedDate(date); setSlotId(""); }} />
        </Field>
        <section aria-labelledby="record-appointment-slots-title" aria-live="polite">
          <p id="record-appointment-slots-title" className="font-text text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Créneau disponible <span aria-hidden="true">*</span></p>
          {!doctorId ? <p className="mt-2 text-[13px] text-[#59626e]">Choisissez d’abord un médecin.</p> : !selectedDate ? <p className="mt-2 text-[13px] text-[#59626e]">Choisissez une date pour voir les créneaux disponibles.</p> : slots.length ? <div role="group" aria-label={`Créneaux disponibles du ${dateLabel(selectedDate)}`} className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">{slots.map(slot => <button key={slot.id} type="button" aria-pressed={slot.id === slotId} onClick={() => setSlotId(slot.id)} className={`clinical-touch min-h-[40px] rounded-[8px] px-2 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${slot.id === slotId ? "bg-navy text-white" : "bg-white text-[#232c44] ring-1 ring-inset ring-[#cbd7e4] hover:bg-[#eef4fb]"}`}>{clock(slot.time)}</button>)}</div> : <p className="mt-2 text-[13px] leading-[1.5] text-[#59626e]">Aucun créneau disponible à cette date pour ce médecin et ce patient. Choisissez une autre date ou un autre médecin.</p>}
        </section>
      </div>
    </Modal>{discardDialog}</>
  );
}
