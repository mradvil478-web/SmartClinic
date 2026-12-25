"use client";
import { patientAgeLabel } from "@/lib/patient-age";

/* The patient field: a searchable select over the panel. Patients already holding an appointment
   are listed last and tagged, and the doctor's own patients come before the rest — the desk books
   the person in front of it, so the likely answer is the first one. */
import { fileOf } from "@/lib/mock-data";
import type { Patient } from "@/lib/mock-data";
import { Combobox } from "./Combobox";

export function PatientPicker({
  id,
  label = "Patient",
  patients,
  value,
  onChange,
  onSearchChange,
  /** ids already on the grid */
  busy = [],
  /** the doctor of the slot, whose own patients lead the list */
  doctorId,
  autoFocus = false,
  searchOnly = false,
  hint,
}: {
  id: string;
  label?: string;
  patients: Patient[];
  value: string;
  onChange: (patientId: string) => void;
  onSearchChange?: (query: string) => void;
  busy?: string[];
  doctorId?: string;
  autoFocus?: boolean;
  searchOnly?: boolean;
  hint?: React.ReactNode;
}) {
  const own = (patient: Patient) =>
    Boolean(doctorId) && fileOf(patient).doctorId === doctorId;

  const order = [
    ...patients.filter((p) => !p.archived && !busy.includes(p.id) && own(p)),
    ...patients.filter((p) => !p.archived && !busy.includes(p.id) && !own(p)),
    ...patients.filter((p) => !p.archived && busy.includes(p.id)),
  ];

  return (
    <Combobox
      id={id}
      label={label}
      value={value}
      onChange={(id) => { onSearchChange?.(""); onChange(id); }}
      onInputEdit={(query) => { onSearchChange?.(query); if (searchOnly) onChange(""); }}
      autoFocus={autoFocus}
      searchOnly={searchOnly}
      hint={hint}
      placeholder="Rechercher un patient…"
      emptyLabel="Aucun patient correspondant"
      options={order.map((patient) => ({
        id: patient.id,
        label: patient.name,
        meta: `${patientAgeLabel(patient)} · ${patient.mrn}`,
        note: busy.includes(patient.id) ? "Rendez-vous cette semaine" : undefined,
        keywords: patient.mrn,
      }))}
    />
  );
}
