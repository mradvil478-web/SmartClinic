"use client";

import { useEffect, useRef, useState } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { memberDisplayName } from "@/lib/member-display";

/** Le passage appelé pour le médecin connecté, exclusivement dans cette session. */
export function useDoctorCalledPatient() {
  const { state, can } = useDashboard();
  const doctor = state.members.find(member => member.id === state.signedInId);
  const entry = doctor && state.queueChecked.find(item => item.doctorId === doctor.id && state.queueCalled.includes(item.id) && !state.queueDone.includes(item.id) && !state.queueCancelled.includes(item.id));
  const active = entry && state.consults.find(consult => consult.waitingPassageId === entry.id && !consult.finishedAt);
  const patient = entry && state.patients.find(item => item.id === entry.patientId);
  if (!doctor || doctor.role !== "doctor" || doctor.archived || !can("waiting.call") || !can("records.view") || !entry || !patient || active || state.consultId) return null;
  return { doctor, entry, patient, arrived: state.queueRoomArrived.includes(entry.id) };
}

/** Actions de l'appel affichées dans le tiroir des notifications. */
export function DoctorCalledPatient() {
  const { state, can, dispatch } = useDashboard();
  const called = useDoctorCalledPatient();
  const [confirmReturn, setConfirmReturn] = useState(false);
  const confirmationButton = useRef<HTMLButtonElement>(null);
  const returnButton = useRef<HTMLButtonElement>(null);
  const previous = useRef(called && { id: called.entry.id, arrived: called.arrived });
  useEffect(() => {
    if (called && previous.current?.id === called.entry.id && !previous.current.arrived && called.arrived && state.recordId === called.patient.id) {
      dispatch({ type: "notifications", open: false });
    }
    previous.current = called && { id: called.entry.id, arrived: called.arrived };
  }, [called, dispatch, state.recordId]);
  useEffect(() => { setConfirmReturn(false); }, [called?.entry.id]);
  if (!called) return null;
  const { doctor, entry, patient, arrived } = called;
  const caller = state.members.find(member => member.id === entry.calledById);
  const callerText = caller ? `Appel par ${memberDisplayName(caller, state.signedInId)}` : "Auteur de l’appel non renseigné";
  const when = entry.calledAt && Number.isFinite(Date.parse(entry.calledAt)) ? ` · ${new Date(entry.calledAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : "";
  const button = "clinical-touch min-h-[40px] rounded-full px-4 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";
  return <section aria-label="Patient appelé pour votre salle de consultation" className="mb-4 rounded-[10px] border border-[#d9e2ed] bg-[#f2f6fa] p-3 text-[#152238]">
    <p className="text-[12px] font-semibold text-[#46566a]">{arrived ? "Arrivée en salle de consultation confirmée" : "Patient appelé · arrivée à confirmer"}</p>
    <p className="mt-1 break-words text-[14px] font-semibold">{patient.name}</p>
    <p className="mt-2 text-[12px] leading-[1.5] text-[#46566a]">{callerText}{when} · {state.rooms[doctor.id]?.trim() || "Salle de consultation non renseignée"}. L’appel ne confirme pas l’arrivée. Informations limitées à cette session ; aucun autre appareil n’est synchronisé.</p>
    {can("preconsult.view") && <p className="mt-1 text-[12px] leading-[1.5] text-[#46566a]">{state.preconsults[patient.id] ? "Préconsultation disponible dans le dossier et à l’ouverture de la consultation." : "Aucune préconsultation enregistrée dans cette session."}</p>}
    {!confirmReturn ? <div className="mt-3 flex flex-wrap gap-2">{!arrived && <button type="button" className={`${button} bg-navy text-white`} onClick={() => dispatch({ type: "queueConfirmRoomArrivalOpenRecord", passageId: entry.id })}>Confirmer l’arrivée</button>}
      <button type="button" className={`${button} bg-white ring-1 ring-inset ring-[#ccd5e0]`} ref={returnButton} onClick={() => { setConfirmReturn(true); requestAnimationFrame(() => confirmationButton.current?.focus()); }}>Remettre en attente</button></div> : <div className="mt-3" role="group" aria-label="Confirmer la remise en attente">
      <p className="text-[12px] leading-[1.5] text-[#46566a]">Remettre ce patient en attente ? Le passage conserve sa place et son numéro. La confirmation d’arrivée en salle de consultation sera annulée. Cette action est impossible après le début de la consultation.</p>
      <div className="mt-2 flex flex-wrap gap-2"><button type="button" className={`${button} bg-white ring-1 ring-inset ring-[#ccd5e0]`} ref={confirmationButton} onClick={() => { setConfirmReturn(false); requestAnimationFrame(() => returnButton.current?.focus()); }}>Conserver l’appel</button><button type="button" className={`${button} bg-navy text-white`} onClick={() => { document.querySelector<HTMLButtonElement>("#header-notifications [data-modal-header] button")?.focus(); dispatch({ type: "queueReturn", passageId: entry.id }); setConfirmReturn(false); }}>Confirmer la remise en attente</button></div>
    </div>}
    {arrived && can("records.edit") && <p className="mt-2 text-[12px] text-[#46566a]">Dans le dossier, choisissez « Nouvelle consultation » et son motif pour la démarrer.</p>}
  </section>;
}
