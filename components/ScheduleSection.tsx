"use client";
import { doctorUnavailable } from "@/lib/doctor-absence";
import { localAgendaStamp, slotIsFuture, recordSlotAvailable } from "@/lib/record-appointment";
import { agendaSlotsForDates, doctorSchedule, withinDoctorHours } from "@/lib/agenda-slots";
import { dayListItems, isSummarisedRun, type FreeRun } from "@/lib/agenda-free-runs";
import { matchesSearchFields, normalizeSearchTerm } from "@/lib/search-normalization";
import { memberDisplayName } from "@/lib/member-display";
import { Tooltip } from "./Tooltip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, CalendarRange, Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { m } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";


import { PatientAvatar } from "./PatientAvatar";
import { MemberAvatar } from "./MemberAvatar";

/* "Schedule": the three consulting rooms for the week. The week grid holds the appointments —
   a patient, a doctor, a day and a time — and the list answers "when can each doctor take the next
   one". Clicking an appointment opens it to move or cancel; clicking a free slot books it. */
import { useEffect, useMemo, useState } from "react";

import { useDashboard } from "@/lib/dashboard-context";
import {
  dashboard,
  clockOf,
  minutesOf,
  weekdayIndex,
} from "@/lib/mock-data";
import type { ClinicDay, Member, Patient, ScheduleSlot } from "@/lib/mock-data";
import { ScheduleAppointment } from "./ScheduleAppointment";
import { DatePicker } from "./DatePicker";
import { EmptyState } from "./EmptyState";
import { SearchField } from "./SearchField";
import { PILL_BASE, PILL_TONE } from "@/components/ui/pill";

type View = "day" | "week";

const VIEWS: { id: View; label: string }[] = [
  { id: "day", label: "Jour" },
  { id: "week", label: "Semaine" },
];

/** "2026-10-20" -> "Tue 20 Oct" */
function dayLabel(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
}

/** "2026-12-21","2026-12-27" -> "Semaine du 21 au 27 déc. 2026" (month/year repeated only when needed) */
function weekRangeLabel(startIso: string, endIso: string) {
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  const day = (date: Date) => date.getDate();
  const month = (date: Date) => date.toLocaleDateString("fr-FR", { month: "short" });
  const monthYear = (date: Date) => date.toLocaleDateString("fr-FR", { month: "short", year: "numeric" });
  if (start.getFullYear() !== end.getFullYear())
    return `Semaine du ${day(start)} ${monthYear(start)} au ${day(end)} ${monthYear(end)}`;
  if (start.getMonth() === end.getMonth())
    return `Semaine du ${day(start)} au ${day(end)} ${monthYear(end)}`;
  return `Semaine du ${day(start)} ${month(start)} au ${day(end)} ${monthYear(end)}`;
}

/** "14:30" -> "02:30 PM" */
function clock(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** "2026-10-20" -> "20 Oct", the way the patient panel writes a next visit */
function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
}

/** "2026-10-20" + "09:00" -> one sortable string */
const stamp = (slot: ScheduleSlot) => `${slot.date} ${slot.time}`;

/**
 * The week, and the appointments in it. Everything lives in this screen: an appointment is a slot
 * plus a patient, so moving it to another slot, cancelling it or booking a free one only rewrites
 * this list — and the panel's "next visit" follows through the context.
 */
