"use client";

import { useDashboard } from "@/lib/dashboard-context";
import { PatientAvatar } from "./PatientAvatar";

/** Resolve only by patient ID; legacy name-only data keeps its initials. */
export function PatientReferenceAvatar({
  patientId,
  name,
  size = 28,
}: {
  patientId?: string;
  name: string;
  size?: number;
}) {
  const { state } = useDashboard();
  const matching = patientId
    ? state.patients.filter((patient) => patient.id === patientId)
    : [];
  return (
    <PatientAvatar
      patient={matching.length === 1 ? matching[0] : { name }}
      size={size}
    />
  );
}
