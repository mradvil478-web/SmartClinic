"use client";
import { doctorUnavailable } from "@/lib/doctor-absence";
import { EmptyState } from "./EmptyState";
import { memberDisplayName } from "@/lib/member-display";

/* "Waiting": the clinic board. Today's list on the left, the room in the middle, the doctors and
   their rooms on the right. Calling a patient moves them out of the room and into the consulting
   state, so the three panels are always describing the same morning. */
import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, LogOut, Users } from "lucide-react";
import { motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";

import { useDashboard, agendaCheckInError, sharedRoomOccupantOf } from "@/lib/dashboard-context";
import { resolveAgendaSlot } from "@/lib/agenda-slots";
import { localAgendaStamp } from "@/lib/record-appointment";
import { speak } from "@/lib/speech";
import {
  MEMBER_STATUS_LABEL,
  type Member,
  type Visit,
  type VisitState,
  type WaitingEntry,
} from "@/lib/mock-data";
import { MemberAvatar } from "./MemberAvatar";
import { PatientReferenceAvatar } from "./PatientReferenceAvatar";
import { RecentlyOutDialog } from "./RecentlyOutDialog";
import { Modal } from "./Modal";

import { MEMBER_STATUS_TONE, STATUS_TONE_CLASS, WAITING_STATUS } from "@/lib/ui-status";

const STATE = WAITING_STATUS;

/** Past this the desk is expected to explain the delay. */
const LONG_WAIT = 15;
type AgendaVisit = Visit & { patientId: string; slotId: string; date: string; durationMinutes: number; demoSeed?: boolean };

/** One lane of the board: its own surface, a small caps title, a count, and a scrolling list. */
function Panel({
  title,
  count,
  footer,
  children,
}: {
  title: string;
  count?: string;
  /** a line pinned under the list, so a short column does not end in mid-air */
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);

  /* The lane scrolls on its own: fade its bottom edge so a half-visible row reads as "more below"
     instead of a clipping bug. */
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const check = () => setOverflows(el.scrollHeight - el.clientHeight > 2);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [children]);

  return (
    <div
      role="group"
      aria-label={title}
      className="flex min-w-0 flex-col rounded-[14px] bg-[#f5f7fa] px-[12px] py-[14px] ring-1 ring-inset ring-[#e7ebf1] md:min-h-0"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-[6px]">
        <h2 className="font-text text-[12px] font-bold uppercase leading-[1.3] tracking-[0.06em] text-[#46566a]">
          {title}
        </h2>
        {count && (
          <span className="rounded-full bg-white px-[8px] py-[4px] font-text text-[12px] font-semibold leading-[1.2] tracking-[-0.02em] text-[#46566a] ring-1 ring-inset ring-[#e4e9f0]">
            {count}
          </span>
        )}
      </div>
      <div className="relative mt-[10px] md:min-h-0 md:flex-1">
        <div
          ref={list}
          tabIndex={overflows ? 0 : undefined}
          aria-label={overflows ? `Liste ${title}, défilable` : undefined}
          className="scroll-thin h-full pr-[4px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#62718a] md:overflow-y-auto"
        >
          {children}
        </div>
        {overflows && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[18px] bg-gradient-to-t from-[#f5f7fa] to-transparent"
          />
        )}
      </div>
      {overflows && <p className="mt-1 text-[11px] text-[#59626e]">Faites défiler la liste pour tout voir.</p>}
      {footer && (
        <div className="mt-[10px] shrink-0 border-t border-[#e6eaf0] pt-[10px] font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
          {footer}
        </div>
      )}
    </div>
  );
}

/**
 * The waiting board. Today's slots, the queue and the doctors are three views of the same state:
 * a patient who is called leaves the queue and turns their slot into "In consult", which is also
 * what their doctor's card reports.
 */
