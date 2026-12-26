import { resolveAgendaSlot } from "./agenda-slots";
import { localAgendaStamp } from "./record-appointment";
import type { Allergen, ChronicEvent, PathologyEventKind } from "./mock-data";
import type { RoomOccupant, State } from "./dashboard-model";
export type { RoomOccupant };

/** Resolve only an unambiguous current encounter, never a different visit of the same patient. */
export function preconsultEncounter(state: State, patientId: string) {
  const active = state.queueChecked.filter(e => e.patientId === patientId && !state.queueDone.includes(e.id) && !state.queueCancelled.includes(e.id));
  if (active.length > 1) return null;
  if (active.length === 1) return { passageId: active[0].id, slotId: active[0].appointmentSlotId, doctorId: active[0].doctorId, reason: active[0].reason ?? "" };
  const today = localAgendaStamp().slice(0, 10);
  const bookings = state.scheduleBookings.filter(b => b.patientId === patientId && resolveAgendaSlot(b.slotId)?.date === today);
  if (bookings.length !== 1) return null;
  return { passageId: undefined, slotId: bookings[0].slotId, doctorId: bookings[0].doctorId, reason: "" };
}

export function preconsultHasEncounter(state: State, patientId: string): boolean {
  return preconsultEncounter(state, patientId) !== null;
}

/** Suggested reason is scoped to the encounter and must not overwrite a doctor's consultation. */
export function preconsultReasonFor(state: State, patientId: string, doctorId?: string): string {
  const encounter = preconsultEncounter(state, patientId);
  if (!encounter || (doctorId && doctorId !== encounter.doctorId)) return "";
  const sheet = state.preconsults[patientId];
  const same = sheet?.reasonDoctorId === encounter.doctorId && sheet.reasonDate === localAgendaStamp().slice(0, 10) &&
    ((sheet.reasonPassageId && sheet.reasonPassageId === encounter.passageId) ||
      (sheet.reasonSlotId && sheet.reasonSlotId === encounter.slotId));
  return same ? (sheet?.reason ?? "") : encounter.reason;
}

/** A consulting room with its door shut: who is in it, and where they came from. */

/** Who a doctor's room is with right now. Null means the door is open. */
/** La file historique est indexée par nom : refuser les cas ambigus plutôt que fusionner des personnes. */
export function walkInPatientError(state: State, patientId: string): string | null {
  const patient = state.patients.find((item) => item.id === patientId);
  if (!patient) return "Sélectionnez un patient.";
  if (patient.archived) return "Dossier archivé : réactivez-le avant un nouvel accueil.";
  if (state.scheduleBookings.some(booking => booking.patientId === patient.id && resolveAgendaSlot(booking.slotId)?.date === localAgendaStamp().slice(0, 10))) return "Ce patient a un rendez-vous aujourd’hui : utilisez la liste de l’Agenda pour enregistrer son arrivée.";
  if (state.queueChecked.some(entry => entry.patientId === patient.id && !state.queueDone.includes(entry.id) && !state.queueCancelled.includes(entry.id))) return "Ce patient a déjà un passage en cours.";
  if (state.consults.some((consult) => consult.patientId === patient.id && !consult.finishedAt)) return "Ce patient est déjà en consultation.";
  return null;
}

/** Compatibility guard while the legacy waiting board still indexes its queue by name. */
export function agendaCheckInError(state: State, slotId: string, patientId: string, now = localAgendaStamp()): string | null {
  const booking = state.scheduleBookings.find(item => item.slotId === slotId && item.patientId === patientId);
  const slot = booking && resolveAgendaSlot(booking.slotId);
  const patient = state.patients.find(item => item.id === patientId);
  if (!booking || !slot || !patient || slot.date !== now.slice(0, 10)) return "Rendez-vous du jour introuvable ou modifié.";
  if (patient.archived) return "Dossier archivé : réactivez-le avant d’enregistrer l’arrivée.";
  if (state.queueChecked.some(item => item.appointmentSlotId === slotId && !state.queueCancelled.includes(item.id))) return "L’arrivée de ce rendez-vous est déjà enregistrée.";
  if (state.queueChecked.some(item => item.patientId === patientId && !state.queueDone.includes(item.id) && !state.queueCancelled.includes(item.id))) return "Ce patient a déjà un passage en cours.";
  if (state.consults.some(item => item.patientId === patientId && !item.finishedAt)) return "Ce patient est déjà en consultation.";
  return null;
}

