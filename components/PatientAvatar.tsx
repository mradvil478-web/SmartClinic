"use client";

import { useState } from "react";
import { initials } from "@/lib/format";
import { isPatientWaiting } from "@/lib/patient-presence";
import { useDashboard } from "@/lib/dashboard-context";
import type { Patient } from "@/lib/mock-data";

/** La photo est décorative ; l’indicateur décrit uniquement l’état de la file de session. */
export function PatientAvatar({ patient, size = 28 }: { patient: Pick<Patient, "name" | "photo"> & Partial<Pick<Patient, "id">>; size?: number }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const { state, can } = useDashboard();
  const waiting = can("waiting.call") && isPatientWaiting(state, patient.id);
  const dot = Math.max(9, Math.min(14, Math.round(size * 0.32)));
  return <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
    {patient.photo && patient.photo !== failedSource ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={patient.photo} alt="" aria-hidden="true" width={size} height={size} style={{ width: size, height: size }} onError={() => setFailedSource(patient.photo ?? null)} className="rounded-full object-cover ring-inset ring-1 ring-[#e4e9f0]" />
    ) : <span aria-hidden="true" style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }} className="flex items-center justify-center rounded-full bg-[#f1f4f8] font-text font-semibold text-[#232c44] ring-inset ring-1 ring-[#e4e9f0]">{initials(patient.name)}</span>}
    {waiting && <span role="img" aria-label="Patient en salle d’attente" data-patient-waiting="true" style={{ width: dot, height: dot }} className="absolute bottom-0 right-0 rounded-full border-2 border-white bg-[#18794e]" />}
  </span>;
}