export function WaitingSection() {
  /* The full roster, not the Team page's role filter: those pills must not empty this board. */
  const { state, dispatch, roomWith, preconsultOf, can } = useDashboard();
  const actor = state.members.find((member) => member.id === state.signedInId);
  /* moving the waiting room is one permission; a role without it reads the board */
  const mayCall = can("waiting.call");
  const refuse = (text: string) => dispatch({ type: "toast", text });
  const members = state.members;
  /* L’annonce vocale est désactivée par défaut pour préserver la confidentialité. */
  const [sound, setSound] = useState(false);
  const lastAnnouncedPassage = useRef<string | null>(null);
  const reduceMotion = useSafeReducedMotion();
  const [returnPassageId, setReturnPassageId] = useState<string | null>(null);
  const [removeEntry, setRemoveEntry] = useState<WaitingEntry | null>(null);
  const [now, setNow] = useState(0);
  const [doctorFilter, setDoctorFilter] = useState("all");
  useEffect(() => { const tick = () => setNow(Date.now()); tick(); const timer = window.setInterval(tick, 30000); return () => window.clearInterval(timer); }, []);
  /* who has been called out: in the state, so the badge on the Waiting tab counts the same queue */
  const called = state.queueCalled;
  /** the sheet listing the consultations that have already gone out */
  const [outOpen, setOutOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<{ kind: "upcoming"; visit: AgendaVisit } | { kind: "waiting"; entry: WaitingEntry } | null>(null);

  /* the rooms are the practice's, set in Settings -> Hours & rooms: a doctor without a room has
     their patients called to the desk */
  const doctors = members.filter((member) => member.role === "doctor" && !member.archived).map((member) => ({
    doctorId: member.id,
    room: state.rooms[member.id]?.trim() || "Salle de consultation non attribuée",
    member,
  }));
  const memberOf = (id: string): Member | undefined =>
    members.find((m) => m.id === id);
  const doctorName = (id: string) => {
    const member = memberOf(id);
    return member ? memberDisplayName(member, state.signedInId) : "Médecin non attribué";
  };
  const roomOf = (id: string) => state.rooms[id]?.trim() || "salle de consultation non attribuée";

  // The agenda is the sole source of expected patients; historic demo snapshots are not live visits.
  const checkedIn = state.queueChecked;
  const today = now ? localAgendaStamp(new Date(now)).slice(0, 10) : "";
  const visits: AgendaVisit[] = can("schedule.view") ? state.scheduleBookings.flatMap(booking => {
    const slot = resolveAgendaSlot(booking.slotId);
    const patient = state.patients.find(item => item.id === booking.patientId);
    if (!slot || !patient || slot.date !== today) return [];
    const checked = checkedIn.find(entry => entry.appointmentSlotId === booking.slotId && entry.patientId === patient.id && !state.queueCancelled.includes(entry.id));
    const visitState: VisitState = checked && state.queueDone.includes(checked.id) ? "done" : checked && called.includes(checked.id) ? "in-consult" : checked ? "waiting" : "upcoming";
    return [{ id: booking.slotId, slotId: booking.slotId, patientId: patient.id, date: slot.date, time: slot.time, durationMinutes: booking.durationMinutes ?? state.slotMinutes, patient: patient.name, reason: "", doctorId: booking.doctorId, state: visitState, demoSeed: booking.demoSeed }];
  }).sort((a,b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id)) : [];
  const queue: WaitingEntry[] = checkedIn.map(entry => ({
    id: entry.id, number: entry.number, patientId: entry.patientId, patient: state.patients.find(p => p.id === entry.patientId)?.name ?? entry.patient, doctorId: entry.doctorId,
    arrived: entry.arrived, waited: now ? Math.max(0, Math.floor((now - entry.arrivedAt) / 60000)) : 0,
    walkIn: entry.walkIn, reason: entry.reason, appointmentSlotId: entry.appointmentSlotId,
  })).filter(entry => !called.includes(entry.id) && !state.queueDone.includes(entry.id) && !state.queueCancelled.includes(entry.id));

  const unavailableNow = (doctorId: string) => {
    const stamp = now ? localAgendaStamp(new Date(now)) : localAgendaStamp();
    return doctorUnavailable(state.doctorAbsences, doctorId, stamp.slice(0, 10), stamp.slice(11), 1);
  };

  /* the room, not just the queue: whoever the doctor has in there — called out of the waiting room,
     or a consultation opened from a record */
  const withPatient = (doctorId: string) => roomWith(doctorId)?.name;

  const seen = checkedIn.filter(entry => state.queueDone.includes(entry.id)).map(entry => ({ id: entry.id, patientId: entry.patientId, patient: state.patients.find(p => p.id === entry.patientId)?.name ?? entry.patient, doctorId: entry.doctorId, time: entry.appointmentSlotId ? resolveAgendaSlot(entry.appointmentSlotId)?.time : undefined, walkIn: entry.walkIn }));
  /* the left lane is the rest of the morning: a slot that has been called through, or whose
     patient is already in the room, is reported by the two lanes that own it, not here */
  const upcoming = visits.filter((v) => v.state === "upcoming");
  const appointmentTimeElapsed = (visit: AgendaVisit) => {
    if (!now) return false;
    const endsAt = new Date(`${visit.date}T${visit.time}:00`);
    if (Number.isNaN(endsAt.getTime())) return false;
    endsAt.setMinutes(endsAt.getMinutes() + visit.durationMinutes);
    return endsAt.getTime() <= now;
  };
  const matchesFilter = (doctorId: string) => doctorFilter === "all" || doctorId === doctorFilter;
  const shownUpcoming = upcoming.filter((visit) => matchesFilter(visit.doctorId));
  const shownQueue = queue.filter((entry) => matchesFilter(entry.doctorId));
  const pausedConsults = state.consults.filter(visit => !visit.finishedAt && visit.suspendedAtMs !== undefined).flatMap(visit => {
    const patient = state.patients.find(item => item.id === visit.patientId);
    return patient && matchesFilter(visit.doctorId) ? [{ visit, patient }] : [];
  });

  const announcement = (entry: WaitingEntry) => {
    const room = state.rooms[entry.doctorId]?.trim();
    return state.waitingAnnouncementLanguage === "ar"
      ? `${entry.patient}، يرجى التوجه إلى ${room ? `غرفة الاستشارة ${room}` : "مكتب الاستقبال"}.`
      : `${entry.patient}, veuillez vous rendre ${room ? `en ${room}` : "à l’accueil"}.`;
  };

  const appointmentUnavailable = (slotId?: string) => {
    const booking = state.scheduleBookings.find(item => item.slotId === slotId);
    const slot = booking && resolveAgendaSlot(booking.slotId);
    return !!booking && !!slot && doctorUnavailable(state.doctorAbsences, booking.doctorId, slot.date, slot.time, booking.durationMinutes ?? state.slotMinutes);
  };

  const canCallEntry = (entry: WaitingEntry) =>
    Boolean(
      mayCall &&
      actor &&
      (actor.role !== "doctor" || actor.id === entry.doctorId) &&
      memberOf(entry.doctorId)?.status === "on-shift" &&
      !memberOf(entry.doctorId)?.archived &&
      !unavailableNow(entry.doctorId) &&
      !sharedRoomOccupantOf(state, entry.doctorId),
    );
  const call = (entry: WaitingEntry) => {
    if (!canCallEntry(entry))
      return refuse(
        "Impossible d’appeler ce patient : vérifiez les autorisations, le médecin affecté et la disponibilité de la salle de consultation.",
      );
    dispatch({ type: "queueCall", passageId: entry.id });
    if (sound) lastAnnouncedPassage.current = entry.id;
    const announced = !sound || speak(announcement(entry), { lang: state.waitingAnnouncementLanguage === "ar" ? "ar-DZ" : "fr-FR", onError: () => dispatch({ type: "toast", text: `Annonce vocale du passage n° ${entry.number} impossible : prévenez le patient autrement.` }) });
    dispatch({
      type: "toast",
      text: `${entry.patient} appelé(e) · ${roomOf(entry.doctorId)}${announced ? "" : " · Annonce vocale indisponible sur cet appareil : prévenez le patient autrement."}`,
    });
  };
  const detailName = selectedPatient ? (selectedPatient.kind === "waiting" ? selectedPatient.entry.patient : selectedPatient.visit.patient) : "";
  const detailPatientId = selectedPatient?.kind === "waiting" ? selectedPatient.entry.patientId : selectedPatient?.visit.patientId;
  const detailPatient = state.patients.find(patient => patient.id === detailPatientId);
  const detailDoctorId = selectedPatient ? (selectedPatient.kind === "waiting" ? selectedPatient.entry.doctorId : selectedPatient.visit.doctorId) : "";
  const detailVisit = selectedPatient?.kind === "upcoming" ? selectedPatient.visit : visits.find((visit) => selectedPatient?.kind === "waiting" && visit.slotId === selectedPatient.entry.appointmentSlotId);
  const detailReason = selectedPatient?.kind === "waiting" && selectedPatient.entry.walkIn ? selectedPatient.entry.reason : detailVisit?.reason;
  const detailPreconsult = detailPatient ? preconsultOf(detailPatient.id) : undefined;
  const mayOpenPreconsult = selectedPatient?.kind === "waiting" && detailPatient && (can("preconsult.take") || (can("preconsult.view") && detailPreconsult));

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto rounded-[16px] bg-white px-[16px] py-[18px] sm:px-[22px] lg:overflow-hidden">
        <div className="flex flex-wrap items-center gap-[8px] xl:flex-nowrap">
          <h1 className="shrink-0 font-display text-[18px] font-semibold leading-[1.2] tracking-[-0.02em] text-[#10192b]">
            Salle d’attente
          </h1>
          <div className="max-w-full min-w-0 overflow-x-auto rounded-full xl:flex-1" aria-label="Liste des filtres par médecin">
            <div role="group" aria-label="Filtrer par médecin" className="mx-auto flex w-max gap-[2px] rounded-full bg-[#eef1f5] p-[3px]">
              {[{ id: "all", label: "Tous les médecins" }, ...members.filter((member) => member.role === "doctor" && !member.archived).map((member) => ({ id: member.id, label: memberDisplayName(member, state.signedInId) }))].map((option) => {
                const doctor = members.find((member) => member.id === option.id);
                return (
                  <button key={option.id} type="button" aria-pressed={doctorFilter === option.id} onClick={() => setDoctorFilter(option.id)} className={`flex min-h-[40px] shrink-0 cursor-pointer items-center gap-[6px] whitespace-nowrap rounded-full px-[14px] font-text text-[13px] font-semibold leading-none tracking-[-0.02em] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#62718a] ${doctorFilter === option.id ? "bg-navy text-white shadow-[0_2px_5px_rgba(16,24,40,0.16)]" : "text-[#59626e] hover:bg-white/70 hover:text-[#2c3037]"}`}>
                    {doctor ? <MemberAvatar member={doctor} size={20} /> : <Users aria-hidden="true" className="size-[13px]" strokeWidth={1.75} />}
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="ml-auto flex shrink-0 flex-wrap items-center gap-[8px]">
            <button type="button" data-sound-toggle aria-label={sound ? "Son activé — annonces vocales" : "Son coupé — annonces vocales"} aria-pressed={sound} onClick={() => setSound(on => { if (on) window.speechSynthesis?.cancel(); return !on; })} className="clinical-touch flex min-h-[40px] cursor-pointer items-center gap-[6px] rounded-full bg-[#f1f4f8] px-[13px] font-text text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">
              {sound ? <Volume2 aria-hidden="true" className="size-[15px] shrink-0" strokeWidth={1.75} /> : <VolumeX aria-hidden="true" className="size-[15px] shrink-0" strokeWidth={1.75} />}
              {sound ? "Son activé" : "Son coupé"}
            </button>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setOutOpen(true)}
              className="clinical-touch flex min-h-[40px] cursor-pointer items-center gap-[5px] rounded-full bg-[#f1f4f8] px-[13px] py-[7px] font-text text-[13px] font-semibold leading-none text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
            >
              <LogOut aria-hidden="true" className="size-[11px] shrink-0" strokeWidth={1.75} />
              Récemment sortis
              <span className="rounded-full bg-white px-[6px] py-[2px] font-text text-[12px] font-semibold leading-none tabular-nums text-[#5c626b] ring-inset ring-1 ring-[#e4e9f0]">
                {seen.length}
              </span>
            </button>
          </div>
        </div>
        <div className="mt-[14px] grid grid-cols-1 gap-[10px] md:min-h-0 md:flex-1 md:grid-cols-3">
          {/* who is still to walk in — one press checks them into the room beside */}
          <Panel
            title="Arrivées à enregistrer"
            count={shownUpcoming.length === upcoming.length ? `${upcoming.length} attendu(s)` : `${shownUpcoming.length} sur ${upcoming.length} attendu(s)`}
            footer={
              upcoming.length
                ? undefined
                : can("schedule.view") ? "Aucun patient attendu dans l’agenda aujourd’hui." : "Agenda non accessible avec ce profil."
            }
          >
            {shownUpcoming.length === 0 ? (
              <EmptyState compact kind={upcoming.length ? "search" : "empty"} title={upcoming.length ? "Aucun patient ne correspond aux filtres" : "Aucun patient attendu"} description={upcoming.length ? "Modifiez votre recherche ou le filtre médecin." : can("schedule.view") ? "Aucun rendez-vous à venir dans la liste du jour, ou toutes les arrivées ont été enregistrées." : "L’autorisation de consulter l’agenda est nécessaire pour voir les rendez-vous du jour."} />
            ) : (
              <ul className="flex flex-col gap-[6px]">
                {shownUpcoming.map((visit) => {
                  return (
                    <li key={visit.id}>
                      <div className="group flex w-full flex-wrap motion-safe:animate-[row-in_450ms_ease-out] items-center gap-[9px] rounded-[10px] bg-white px-[10px] py-[10px] shadow-[0_1px_2px_rgba(16,24,40,0.04)] ring-1 ring-inset ring-[#e7ebf1] transition-colors hover:bg-[#fdfefe]">
                        {/* Les actions d’arrivée restent indépendantes de l’ouverture des détails. */}
                        <button
                          type="button"
                          aria-haspopup="dialog"
                          onClick={() => {  setSelectedPatient({ kind: "upcoming", visit }); }}
                          className="flex min-w-0 flex-1 basis-[180px] cursor-pointer items-center gap-[9px] text-left disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                        >
                          <span className="sr-only">Voir les détails du rendez-vous · </span>
                          <span className="w-[32px] shrink-0 font-text text-[13px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-[#232c44]">
                            {visit.time}
                          </span>
                          <PatientReferenceAvatar patientId={visit.patientId} name={visit.patient} size={28} />
                          <span className="min-w-0 flex-1">
                            <span className="block break-words font-text text-[13px] font-semibold leading-[1.35] tracking-[-0.02em] text-[#050515] underline decoration-[#c4cad2] underline-offset-2">
                              {visit.patient}
                            </span>
                            <span className="mt-[4px] block break-words font-text text-[12px] leading-[1.4] tracking-[-0.02em] text-[#5c6571]">
                              {doctorName(visit.doctorId)}{appointmentUnavailable(visit.slotId) ? " · Médecin indisponible, à vérifier" : ""}
                            </span>
                            {agendaCheckInError(state, visit.slotId, visit.patientId, now ? localAgendaStamp(new Date(now)) : undefined) && <span className="mt-1 block break-words text-[12px] leading-[1.4] text-[#805827]">{agendaCheckInError(state, visit.slotId, visit.patientId, now ? localAgendaStamp(new Date(now)) : undefined)}</span>}
                            {appointmentTimeElapsed(visit) && <span className="mt-1 block break-words text-[11px] leading-[1.4] text-[#6b7280]">Horaire passé · arrivée non confirmée</span>}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={!mayCall || !!agendaCheckInError(state, visit.slotId, visit.patientId, now ? localAgendaStamp(new Date(now)) : undefined)}
                          aria-label={`Enregistrer l’arrivée de ${visit.patient} en ${roomOf(
                            visit.doctorId,
                          )}`}
                          onClick={() =>
                            mayCall
                              ? dispatch({
                                  type: "checkInAgenda",
                                  slotId: visit.slotId,
                                  patientId: visit.patientId,
                                  at: Date.now(),
                                })
                              : refuse(
                                  "Vous n’avez pas l’autorisation d’enregistrer l’arrivée d’un patient.",
                                )
                          }
                          className="clinical-touch min-h-[40px] shrink-0 cursor-pointer rounded-full bg-white px-[10px] py-[6px] font-text text-[12px] font-semibold leading-[1.3] text-[#232c44] ring-inset ring-1 ring-[#e4e9f0] transition-colors hover:bg-navy hover:text-[#f5fdff] hover:ring-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                        >
                          Arrivée
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          {/* waiting room */}
          <Panel
            title="Salle d’attente"
            count={shownQueue.length === queue.length ? `${queue.length} en attente` : `${shownQueue.length} sur ${queue.length} en attente`}
          >
            {pausedConsults.length > 0 && <div className="mb-3 rounded-[10px] bg-[#fff9ec] p-3 ring-1 ring-inset ring-[#ead9b5]"><p className="text-[12px] font-semibold text-[#704a0a]">Consultations en attente · {pausedConsults.length}</p><p className="mt-1 text-[12px] text-[#704a0a]">Patient sorti de la salle de consultation ; présence en salle d’attente non précisée.</p><ul className="mt-2 space-y-1">{pausedConsults.map(({visit, patient}) => <li key={visit.id} className="break-words text-[12px] text-[#344054]"><strong>{patient.name}</strong> · {doctorName(visit.doctorId)} · En attente</li>)}</ul></div>}
            {shownQueue.length === 0 ? (
              queue.length ? <EmptyState compact kind="search" title="Aucun patient ne correspond aux filtres" description="Modifiez votre recherche ou le filtre médecin." /> : <div className="flex h-full items-center justify-center py-4"><EmptyState compact className="w-full" kind="empty" title="Aucun patient en attente" description="Les arrivées enregistrées s’afficheront ici jusqu’à leur appel." /></div>
            ) : (
              <ul className="flex flex-col gap-[6px]">
                {shownQueue.map((entry) => (
                  <motion.li key={entry.id} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.14 }}>
                    <div className="flex w-full flex-wrap items-center gap-[9px] rounded-[10px] bg-white px-[10px] py-[10px] shadow-[0_1px_2px_rgba(16,24,40,0.04)] ring-1 ring-inset ring-[#e7ebf1]">
                      <span className="flex size-[20px] shrink-0 items-center justify-center rounded-full bg-white font-text text-[12px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0]">
                        <span aria-label={`Passage numéro ${entry.number}`}>{entry.number}</span>
                      </span>
                      <PatientReferenceAvatar patientId={entry.patientId} name={entry.patient} size={28} />
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-[4px]">
                          <button type="button" aria-label={`Voir les détails de ${entry.patient}`} aria-haspopup="dialog" onClick={() => {  setSelectedPatient({ kind: "waiting", entry }); }} className="block max-w-full break-words text-left font-text text-[13px] font-semibold leading-[1.35] tracking-[-0.02em] text-[#050515] underline decoration-[#c4cad2] underline-offset-2 hover:text-[#345477] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">{entry.patient}</button>
                        </div>
                        {(appointmentUnavailable(entry.appointmentSlotId) || unavailableNow(entry.doctorId)) && <p className="mt-1 break-words text-[12px] font-semibold leading-[1.4] text-[#805827]">Médecin indisponible · prise en charge à vérifier</p>}
                        {entry.walkIn && <p className="mt-[5px] break-words font-text text-[12px] leading-[1.4] text-[#59626e]"><span className="font-semibold text-[#77480a]">Sans rendez-vous</span>{entry.reason ? ` · ${entry.reason}` : ""}</p>}
                        <div className="mt-[4px] flex flex-wrap items-center gap-[4px] font-text text-[12px] leading-[1.4] tracking-[-0.02em] text-[#5c6571]">
                            <span
                              className={
                                entry.waited >= LONG_WAIT
                                  ? "text-[#77480a]"
                                  : undefined
                              }
                            >
                              {`${entry.waited} min`}
                            </span>
                          <span aria-hidden="true">·</span>
                            <span className="break-words">
                              {doctorName(entry.doctorId)}
                            </span>
                        </div>
                      </div>
                      {mayCall && !state.consults.some(consult => consult.patientId === entry.patientId && !consult.finishedAt) && (actor?.role !== "doctor" || actor.id === entry.doctorId) && <button type="button" aria-label={`Retirer l’arrivée de ${entry.patient}`} onClick={() => setRemoveEntry(entry)} className="clinical-touch min-h-[40px] rounded-full px-2 text-[12px] font-semibold text-[#6b3440] hover:bg-[#fbeef0] focus-visible:outline-2 focus-visible:outline-[#232c44]">Retirer</button>}
                      <button
                        type="button"
                        data-call="true"
                        disabled={!canCallEntry(entry)}
                        aria-label={
                          canCallEntry(entry)
                            ? `Appeler ${entry.patient} en ${roomOf(entry.doctorId)}`
                            : `Appeler — indisponible : vérifiez les autorisations, le médecin affecté et la disponibilité de la salle de consultation pour ${entry.patient}`
                        }
                        onClick={() => call(entry)}
                        className="clinical-touch min-h-[40px] shrink-0 rounded-full bg-white px-[10px] py-[5px] font-text text-[12px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#cbd4df] hover:bg-navy hover:text-[#f5fdff] disabled:cursor-not-allowed disabled:bg-[#f1f4f8] disabled:text-[#697586] disabled:hover:bg-[#f1f4f8] disabled:hover:text-[#697586] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                      >
                        Appeler
                      </button>
                    </div>
                  </motion.li>
                ))}
              </ul>
            )}
          </Panel>

          {/* doctors */}
          <Panel
            title="Médecins et salles de consultation"
          >
            <ul className="flex flex-col gap-[6px]">
              {doctors.map((slot) => {
                const member = slot.member;
                const onShift = member?.status === "on-shift";
                const occupant = roomWith(slot.doctorId);
                const sharedBusy = !occupant && !!sharedRoomOccupantOf(state, slot.doctorId);
                const status = occupant
                  ? occupant.source === "consultation" ? { label: "En consultation", className: STATUS_TONE_CLASS[STATE["in-consult"].tone] } : occupant.passageId && state.queueRoomArrived.includes(occupant.passageId) ? { label: "Arrivée en salle de consultation confirmée", className: STATUS_TONE_CLASS.success } : { label: "Appelé · arrivée à confirmer", className: STATUS_TONE_CLASS.warning }
                  : sharedBusy ? { label: "Salle de consultation partagée occupée", className: STATUS_TONE_CLASS[STATE.done.tone] }
                  : unavailableNow(slot.doctorId)
                    ? { label: "Indisponible maintenant", className: STATUS_TONE_CLASS[STATE.done.tone] }
                    : !onShift ? { label: MEMBER_STATUS_LABEL[member.status], className: STATUS_TONE_CLASS[MEMBER_STATUS_TONE[member.status]] }
                    : { label: "Sans patient", className: STATUS_TONE_CLASS.neutral };
                const nextInLine = queue.find(
                  (entry) => entry.doctorId === slot.doctorId,
                );
                const canReturn = Boolean(occupant?.source === "waiting" && occupant.passageId && !state.consults.some(consult => consult.waitingPassageId === occupant.passageId || (consult.patientId === occupant.patientId && !consult.finishedAt)) && mayCall && (actor?.role !== "doctor" || actor.id === slot.doctorId));
                return (
                  <li key={slot.doctorId}>
                    <article className="motion-safe:animate-[row-in_450ms_ease-out] rounded-[10px] bg-white p-[12px] shadow-[0_1px_2px_rgba(16,24,40,0.04)] ring-1 ring-inset ring-[#e7ebf1]">
                      <div className="flex flex-wrap items-start gap-[9px]">
                        {member ? (
                          <MemberAvatar
                            member={member}
                            size={30}
                            className="bg-[#f7f9fb]"
                          />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-[#f7f9fb] font-text text-[13px] font-semibold text-[#232c44] ring-inset ring-1 ring-[#e4e9f0]"
                          >
                            ?
                          </span>
                        )}
                        <span className="min-w-[120px] flex-1">
                          <span className="block break-words font-text text-[12px] font-semibold leading-[1.35] tracking-[-0.02em] text-[#050515]">
                            {doctorName(slot.doctorId)}
                          </span>
                          <span className="mt-[4px] block break-words font-text text-[12px] leading-[1.4] tracking-[-0.02em] text-[#5c6571]">
                            {member?.unit ?? "Service non renseigné"} · {slot.room}
                          </span>
                        </span>
                          <span
                            className={`max-w-full rounded-full px-[8px] py-[4px] font-text text-[12px] font-semibold leading-[1.35] tracking-[-0.02em] ${status.className}`}
                          >
                            {status.label}
                          </span>
                      </div>

                      {occupant && unavailableNow(slot.doctorId) && <p className="mt-2 text-[12px] font-semibold text-[#805827]">Médecin indisponible maintenant · patient conservé en salle de consultation.</p>}
                      <div className="mt-[9px] flex flex-wrap items-center gap-[8px] border-t border-[#eef1f5] pt-[8px]">
                        {canReturn && occupant && <button type="button" onClick={() => setReturnPassageId(occupant.passageId!)} className="clinical-touch min-h-[40px] max-w-full rounded-full bg-[#eef1f5] px-3 text-left text-[12px] font-semibold leading-[1.4] text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-[#232c44]">Remettre en attente {occupant.name}</button>}
                        {occupant && !canReturn && <span className="min-w-0 flex-1 break-words font-text text-[12px] leading-[1.4] text-[#5c6571]">{occupant.name}</span>}
                        {!occupant && !nextInLine && <span className="min-w-0 flex-1 text-[12px] text-[#5c6571]">Aucun patient en attente</span>}
                        {occupant?.source === "consultation" ? (
                            <button
                              type="button"
                              disabled={!onShift || !mayCall || (actor?.role === "doctor" && actor.id !== slot.doctorId)}
                              onClick={() =>
                                mayCall
                                  ? dispatch({
                                      type: "roomFree",
                                      doctorId: slot.doctorId,
                                    })
                                  : refuse(
                                      "Vous n’avez pas l’autorisation de libérer cette salle de consultation.",
                                    )
                              }
                              className="shrink-0 cursor-pointer rounded-full bg-white px-[9px] py-[5px] font-text text-[12px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0] transition-colors hover:bg-[#e6ebf2] disabled:cursor-default disabled:bg-transparent disabled:text-[#c2c8d1] disabled:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                            >
                              Libérer la salle de consultation
                            </button>
                        ) : !occupant && nextInLine ? (
                          <button
                            type="button"
                            disabled={
                              !onShift ||
                              !nextInLine ||
                              !canCallEntry(nextInLine)
                            }
                            onClick={() => nextInLine && call(nextInLine)}
                            className="clinical-touch min-h-[40px] max-w-full cursor-pointer rounded-full bg-[#f1f4f8] px-[12px] py-[5px] text-left font-text text-[12px] font-semibold leading-[1.35] text-[#232c44] transition-colors hover:bg-[#e6ebf2] disabled:cursor-not-allowed disabled:bg-[#f1f4f8] disabled:text-[#59626e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                          >
                            Appeler le suivant : {nextInLine.patient}
                          </button>
                        ) : null}
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>




      </section>

      {selectedPatient && <Modal open onClose={() => setSelectedPatient(null)} labelledBy="waiting-patient-detail-title" title="Détails du patient" subtitle={selectedPatient.kind === "waiting" ? "Salle d’attente" : "Patient attendu"} footer={<div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
        <button type="button" data-autofocus onClick={() => setSelectedPatient(null)} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Fermer</button>
        {detailPatient && can("records.view") && <button type="button" onClick={() => { setSelectedPatient(null); dispatch({ type: "record", id: detailPatient.id }); }} className="clinical-touch min-h-[40px] rounded-full bg-[#eef1f5] px-4 text-[13px] font-semibold text-[#232c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Voir le dossier</button>}
        {mayOpenPreconsult && detailPatient && <button type="button" onClick={() => { setSelectedPatient(null); dispatch({ type: "preconsult", patient: detailPatient.id }); }} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">{detailPreconsult ? "Voir la préconsultation" : "Démarrer la préconsultation"}</button>}
      </div>}>
        <div className="space-y-4 px-5 py-4 font-text text-[13px] leading-[1.5] text-[#232c44]">
          <div><p className="break-words text-[16px] font-semibold text-[#050616]">{detailName}</p>{selectedPatient.kind === "waiting" && <p className="text-[#59626e]">Passage n° {selectedPatient.entry.number}</p>}{detailPatient && can("records.view") && <p className="text-[#59626e]">{detailPatient.mrn}</p>}</div>
          <dl className="grid grid-cols-1 gap-3 rounded-[10px] bg-[#f7f9fb] p-4 sm:grid-cols-2">
            <div><dt className="text-[12px] font-semibold text-[#59626e]">Statut</dt><dd>{selectedPatient.kind === "waiting" ? (selectedPatient.entry.walkIn ? "En salle d’attente · Sans rendez-vous" : "En salle d’attente") : "Attendu"}</dd></div>
            <div><dt className="text-[12px] font-semibold text-[#59626e]">Médecin destinataire</dt><dd className="break-words">{doctorName(detailDoctorId)}</dd></div>
            <div><dt className="text-[12px] font-semibold text-[#59626e]">Salle de consultation attribuée</dt><dd>{roomOf(detailDoctorId)}</dd></div>
            {detailVisit && !(selectedPatient.kind === "waiting" && selectedPatient.entry.walkIn) && <div><dt className="text-[12px] font-semibold text-[#59626e]">Rendez-vous prévu</dt><dd>{detailVisit.time}</dd></div>}
            {selectedPatient.kind === "waiting" && selectedPatient.entry.arrived && <div><dt className="text-[12px] font-semibold text-[#59626e]">Arrivée enregistrée</dt><dd>{selectedPatient.entry.arrived}</dd></div>}
            <div className="sm:col-span-2"><dt className="text-[12px] font-semibold text-[#59626e]">Motif</dt><dd className="break-words">{detailReason || "Non renseigné"}</dd></div>
          </dl>
          {!detailPatient && <p className="text-[#59626e]">Dossier indisponible ou identité ambiguë : les actions liées au dossier ne sont pas proposées.</p>}
        </div>
      </Modal>}
      {returnPassageId && <Modal open compact onClose={() => setReturnPassageId(null)} labelledBy="return-passage-title" title="Remettre en attente ?" subtitle="Correction de l’appel dans cette session de démonstration." footer={<div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end"><button type="button" data-autofocus onClick={() => setReturnPassageId(null)} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Conserver l’appel</button><button type="button" onClick={() => { if (lastAnnouncedPassage.current === returnPassageId) { window.speechSynthesis?.cancel(); lastAnnouncedPassage.current = null; } dispatch({ type: "queueReturn", passageId: returnPassageId }); setReturnPassageId(null); }} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white">Remettre en attente</button></div>}><p className="px-5 py-4 text-[13px] leading-[1.5] text-[#344054]">Le passage retrouvera sa place initiale et son numéro. Cette correction est possible uniquement si aucune consultation liée n’a commencé ; elle ne signifie pas que le patient est sorti.</p></Modal>}
      {removeEntry && <Modal open compact onClose={() => setRemoveEntry(null)} labelledBy="remove-arrival-title" title="Retirer cette arrivée ?" subtitle="Correction limitée à cette session de démonstration." footer={<div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end"><button type="button" data-autofocus onClick={() => setRemoveEntry(null)} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Conserver</button><button type="button" onClick={() => { dispatch({ type: "queueRemove", passageId: removeEntry.id }); setRemoveEntry(null); }} className="clinical-touch min-h-[40px] rounded-full bg-[#9b1c1c] px-4 text-[13px] font-semibold text-white">Retirer l’arrivée</button></div>}><p className="px-5 py-4 text-[13px] leading-[1.5] text-[#344054]">{removeEntry.patient} sera retiré de la file. Un rendez-vous associé reste dans l’agenda et pourra être enregistré à nouveau. Cette action ne signifie pas que le patient a été pris en charge.</p></Modal>}

      {outOpen && (
        <RecentlyOutDialog
          visits={seen}
          doctorName={doctorName}
          roomOf={roomOf}
          canOpenRecord={(id) => can("records.view") && state.patients.some(patient => patient.id === id)}
          onOpenRecord={(id) => {
            if (!can("records.view") || !state.patients.some(patient => patient.id === id)) return;
            setOutOpen(false);
            dispatch({ type: "record", id });
          }}
          onClose={() => setOutOpen(false)}
        />
      )}
    </div>
  );
}