export function ScheduleSection() {
  const { state, dispatch, can } = useDashboard();
  const reduceMotion = useSafeReducedMotion();
  /* seeing the week and filling a slot are two different acts */
  const mayBook = can("schedule.book");
  const [view, setView] = useState<View>("day");
  const [clockStamp, setClockStamp] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  useEffect(() => {
    const update = () => setClockStamp(localAgendaStamp());
    const now = localAgendaStamp();
    setClockStamp(now);
    setSelectedDate(now.slice(0, 10));
    const timer = window.setInterval(update, 30000);
    return () => window.clearInterval(timer);
  }, []);
  const actualToday = clockStamp.slice(0, 10);
  const date = selectedDate || dashboard.schedule.week[0].date;
  const shiftDate = (value: string, amount: number) => {
    const d = new Date(`${value}T12:00:00`);
    d.setDate(d.getDate() + amount);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  /** slotId -> the appointment in it: the patient, and the doctor it is with */
  const bookings = state.scheduleBookings;
  const appointmentPatient = state.patients.find(
    (patient) => patient.id === state.appointmentPatientId,
  );
  /** the appointment sheet: the slot it was opened from */
  const [editor, setEditor] = useState<string | null>(null);

  const members = state.members;
  const memberOf = (id: string): Member | undefined =>
    members.find((m) => m.id === id);
  const doctorName = (id: string) => {
    const member = memberOf(id);
    return member ? memberDisplayName(member, state.signedInId) : "Médecin non attribué";
  };

  /* the room each doctor sits in, set in Settings -> Hours & rooms */
  const roomOf = (id: string) => state.rooms[id]?.trim() || "Accueil";
  const selectedDay = new Date(`${date}T12:00:00`);
  const monday = shiftDate(date, -((selectedDay.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, index) => {
    const dayDate = shiftDate(monday, index);
    return { date: dayDate, day: dayDate.slice(-2) };
  });
  const slots = useMemo(() => agendaSlotsForDates(days.map(day => day.date), state, bookings), [date, state.hours, state.slotMinutes, state.doctorAvailability, state.doctorAbsences, state.members, bookings]);

  /* The grid is the clinic's own week, set in Settings, and every day carries its own span: Saturday
     can be a morning while Monday runs the whole day. The grid runs from the earliest opening to the
     latest closing, stretches by the hour to hold an appointment booked outside that, hatches the
     days the clinic is shut, and leaves each column pale outside its own hours. A free slot is only
     offered inside them. */
  const { days: workdays } = state.hours;
  const clinicDay = (date: string): ClinicDay | undefined =>
    workdays[weekdayIndex(date)];
  const worksOn = (date: string) => clinicDay(date)?.on ?? false;
  const times = slots.map((slot) => minutesOf(slot.time));
  const opens = workdays
    .filter((day) => day.on)
    .map((day) => minutesOf(day.open));
  const closes = workdays
    .filter((day) => day.on)
    .map((day) => minutesOf(day.close));
  /* the grid keeps a 08:00–17:00 frame even before a day is lit, so it never collapses */
  const earliest = Math.min(
    opens.length ? Math.min(...opens) : 8 * 60,
    ...(times.length ? times : [17 * 60]),
  );
  const latest = Math.max(
    closes.length ? Math.max(...closes) : 17 * 60,
    ...(times.length ? times.map((time) => time + 30) : [0]),
  );
  /** the first whole hour the grid draws: the earliest opening, or earlier if something was booked */
  const fromMin = Math.floor(earliest / 60) * 60;
  /** and the last one, with half an hour of air under the latest appointment */
  const toMin = Math.ceil(latest / 60) * 60;
  const gridSpan = toMin - fromMin;
  const hours = Array.from(
    { length: gridSpan / 60 },
    (_, index) => fromMin / 60 + index,
  );
  /** the hours that matter to some day — its opening and closing — so the ruler always names them */
  const edges = new Set(
    workdays
      .filter((day) => day.on)
      .flatMap((day) => [minutesOf(day.open), minutesOf(day.close)]),
  );
  /** "14:30" -> 43.7 … a percentage down the grid, for placing the chip */
  const offset = (time: string) =>
    ((minutesOf(time) - fromMin) / gridSpan) * 100;
  /** inside the hours of the day the slot sits on: the only slots one can book */
  const bookingOfForDemo = (id: string) => bookings.some(booking => booking.slotId === id);
  const bookable = (slot: ScheduleSlot) => {
    if (!bookings.some((booking) => booking.slotId === slot.id) && state.members.some((member) => member.id === slot.doctorId && member.archived)) return false;
    const day = clinicDay(slot.date);
    if (!day?.on || (!bookingOfForDemo(slot.id) && !slotIsFuture(slot, clockStamp || localAgendaStamp()))) return false;
    const at = minutesOf(slot.time);
    const existing = bookings.find(booking => booking.slotId === slot.id);
    const duration = existing?.durationMinutes ?? doctorSchedule(state, slot.doctorId).slotMinutes;
    if (at < minutesOf(day.open) || at + duration > minutesOf(day.close)) return false;
    return existing ? withinDoctorHours(slot, existing.doctorId, duration, state) : recordSlotAvailable(slot, "", bookings, state.hours, duration, slot.doctorId, undefined, clockStamp || undefined, state);
  };

  const bookingOf = (slotId: string) =>
    bookings.find((booking) => booking.slotId === slotId);
  /** who the appointment in a slot is with — the desk may have given the slot another doctor */
  const doctorOf = (slot: ScheduleSlot) =>
    bookingOf(slot.id)?.doctorId ?? slot.doctorId;
  // Keep archived doctors selectable when they still have appointments, without offering new slots.
  const doctors = state.members.filter((member) => member.role === "doctor" && (!member.archived || bookings.some((booking) => booking.doctorId === member.id)));
  const defaultDoctor = doctors.find((doctor) => doctor.id === state.signedInId && !doctor.archived)
    ?? doctors.find((doctor) => !doctor.archived) ?? doctors[0];
  const [doctorSelection, setDoctorSelection] = useState<{ actor: string | null; id: string } | null>(null);
  const doctorFilter = doctorSelection?.actor === state.signedInId && doctors.some((doctor) => doctor.id === doctorSelection.id)
    ? doctorSelection.id : defaultDoctor?.id;
  const [patientQuery, setPatientQuery] = useState("");
  const searchingPatient = Boolean(normalizeSearchTerm(patientQuery));
  const matchesDoctor = (slot: ScheduleSlot) =>
    doctorOf(slot) === doctorFilter;
  const patientOf = (id?: string): Patient | undefined =>
    id ? state.patients.find((p) => p.id === id) : undefined;

  const free = slots.filter(
    (slot) => !bookingOf(slot.id) && bookable(slot) && matchesDoctor(slot),
  );
  /** appointments the clinic's hours have left behind: a day since shut, or an hour since closed */
  const stranded = slots.filter(
    (slot) => days.some(day => day.date === slot.date) && Boolean(bookingOf(slot.id)) && matchesDoctor(slot) && !bookable(slot),
  );
  const next = free[0];
  const onDay = (date: string) =>
    slots.filter((slot) => {
      const booking = bookingOf(slot.id);
      const patient = patientOf(booking?.patientId);
      return slot.date === date && matchesDoctor(slot) &&
        (!searchingPatient || (!!booking && !!patient && matchesSearchFields(patientQuery, [patient.name, patient.mrn])));
    });
  /* the Day tab is today, patient by patient: the week is Monday-first, so today is its first day */
  // Keep neighbouring appointments independently clickable, including close time slots.
  const minuteGaps = days.flatMap((day) => {
    const times = [...new Set(onDay(day.date).map((slot) => minutesOf(slot.time)))].sort((a, b) => a - b);
    return times.slice(1).map((time, index) => time - times[index]);
  });
  const closestGap = minuteGaps.length ? Math.min(...minuteGaps) : 60;
  const weekGridMinHeight = Math.max(340, 22 + Math.ceil((gridSpan * 29) / closestGap));
  const todayIso = date;
  const todayClinic = clinicDay(todayIso);
  const todaySlots = onDay(todayIso);
  const todayBooked = todaySlots.filter((slot) => bookingOf(slot.id));
  const todayFree = todaySlots.filter(
    (slot) => !bookingOf(slot.id) && bookable(slot),
  );
  const bookingHasElapsed = (slot: ScheduleSlot) => {
    const booking = bookingOf(slot.id);
    if (!booking) return false;
    const now = clockStamp || localAgendaStamp();
    const today = now.slice(0, 10);
    if (slot.date !== today) return slot.date < today;
    const duration = booking.durationMinutes ?? doctorSchedule(state, booking.doctorId).slotMinutes;
    return minutesOf(slot.time) + duration <= minutesOf(now.slice(11));
  };
  const pastAppointments = todayBooked.filter(bookingHasElapsed).length;
  const upcomingAppointments = todayBooked.length - pastAppointments;
  const dayPeriods = [
    { id: "morning", label: "Matin", range: "Avant 12:00", slots: todaySlots.filter((slot) => minutesOf(slot.time) < 12 * 60 && (bookingOf(slot.id) || bookable(slot))) },
    { id: "afternoon", label: "Après-midi", range: "À partir de 12:00", slots: todaySlots.filter((slot) => minutesOf(slot.time) >= 12 * 60 && (bookingOf(slot.id) || bookable(slot))) },
  ];
  const onePeriodHasAppointments = (dayPeriods[0].slots.length > 0) !== (dayPeriods[1].slots.length > 0);
  const dayPeriodsGridClass = onePeriodHasAppointments
    ? dayPeriods[0].slots.length > 0 ? "lg:grid-cols-[minmax(0,2fr)_minmax(220px,1fr)]" : "lg:grid-cols-[minmax(220px,1fr)_minmax(0,2fr)]"
    : "lg:grid-cols-2";
  const searchResults = searchingPatient ? (view === "day" ? todayBooked.length : days.reduce((total, day) => total + onDay(day.date).filter(slot => !!bookingOf(slot.id)).length, 0)) : 0;

  const toast = (text: string) => dispatch({ type: "toast", text });
  /* a slot opens its editor for whoever may book; the rest of the practice reads the week */
  const openSlot = (id: string) =>
    mayBook || bookingOf(id)
      ? setEditor(id)
      : toast(
          "La prise de rendez-vous ne fait pas partie de vos autorisations — elle est réservée aux médecins et aux infirmiers autorisés",
        );

  const book = (slotId: string, patientId: string, doctorId: string | undefined) => {
    const slot = slots.find((s) => s.id === slotId);
    const patient = patientOf(patientId);
    if (!mayBook || !slot || !patient || bookingOf(slotId) || !bookable(slot))
      return;
    const with_ = doctorId ?? slot.doctorId;
    if (!state.members.some(member => member.id === with_ && member.role === "doctor" && !member.archived)) return;
    const duration = doctorSchedule(state, with_).slotMinutes;
    if ((slot.id.startsWith("g~") && slot.doctorId !== with_) || !recordSlotAvailable(slot, patientId, bookings, state.hours, duration, with_, undefined, undefined, state)) { toast("Créneau indisponible : vérifiez les horaires et les conflits du patient ou du médecin."); return; }
    dispatch({
      type: "scheduleBookings",
      tracking: { toSlotId: slotId },
      bookings: [...bookings, { slotId, patientId, doctorId: with_, durationMinutes: duration }],
    });
    if (state.appointmentPatientId === patientId)
      dispatch({ type: "clearPatientAppointment" });
    setEditor(null);
    const doctor = doctorName(with_);
    const room = roomOf(with_);
    dispatch({
      type: "toast",
      title: "Rendez-vous réservé",
      details: [`${dayLabel(slot.date)} à ${clock(slot.time)}`, `${patient.name} · ${doctor} · ${room}`],
      text: `Rendez-vous réservé · ${dayLabel(slot.date)} à ${clock(slot.time)} · ${patient.name} · ${doctor} · ${room}`,
    });
  };

  /** an appointment handed to another doctor: the time stays, the room follows the doctor */
  const reassign = (slotId: string, doctorId: string) => {
    if (!mayBook || !bookingOf(slotId) || !doctors.some((doctor) => doctor.id === doctorId && !doctor.archived)) return;
    const booking = bookingOf(slotId)!;
    const slot = slots.find(item => item.id === slotId);
    if (!slot || !recordSlotAvailable(slot, booking.patientId, bookings, state.hours, booking.durationMinutes ?? state.slotMinutes, doctorId, slotId, undefined, state)) { toast("Médecin indisponible : ce rendez-vous est en conflit ou hors horaires."); return; }
    dispatch({
      type: "scheduleBookings",
      tracking: { fromSlotId: slotId, toSlotId: slotId },
      bookings: bookings.map((b) =>
        b.slotId === slotId ? { ...b, doctorId } : b,
      ),
    });
    toast(`Rendez-vous attribué à ${doctorName(doctorId)} · ${roomOf(doctorId)}`);
  };

  const move = (fromId: string, toId: string) => {
    const booking = bookingOf(fromId);
    const target = slots.find((s) => s.id === toId);
    if (!mayBook || !booking || !target || target.doctorId !== booking.doctorId) return;
    if (!recordSlotAvailable(target, booking.patientId, bookings, state.hours, booking.durationMinutes ?? state.slotMinutes, booking.doctorId, fromId, undefined, state)) { toast("Créneau indisponible : vérifiez les horaires et les conflits du patient ou du médecin."); return; }
    dispatch({
      type: "scheduleBookings",
      tracking: { fromSlotId: fromId, toSlotId: toId },
      bookings: bookings.map((b) =>
        b.slotId === fromId ? { ...b, slotId: toId } : b,
      ),
    });
    setEditor(null);
    toast(
      `Rendez-vous déplacé au ${dayLabel(target.date)} à ${clock(target.time)} · ${doctorName(booking.doctorId)}`,
    );
  };

  const cancel = (slotId: string) => {
    const booking = bookingOf(slotId);
    const slot = slots.find((s) => s.id === slotId);
    if (!booking || !slot) return;
    const patient = patientOf(booking.patientId);
    dispatch({
      type: "scheduleBookings",
      bookings: bookings.filter((b) => b.slotId !== slotId),
    });
    setEditor(null);
    toast(
      `Rendez-vous annulé · ${patient?.name ?? "Patient"} · ${dayLabel(slot.date)} à ${slot.time}`,
    );
  };

  const edited = editor ? slots.find((slot) => slot.id === editor) : undefined;
  const editedBooking = editor ? bookingOf(editor) : undefined;
  const editedPatient = patientOf(editedBooking?.patientId);

  /**
   * Une ligne du jour : un rendez-vous, ou un créneau libre resté seul. Les plages libres de
   * trois créneaux et plus sont résumées par `freeRunBand`, qui garde chaque heure cliquable.
   */
  const daySlotRow = (slot: ScheduleSlot) => {
                  const booking = bookingOf(slot.id);
                  const patient = patientOf(booking?.patientId);
                  /* a free slot outside the clinic's hours is not offered, the way the grid hides it */
                  if (!patient && !bookable(slot)) return null;
                  const late = !bookable(slot);
                  const absence = !!booking && doctorUnavailable(state.doctorAbsences, booking.doctorId, slot.date, slot.time, booking.durationMinutes ?? state.slotMinutes);
                  const room = roomOf(doctorOf(slot));
                  const doctor = doctorName(doctorOf(slot));
                  const who = patient?.name ?? "Patient";
                  return (
                    <m.li key={slot.id} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.12 }}>
                      <Tooltip className="flex w-full"><button
                        type="button"
                        data-agenda-booked={patient ? "true" : "false"}
                        aria-haspopup={patient || mayBook ? "dialog" : undefined}
                        aria-disabled={!patient && !mayBook}
                        title={
                          mayBook || patient
                            ? undefined
                            : "La réservation n’est pas autorisée pour votre profil"
                        }
                        onClick={() => openSlot(slot.id)}
                        className={`flex w-full cursor-pointer flex-wrap items-center gap-[8px] rounded-card px-[12px] py-[10px] text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.997] ${
                          patient
                            ? late
                              ? "bg-[#fbf4e6] ring-inset ring-1 ring-[#ecd9b6] hover:bg-[#fdf8ee]"
                              : "bg-white ring-inset ring-1 ring-[#dce4ee] hover:bg-[#f5f8fc] hover:ring-[#aabbd0]"
                            : "border border-dashed border-[#ccd4de] bg-white/50 hover:bg-white"
                        }`}
                      >
                        <span className="w-[44px] sm:w-[58px] shrink-0 font-text text-label font-semibold leading-none tabular-nums tracking-[-0.02em] text-navy">
                          {clock(slot.time)}
                        </span>
                        {patient ? (
                          <PatientAvatar patient={patient} size={26} />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="flex size-[26px] shrink-0 items-center justify-center rounded-full border border-dashed border-[#ccd4de] font-text text-meta leading-none text-muted-foreground"
                          >
                            <Plus aria-hidden="true" className="size-[12px]" strokeWidth={1.75} />
                          </span>
                        )}
                        <span className="min-w-[120px] flex-1">
                          <span className="flex min-w-0 flex-wrap items-center gap-x-[6px] gap-y-[4px]">
                            <span className={`min-w-0 break-words font-text text-label font-semibold leading-[1.3] tracking-[-0.02em] ${patient ? late ? "text-[#8a6a2f]" : "text-[#050515]" : "text-[#4f7a14]"}`}>{patient ? who : "Créneau libre"}</span>
                          </span>
                          <span className="mt-[4px] block break-words font-text text-meta leading-[1.35] tracking-[-0.02em] text-muted-foreground">
                            {doctor} · {room}{patient?.archived ? " · Dossier archivé" : ""}
                          </span>
                        </span>
                        <span className="ml-auto flex shrink-0 items-center gap-[6px]">
                          {patient ? (
                            <>
                              {late && (
                                <span className="rounded-full bg-[#f6e6c6] px-[8px] py-[4px] font-text text-meta font-semibold leading-none tracking-[-0.02em] text-[#8a6a2f]">
                                  {absence ? "Médecin indisponible · à vérifier" : "Hors horaires"}
                                </span>
                              )}
                              <Badge variant="outline" className="border-0 rounded-full bg-white px-[8px] py-[4px] font-text text-meta font-semibold leading-none tracking-[-0.01em] text-[#5c626b] ring-inset ring-1 ring-[#e4e9f0]">
                                réservé
                              </Badge>
                              {bookingHasElapsed(slot) && <Badge variant="outline" title="L’horaire est passé ; la présence n’est pas confirmée." aria-label="Horaire passé, présence non confirmée" className="border-0 rounded-full bg-[#eef1f5] px-[8px] py-[4px] font-text text-[11px] font-semibold leading-none tracking-[-0.01em] text-ink-soft">
                                Passé
                              </Badge>}
                            </>
                          ) : (
                            <Badge variant="outline" className="border-0 rounded-full bg-success-soft px-[8px] py-[4px] font-text text-meta font-semibold leading-none tracking-[-0.02em] text-success-ink">
                              Réserver
                            </Badge>
                          )}
                        </span>
                        <span className="sr-only">{dayLabel(slot.date)} · {patient ? "modifier le rendez-vous" : "réserver ce créneau"}</span>
                      </button></Tooltip>
                    </m.li>
                  );
  };

  /** La plage libre : une ligne de résumé, puis une pastille par heure disponible. */
  const freeRunBand = (run: FreeRun) => {
    const first = run.slots[0];
    const last = run.slots[run.slots.length - 1];
    const doctor = doctorName(doctorOf(first));
    const room = roomOf(doctorOf(first));
    return (
      <m.li
        key={run.key}
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.12 }}
      >
        <div className="rounded-card border border-dashed border-[#ccd4de] bg-white/50 px-[12px] py-[10px]">
          <div className="flex flex-wrap items-center gap-[8px]">
            <span className="w-[44px] shrink-0 font-text text-label font-semibold leading-none tabular-nums tracking-[-0.02em] text-[#4f7a14] sm:w-[58px]">
              {clock(first.time)}
            </span>
            <span className="min-w-[120px] flex-1">
              <span className="block break-words font-text text-label font-semibold leading-[1.3] tracking-[-0.02em] text-[#4f7a14]">
                {run.slots.length} créneaux libres · {clock(first.time)} – {clock(last.time)}
              </span>
              <span className="mt-[4px] block break-words font-text text-meta leading-[1.35] tracking-[-0.02em] text-muted-foreground">
                {doctor} · {room} · choisissez l’heure
              </span>
            </span>
          </div>
          <ul className="mt-[8px] flex flex-wrap gap-[6px]">
            {run.slots.map((free) => (
              <li key={free.id}>
                <button
                  type="button"
                  data-agenda-booked="false"
                  aria-haspopup={mayBook ? "dialog" : undefined}
                  aria-disabled={!mayBook}
                  aria-label={`Réserver le créneau de ${clock(free.time)} · ${dayLabel(free.date)} · ${doctor} · ${room}`}
                  onClick={() => openSlot(free.id)}
                  className={`${PILL_BASE} min-h-[36px] bg-white px-[10px] py-[5px] font-text text-meta font-semibold tabular-nums leading-none text-[#3f6310] ring-1 ring-inset ring-[#ccd4de] hover:bg-[#f5f8fc] hover:ring-[#aabbd0] aria-disabled:cursor-not-allowed aria-disabled:opacity-50`}
                >
                  {clock(free.time)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </m.li>
    );
  };

  if (!selectedDate) return <div className="p-5 text-label text-ink-soft">Chargement de la date locale…</div>;
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section className="flex min-h-0 flex-1 flex-col rounded-panel bg-white px-[14px] py-[16px] sm:px-[22px] sm:py-[20px]">
        {appointmentPatient && (
          <div
            className="mb-[12px] flex flex-wrap items-center gap-[10px] rounded-card bg-[#eef4fb] px-[14px] py-[10px] font-text text-[11px] text-navy"
            role="status"
          >
            <span>
              <strong>Rendez-vous pour {appointmentPatient.name}</strong> · Choisissez un créneau libre dans l’agenda.
            </span>
            <button
              type="button"
              onClick={() => dispatch({ type: "clearPatientAppointment" })}
              className="ml-auto rounded-full bg-white px-[10px] py-[6px] text-label font-semibold"
            >
              Annuler la réservation
            </button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-[8px] xl:flex-nowrap">
          <h1 className="shrink-0 font-display text-[18px] font-semibold leading-[1.2] tracking-[-0.02em] text-[#10192b]">Agenda</h1>
          <div role="group" aria-label="Vue de l’agenda" className="flex w-fit max-w-full gap-[2px] rounded-full bg-[#eef1f5] p-[3px]">
            {VIEWS.map((option) => {
              const active = view === option.id;
              return <Button variant={null} size={null} key={option.id} type="button" aria-pressed={active} onClick={() => setView(option.id)} className={`flex min-h-[40px] shrink-0 cursor-pointer items-center gap-[6px] whitespace-nowrap rounded-full px-[14px] font-text text-label font-semibold leading-none tracking-[-0.02em] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#62718a] ${active ? "bg-primary text-white shadow-[0_2px_5px_rgba(16,24,40,0.16)] hover:bg-primary hover:text-white" : "text-ink-soft hover:bg-white/70 hover:text-[#2c3037]"}`}>
                {option.id === "day" ? <CalendarDays aria-hidden="true" className="size-[13px]" strokeWidth={1.75} /> : <CalendarRange aria-hidden="true" className="size-[13px]" strokeWidth={1.75} />}
                {option.label}
              </Button>;
            })}
          </div>
          <div className="w-full min-w-0 sm:ml-auto sm:w-[260px] lg:shrink-0">
            <SearchField value={patientQuery} onChange={setPatientQuery} label="Rechercher un patient dans l’agenda" placeholder="Nom ou numéro de dossier…" clearLabel="Effacer la recherche de patient" width="w-full" touchFriendly />
          </div>
        </div>
        <div className="mt-3 flex min-h-0 min-w-0 flex-1 flex-col gap-3 lg:flex-row">
          <aside id="agenda-filter-panel" aria-label="Filtres et date de l’agenda" className="flex shrink-0 flex-col gap-4 rounded-surface border border-[#e5eaf1] bg-[#f8fafc] p-3 lg:w-[232px] lg:overflow-y-auto">
            <section aria-labelledby="agenda-date-filter-title">
              <h2 id="agenda-date-filter-title" className="mb-2 font-text text-meta font-semibold uppercase tracking-[0.06em] text-ink-soft">Date</h2>
              <label htmlFor="agenda-date" className="sr-only">Date sélectionnée</label>
              <DatePicker id="agenda-date" label="la date de l’agenda" value={selectedDate} onChange={setSelectedDate} min="1900-01-01" max="2100-12-31" />
              <div className="mt-2 grid grid-cols-[40px_40px_1fr] gap-1.5">
                <button type="button" aria-label={view === "day" ? "Jour précédent" : "Semaine précédente"} onClick={() => setSelectedDate(shiftDate(selectedDate, view === "day" ? -1 : -7))} className={`${PILL_BASE} ${PILL_TONE.outline} grid min-h-[40px] min-w-[40px] place-items-center`}><ChevronLeft aria-hidden="true" className="size-4" /></button>
                <button type="button" aria-label={view === "day" ? "Jour suivant" : "Semaine suivante"} onClick={() => setSelectedDate(shiftDate(selectedDate, view === "day" ? 1 : 7))} className={`${PILL_BASE} ${PILL_TONE.outline} grid min-h-[40px] min-w-[40px] place-items-center`}><ChevronRight aria-hidden="true" className="size-4" /></button>
                <button type="button" onClick={() => setSelectedDate(localAgendaStamp().slice(0, 10))} className={`${PILL_BASE} ${PILL_TONE.outline} min-h-[40px] whitespace-nowrap px-2 text-meta`}>Aujourd’hui</button>
              </div>
              {view === "week" && <p className="mt-2 text-[11px] leading-[1.4] text-ink-soft">{weekRangeLabel(days[0].date, days[6].date)}</p>}
            </section>
            {doctors.length > 1 && <section aria-labelledby="agenda-doctor-filter-title">
              <h2 id="agenda-doctor-filter-title" className="mb-2 font-text text-meta font-semibold uppercase tracking-[0.06em] text-ink-soft">Médecins</h2>
              <div role="group" aria-label="Filtrer par médecin" className="flex flex-col gap-1.5">
                {doctors.map(doctor => {
                  const active = doctorFilter === doctor.id;
                  return <Button variant={null} size={null} key={doctor.id} type="button" aria-pressed={active} onClick={() => setDoctorSelection({ actor: state.signedInId, id: doctor.id })} className={`flex min-h-[42px] w-full justify-start gap-2 rounded-[9px] px-2.5 text-left font-text text-meta font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${active ? "bg-primary text-white shadow-sm" : "bg-white text-ink-soft ring-1 ring-inset ring-[#e4e9f0] hover:bg-accent"}`}>
                    <span aria-hidden="true"><MemberAvatar member={doctor} size={24} /></span>
                    <span className="min-w-0 truncate">{memberDisplayName(doctor, state.signedInId)}{doctor.archived ? " (archivé)" : ""}</span>
                  </Button>;
                })}
              </div>
            </section>}
          </aside>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {searchingPatient && searchResults > 0 ? <p role="status" className="mt-2 text-meta leading-[1.4] text-ink-soft">{searchResults === 0 ? "Aucun rendez-vous ne correspond aux filtres pour cette période." : `${searchResults} rendez-vous correspondant${searchResults > 1 ? "s" : ""} pour cette période.`} Les créneaux libres sont masqués pendant la recherche ; les autres rendez-vous restent réservés.</p> : null}

        {searchingPatient && searchResults === 0 ? (
          <EmptyState kind="search" className="mt-3" title="Aucun rendez-vous trouvé" description={<>Aucun résultat ne correspond à « {patientQuery.trim()} » pour la période et les filtres sélectionnés. Les autres rendez-vous restent réservés.</>} action={{ label: "Effacer la recherche", onClick: () => setPatientQuery("") }} />
        ) : view === "day" ? (
          <div className="mt-[12px] flex min-h-0 flex-1 flex-col">
            {/* today itself: who is in, hour by hour, and the slots still open in it */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[#e8edf3] pb-3">
              <span className="rounded-full bg-primary px-[10px] py-[5px] font-text text-meta font-semibold uppercase leading-none tracking-[0.06em] text-white">
                {dayLabel(todayIso)}
              </span>
              <span className="font-text text-label font-semibold leading-none tracking-[-0.02em] tabular-nums text-navy">
                {searchingPatient
                  ? `${todayBooked.length} rendez-vous affiché${todayBooked.length === 1 ? "" : "s"}`
                  : pastAppointments > 0
                    ? `${pastAppointments} rendez-vous passé${pastAppointments === 1 ? "" : "s"}${upcomingAppointments ? ` · ${upcomingAppointments} à venir` : ""}${todayFree.length ? ` · ${todayFree.length} créneaux libres` : upcomingAppointments ? " · aucun créneau libre" : " · aucun créneau à venir"}`
                    : `${todayBooked.length} rendez-vous · ${todayFree.length} créneaux libres`}
              </span>
              <span className="ml-auto font-text text-meta leading-none tracking-[-0.01em] text-muted-foreground">
                {todayClinic?.on
                  ? `${todayClinic.open}–${todayClinic.close}`
                  : "Le cabinet est fermé ce jour"}
              </span>
            </div>

            <div className="scroll-thin mt-[12px] min-h-0 flex-1 overflow-y-auto pr-[2px] lg:overflow-hidden">
              <div className={`grid grid-cols-1 gap-[12px] lg:h-full lg:min-h-0 lg:gap-[16px] ${dayPeriodsGridClass}`}>
                {dayPeriods.map((period) => (
                  <section key={period.id} aria-labelledby={`agenda-${period.id}`} className={`min-w-0 lg:flex lg:min-h-0 lg:flex-col ${onePeriodHasAppointments && period.slots.length === 0 ? "lg:pt-[1px]" : ""}`}>
                    <div className="mb-2 flex items-baseline gap-2 pb-1">
                      <h2 id={`agenda-${period.id}`} className="font-text text-body font-semibold text-[#17233b]">{period.label}</h2>
                      <span className="font-text text-meta text-muted-foreground">{period.range}</span>
                      <span className="ml-auto font-text text-meta font-medium tabular-nums text-muted-foreground">{period.slots.length} {period.slots.length === 1 ? "créneau" : "créneaux"}</span>
                    </div>
                    <div role="region" aria-label={`Créneaux ${period.label.toLocaleLowerCase("fr")}`} tabIndex={0} className={`min-h-0 rounded-field focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary ${period.slots.length === 0 && onePeriodHasAppointments ? "lg:flex-none" : "scroll-thin lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:pr-[4px]"}`}>
                    {period.slots.length === 0 ? (
                      <p className={`rounded-card border border-dashed border-[#d9e1eb] bg-[#f8fafc] px-[14px] py-[16px] font-text text-label leading-[1.45] text-muted-foreground ${onePeriodHasAppointments ? "lg:border-0 lg:bg-transparent lg:px-1 lg:py-2 lg:text-meta" : ""}`}>{searchingPatient ? "Aucun rendez-vous correspondant pour cette période." : "Aucun rendez-vous ni créneau disponible pour cette période."}</p>
                    ) : (
                      <ol className="flex flex-col gap-[6px]">
                {dayListItems(
                  period.slots,
                  period.id,
                  (slot) => Boolean(bookingOf(slot.id)),
                  bookable,
                  doctorOf,
                ).map((item) =>
                  item.kind === "slot"
                    ? daySlotRow(item.slot)
                    : isSummarisedRun(item.run)
                      ? freeRunBand(item.run)
                      : item.run.slots.map((slot) => daySlotRow(slot)),
                )}
                      </ol>
                    )}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-[12px] flex min-h-0 flex-1 flex-col">
            <div className="no-scrollbar min-h-0 flex-1 overflow-auto shadow-[inset_0_-14px_14px_-14px_rgba(16,24,40,0.14)]">
              <div className="flex h-full min-w-[600px] gap-[6px]" style={{ minHeight: weekGridMinHeight }}>
                {/* hour ruler — the hours the clinic is shut are left pale */}
                <div className="flex w-[42px] shrink-0 flex-col pb-[2px]">
                  <div className="h-[22px]" />
                  <div className="relative flex-1">
                    {hours.map((hour) => {
                      const at = hour * 60;
                      /* pale when no open day of the week is working at that hour */
                      const dark =
                        !opens.some((open) => open <= at) ||
                        !closes.some((close) => close > at);
                      return (
                        <span
                          key={hour}
                          className={`absolute right-1 -translate-y-1/2 font-text text-meta leading-none tabular-nums ${
                            dark ? "text-[#c9cfd7]" : "text-muted-foreground"
                          }`}
                          style={{ top: `${offset(clockOf(at))}%` }}
                        >
                          {hour % 2 === 0 || edges.has(at) ? clockOf(at) : ""}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {days.map((day) => {
                  const today = day.date === actualToday;
                  const clinic = clinicDay(day.date);
                  const working = Boolean(clinic?.on);
                  const dayOpen = clinic ? minutesOf(clinic.open) : 0;
                  const dayClose = clinic ? minutesOf(clinic.close) : 0;
                  const daySlots = onDay(day.date);
                  return (
                    <div
                      key={day.date}
                      data-day={day.date}
                      data-closed={working ? undefined : "true"}
                      aria-label={`${dayLabel(day.date)} — ${
                        working
                          ? `ouvert de ${clinic?.open} à ${clinic?.close}`
                          : "fermé ce jour-là"
                      }`}
                      className={`flex min-w-0 flex-1 flex-col overflow-hidden rounded-card px-[6px] pb-[6px] ${
                        working
                          ? today
                            ? "bg-[#eef2f8] ring-1 ring-primary/15"
                            : "bg-[#f7f9fb]"
                          : "bg-[repeating-linear-gradient(135deg,#eff2f6_0px,#eff2f6_7px,#f7f9fb_7px,#f7f9fb_14px)] ring-inset ring-1 ring-[#dfe4ec]"
                      }`}
                    >
                      <div className="flex h-[22px] items-center justify-between border-b border-[#dce4ed]">
                        <span
                          className={`font-text text-meta font-semibold uppercase leading-none tracking-[0.06em] ${
                            working ? "text-muted-foreground" : "text-[#b3b9c2]"
                          }`}
                        >
                          {today && working ? "Aujourd’hui" : dayLabel(day.date).split(" ")[0]}
                        </span>
                        <span
                          className={`font-text text-label font-semibold leading-none tabular-nums ${
                            !working
                              ? "text-[#b3b9c2]"
                              : today
                                ? "text-navy"
                                : "text-[#5c626b]"
                          }`}
                        >
                          {day.day}
                        </span>
                      </div>

                      <div className="relative min-h-0 flex-1">
                        {/* this day's own hours: before it opens, and after it closes */}
                        {working && dayOpen > fromMin && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 top-0 rounded-t-[4px] bg-[#edf1f6] shadow-[inset_0_-1px_0_#d7dee8]"
                            style={{
                              height: `${offset(clockOf(dayOpen))}%`,
                            }}
                          />
                        )}
                        {working && dayClose < toMin && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-0 rounded-b-[4px] bg-[#edf1f6] shadow-[inset_0_1px_0_#d7dee8]"
                            style={{ top: `${offset(clockOf(dayClose))}%` }}
                          />
                        )}

                        {hours.map((hour) => (
                          <span
                            key={hour}
                            aria-hidden="true"
                            className="absolute inset-x-0 border-t border-[#e9edf3]"
                            style={{ top: `${offset(clockOf(hour * 60))}%` }}
                          />
                        ))}

                        {!working && daySlots.length === 0 && (
                          <span className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-text text-meta leading-none text-[#a9b0ba]">
                            Fermé
                          </span>
                        )}

                        {daySlots.map((slot) => {
                          const booking = bookingOf(slot.id);
                          const patient = patientOf(booking?.patientId);
                          /* a free slot on a shut day, or outside the hours, is not offered */
                          if (!patient && !bookable(slot)) return null;
                          const simultaneous = daySlots.filter((other) => other.time === slot.time && (bookingOf(other.id) || bookable(other)));
                          const column = simultaneous.findIndex((other) => other.id === slot.id);
                          const late = !bookable(slot);
                          const absence = !!booking && doctorUnavailable(state.doctorAbsences, booking.doctorId, slot.date, slot.time, booking.durationMinutes ?? state.slotMinutes);
                          const member = memberOf(doctorOf(slot));
                          const who = patient?.name ?? "Créneau libre";
                          return (
                              <button
                                key={slot.id}
                                type="button"
                                aria-haspopup={patient || mayBook ? "dialog" : undefined}
                                aria-disabled={!patient && !mayBook}
                                data-late={late ? "true" : undefined}
                                onClick={() => openSlot(slot.id)}
                                style={{ top: `${offset(slot.time)}%`, left: `${(column / simultaneous.length) * 100}%`, width: `${100 / simultaneous.length}%` }}
                                className={`absolute flex h-[28px] flex-col justify-center gap-[2px] overflow-hidden rounded-[5px] px-[5px] text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
                                  !patient
                                    ? "cursor-pointer border border-dashed border-[#ccd4de] bg-white/40 hover:bg-white"
                                    : late
                                      ? "cursor-pointer bg-[#fbf4e6] ring-inset ring-1 ring-[#ecd9b6] hover:bg-[#fdf8ee]"
                                      : "cursor-pointer bg-white shadow-[0_1px_2px_rgba(16,24,40,0.09)] hover:bg-[#fdfefe]"
                                }`}
                              >
                                <span className="flex items-center gap-[3px]">
                                  <span
                                    className={`font-text text-meta font-semibold leading-none tabular-nums ${
                                      patient
                                        ? late
                                          ? "text-[#8a6a2f]"
                                          : "text-navy"
                                        : "text-muted-foreground"
                                    }`}
                                  >
                                    {slot.time}
                                  </span>
                                  {patient && (absence || patient.archived) && <span aria-hidden="true" className="shrink-0 rounded bg-[#f6e6c6] px-[3px] py-[1px] text-[9px] font-semibold leading-none text-[#71511c]">À vérifier</span>}
                                  <span aria-hidden="true" className="ml-auto font-text text-[7px] font-semibold leading-none tracking-[0.02em] text-muted-foreground">
                                    {member
                                      ? member.name
                                          .split(" ")
                                          .map((part) => part[0])
                                          .join("")
                                      : "?"}
                                  </span>
                                </span>
                                <span
                                  className={`block truncate font-text text-meta leading-none tracking-[-0.01em] ${
                                    patient
                                      ? late
                                        ? "font-semibold text-[#8a6a2f]"
                                        : "font-semibold text-[#050515]"
                                      : "font-semibold text-[#4f7a14]"
                                  }`}
                                >
                                  {who}
                                </span>
                                <span className="sr-only"> · {dayLabel(slot.date)} · {doctorName(doctorOf(slot))}{patient ? ` ${patient.archived ? " · Dossier archivé" : ""}` : ""}{late && patient ? (absence ? " · médecin indisponible, rendez-vous à vérifier" : " · hors horaires") : ""} · {patient ? "Consulter le rendez-vous" : "Réserver ce créneau"}</span>
                              </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            {!searchingPatient && stranded.length > 0 && (
              <p className="mt-[8px] flex items-start gap-[6px] font-text text-meta leading-[1.45] tracking-[-0.01em] text-[#8a6a2f]">
                <span
                  aria-hidden="true"
                  className="mt-[3px] size-[6px] shrink-0 rounded-full bg-[#ecd9b6] ring-inset ring-1 ring-[#d9be8c]"
                />
                {stranded.length} rendez-vous hors des horaires actuels ou associés à un médecin indisponible ; vérifiez-les avant de les déplacer.
              </p>
            )}
          </div>
        )}
          </div>
        </div>
      </section>

      {edited && (
        <ScheduleAppointment
          slot={edited}
          patient={editedPatient}
          presetPatient={!editedPatient ? appointmentPatient : undefined}
          doctor={doctorName(doctorOf(edited))}
          doctorId={doctorOf(edited)}
          doctors={doctors.filter(member => !member.archived && (!edited.id.startsWith("g~") || member.id === doctorOf(edited)))}
          roomOf={roomOf}
          freeSlots={slots.filter((slot) => editedBooking && slot.doctorId === doctorOf(edited) && recordSlotAvailable(slot, editedBooking.patientId, bookings, state.hours, editedBooking.durationMinutes ?? state.slotMinutes, editedBooking.doctorId, edited.id, undefined, state))}
          onDoctor={(doctorId) => reassign(edited.id, doctorId)}
          patients={state.patients}
          busy={bookings
            .filter((booking) => booking.slotId !== edited.id)
            .map((booking) => booking.patientId)}
          onBook={(patientId, doctorId) => book(edited.id, patientId, doctorId)}
          onMove={(slotId) => move(edited.id, slotId)}
          onCancel={() => cancel(edited.id)}
          onOpenRecord={(patientId) => {
            setEditor(null);
            dispatch({ type: "record", id: patientId });
          }}
          onClose={() => setEditor(null)}
          editable={mayBook && `${edited.date} ${edited.time}` >= (clockStamp || localAgendaStamp()) && !state.queueChecked.some(entry => entry.appointmentSlotId === edited.id && !state.queueCancelled.includes(entry.id))}
          durationMinutes={editedBooking?.durationMinutes ?? doctorSchedule(state, doctorOf(edited)).slotMinutes}
          isAvailable={(patientId, doctorId) => recordSlotAvailable(edited, patientId, bookings, state.hours, doctorSchedule(state, doctorId).slotMinutes, doctorId, undefined, undefined, state)}
        />
      )}
    </div>
  );
}