export function roomOccupantOf(
  state: State,
  doctorId: string,
): RoomOccupant | null {
  const consult = [...state.consults]
    .reverse()
    .find((item) => item.doctorId === doctorId && !item.finishedAt && item.suspendedAtMs === undefined);
  if (consult) {
    const patient = state.patients.find((p) => p.id === consult.patientId);
    return {
      patientId: consult.patientId,
      name: patient?.name ?? "A patient",
      source: "consultation",
    };
  }
  const calledHere = [...state.queueChecked].reverse().find(entry => entry.doctorId === doctorId && state.queueCalled.includes(entry.id) && !state.queueDone.includes(entry.id) && !state.queueCancelled.includes(entry.id) && !state.consults.some(visit => visit.waitingPassageId === entry.id && !visit.finishedAt && visit.suspendedAtMs !== undefined));
  if (calledHere) return { patientId: calledHere.patientId, name: state.patients.find(p => p.id === calledHere.patientId)?.name ?? calledHere.patient, source: "waiting", passageId: calledHere.id };
  return null;
}

/** Room labels are the only shared identity in this session prototype. Blank means unassigned. */
export const roomKey = (room?: string) => (room ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("fr");
export function sharedRoomOccupantOf(state: State, doctorId: string): RoomOccupant | null {
  const own = roomOccupantOf(state, doctorId);
  if (own) return own;
  const key = roomKey(state.rooms[doctorId]);
  if (!key) return null;
  for (const otherId of Object.keys(state.rooms)) {
    if (otherId !== doctorId && roomKey(state.rooms[otherId]) === key) {
      const occupant = roomOccupantOf(state, otherId);
      if (occupant) return occupant;
    }
  }
  return null;
}

/** What each kind of action is called, in the timeline and in the toast it raises. */
/** What has been done to a pathology, in the words the page uses. */
export const PATHOLOGY_KIND: Record<
  PathologyEventKind,
  { label: string; toast: string; className: string }
> = {
  diagnosed: {
    label: "Diagnostiqué",
    toast: "Diagnostic ajouté à l’historique",
    className: "bg-[#e3ecff] text-[#1e3d8f]",
  },
  treated: {
    label: "Traité",
    toast: "Traitement consigné",
    className: "bg-[#ffe3b0] text-[#77480a]",
  },
  cured: {
    label: "Guéri",
    toast: "Guérison consignée",
    className: "bg-success-soft text-success-ink",
  },
  reactivated: {
    label: "Réactivé",
    toast: "Pathologie réactivée",
    className: "bg-[#fde2e1] text-destructive",
  },
  "status-changed": { label: "Statut modifié", toast: "Statut clinique modifié", className: "bg-[#e3ecff] text-[#1e3d8f]" },
};

/** The two kinds of reaction the record keeps, side by side. */
export const ALLERGEN_KIND: Record<
  Allergen["kind"],
  { label: string; short: string; className: string }
> = {
  allergy: {
    label: "Allergie",
    short: "A",
    className: "bg-[#fde2e1] text-destructive",
  },
  unknown: { label: "Mécanisme inconnu", short: "?", className: "bg-[#eef1f5] text-[#3f4652]" },
  intolerance: {
    label: "Intolérance",
    short: "I",
    className: "bg-[#e8dcff] text-[#4c267a]",
  },
};

export const CHRONIC_KIND: Record<
  ChronicEvent["kind"],
  { label: string; toast: string; className: string }
> = {
  "entered-in-error": {
    label: "Saisie erronée",
    toast: "Saisie signalée comme erronée",
    className: "bg-[#fff0df] text-[#77480a]",
  },
  started: {
    label: "Débuté",
    toast: "Traitement débuté",
    className: "bg-[#e3ecff] text-[#1e3d8f]",
  },
  reactivated: {
    label: "Repris",
    toast: "Traitement repris",
    className: "bg-[#e3ecff] text-[#1e3d8f]",
  },
  renewed: {
    label: "Renouvelé",
    toast: "Traitement renouvelé",
    className: "bg-success-soft text-success-ink",
  },
  changed: {
    label: "Posologie modifiée",
    toast: "Posologie modifiée",
    className: "bg-[#ffe3b0] text-[#77480a]",
  },
  /* the dose stays, the course moves — the other half of adjusting a line */
  extended: {
    label: "Durée modifiée",
    toast: "Durée du traitement modifiée",
    className: "bg-[#e6eaf0] text-[#3f4652]",
  },
  paused: {
    label: "Suspendu",
    toast: "Traitement suspendu",
    className: "bg-[#e6eaf0] text-[#3f4652]",
  },
  stopped: {
    label: "Arrêté",
    toast: "Traitement arrêté",
    className: "bg-[#fde2e1] text-destructive",
  },
};
