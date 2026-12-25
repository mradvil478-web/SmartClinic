"use client";
import { patientFollowUpLabel } from "@/lib/patient-followups";
import { EmptyState } from "./EmptyState";
import { addDays, agendaSlotsForDates, resolveAgendaSlot } from "@/lib/agenda-slots";
import { localAgendaStamp, recordSlotAvailable } from "@/lib/record-appointment";
import { PathologyChip } from "./PathologyChip";
import { ArrowLeft, Camera, CircleAlert, Pencil, Plus } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";


/* "Patient record": the dossier behind a name, full width in place of the section that opened it —
   the patient panel, a result, the waiting board, an invoice. It gathers what the clinic already
   knows about one person: identity, contact, the doctor who follows them, allergies and notes,
   beside the daily timeline of their visits and filed results, and what they owe. Read-only apart
   from the note, the message and the consultation it can open. */
import { useEffect, useRef, useState } from "react";

import { ALLERGEN_KIND, useDashboard } from "@/lib/dashboard-context";
import { VITAL_FIELDS } from "@/lib/vitals";
import { timelineVitalDay, timelineVitalReference } from "@/lib/timeline-vital-reference";
import { money } from "@/lib/format";
import { memberDisplayName } from "@/lib/member-display";
import { diagnosisDisplayLabel } from "@/lib/diagnosis-display";
import { EditPatientDetailsDialog } from "./EditPatientDetailsDialog";
import { patientAgeLabel, recordedLocalDay, unavailableAdultReferenceReason } from "@/lib/patient-age";
import {
  allergiesOf,
  dashboard,
  navLabel,
  fileOf,
  invoiceStatusOf,
  isExpressLabOrder,
  latestOf,
  PAST_CONSULTS,
  PAST_PRESCRIPTIONS,
  owedOf,
  runningOf,
  statusOf,
  weekdayIndex,
} from "@/lib/mock-data";
import type {
  ChronicTreatment,
  Result,
  PastConsult,
  ScheduleSlot,
} from "@/lib/mock-data";
import { LabOrderDetailsDialog } from "./LabOrderDetailsDialog";
import { LabResultReviewDialog } from "./LabResultReviewDialog";
import { PatientDocumentDialog } from "./PatientDocumentDialog";
import { ConsultationDialog } from "./ConsultationDialog";
import { Modal } from "./Modal";
import { InvoiceDialog } from "./InvoiceDialog";
import { PaymentDialog } from "./PaymentDialog";
import { PrescriptionDetailsDialog } from "./PrescriptionDetailsDialog";
import { useDiscardChanges } from "./DiscardChangesDialog";
import { RecordAppointmentDialog } from "./RecordAppointmentDialog";
import { ScheduleAppointment } from "./ScheduleAppointment";
import { PatientPhotoDialog } from "./PatientPhotoDialog";
import { PatientAvatar } from "./PatientAvatar";
import { PrescriptionHistoryLines } from "./PrescriptionHistoryLines";
import { SearchField } from "./SearchField";

import { DOCUMENT_KIND, DOCUMENT_STATUS, INVOICE_STATUS, STATUS_TONE_CLASS } from "@/lib/ui-status";
import { StatusBadge } from "./StatusBadge";

/** The record's two subjects: what has happened to this patient, and what it costs. */
const PANES = [
  { id: "history" as const, label: "Historique" },
  { id: "billing" as const, label: "Facturation" },
];

const KIND = DOCUMENT_KIND;
const STATUS = DOCUMENT_STATUS;

const HISTORY_FILTERS = [
  { id: "all", label: "Tous" },
  { id: "appointment", label: "Rendez-vous" },
  { id: "consultation", label: "Consultation" },
  { id: "prescription", label: "Ordonnance" },
  { id: "treatment", label: "Traitement chronique" },
  { id: "lab", label: "Biologie" },
  { id: "imaging", label: "Imagerie" },
  { id: "report", label: "Comptes rendus" },
] as const;
type HistoryFilter = (typeof HISTORY_FILTERS)[number]["id"];

/** Les exemples historiques utilisent des dates françaises explicites, sans heure connue. */
function pastDateISO(date: string) {
  const [day, month, year] = date.split(" ");
  const months: Record<string, string> = { "janv.": "01", "févr.": "02", mars: "03", "avr.": "04", mai: "05", juin: "06", "juil.": "07", "août": "08", "sept.": "09", "oct.": "10", "nov.": "11", "déc.": "12" };
  return months[month] && day && year ? `${year}-${months[month]}-${day}` : "0000-00-00";
}

/** Formate une date de naissance en français. */
function bornLabel(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Formate une date de consultation en français. */
function dayLabel(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
}

const DASH = "—";

/**
 * The dossier, as a screen of its own. The back link names the section it replaced, so the same
 * component works from the panel, from a result, from the waiting board and from an invoice.
 */
export function PatientRecord() {
  const {
    state,
    dispatch,
    recordPatient,
    can,
    preconsultOf,
    preconsultRead,
    preconsultTaker,
  } = useDashboard();
  /* the constants the nurse took this morning, if she has been to see this patient */
  const preconsult = preconsultOf(recordPatient?.id ?? "");
  /* a visit is opened by someone who edits the record; the desk reads it */
  const mayConsult = can("records.edit");
  /* the account of the patient is the ledger's, and the ledger is a permission */
  const mayBill = can("billing.view");
  /* a prescription is an act of its own: it is issued by whoever holds the pen for one */
  const mayPrescribe = can("prescriptions.issue");
  const [prescriptionDetails, setPrescriptionDetails] = useState<{ type: "result" | "consult"; id: string } | null>(null);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [paymentInvoiceId, setPaymentInvoiceId] = useState<string | null>(null);
  const invoiceTrigger = useRef<HTMLButtonElement | null>(null);
  const [labOrderId, setLabOrderId] = useState<string | null>(null);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [reviewResultId, setReviewResultId] = useState<string | null>(null);
  const [labEntryId, setLabEntryId] = useState<string | null>(null);
  const [consultOpen, setConsultOpen] = useState(false);
  const [appointmentOpen, setAppointmentOpen] = useState(false);
  const [appointmentEditorSlotId, setAppointmentEditorSlotId] = useState<string | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [archiveDialog, setArchiveDialog] = useState(false);
  const [archiveFromDetails, setArchiveFromDetails] = useState(false);
  const [memoOpen, setMemoOpen] = useState(false);
  const signedInDoctor = state.members.find(
    (member) => member.id === state.signedInId && member.role === "doctor",
  );
  const savedMemo =
    signedInDoctor && recordPatient
      ? (state.doctorMemos.find(
          (memo) =>
            memo.patientId === recordPatient.id &&
            memo.doctorId === signedInDoctor.id,
        )?.text ?? "")
      : "";
  const [memoDraft, setMemoDraft] = useState("");
  useEffect(() => {
    setMemoDraft(savedMemo);
  }, [savedMemo, recordPatient?.id, state.signedInId]);
  const { requestClose: closeMemo, dialog: discardMemoDialog } = useDiscardChanges(memoOpen && memoDraft !== savedMemo, () => { setMemoDraft(savedMemo); setMemoOpen(false); });
  const [expressMenuOpen, setExpressMenuOpen] = useState(false);
  const expressMenuRef = useRef<HTMLDivElement>(null);
  const expressTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!expressMenuOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!expressMenuRef.current?.contains(event.target as Node))
        setExpressMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    return () => document.removeEventListener("pointerdown", closeOnOutside);
  }, [expressMenuOpen]);
  /* which of the record's two subjects is showing — the history, or the account */
  const [pane, setPane] = useState<"history" | "billing">("history");
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");
  const [historyQuery, setHistoryQuery] = useState("");
  const [pastConsult, setPastConsult] = useState<PastConsult | null>(null);
  useEffect(() => {
    setHistoryFilter("all");
    setHistoryQuery("");
    setPastConsult(null);
    setInvoiceId(null);
    setPaymentInvoiceId(null);
    setPrescriptionDetails(null);
    setDocumentId(null);
    setReviewResultId(null);
    setLabEntryId(null);
  }, [recordPatient?.id]);
  /* allergies and pathologies are added in a sheet of their own: the record's column is too
     narrow for the four answers an allergy carries, and a pathology opens a timeline */
  const patient = recordPatient;

  /** Escape leaves the dossier, unless a sheet on top of it is what the doctor wants closed. */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (
        event.target instanceof HTMLElement &&
        event.target.getAttribute("aria-label") === "Rechercher dans l’historique du patient"
      )
        return;
      if (document.querySelector('[role="dialog"]')) return;
      if (expressMenuOpen) {
        setExpressMenuOpen(false);
        expressTriggerRef.current?.focus();
        return;
      }
      dispatch({ type: "record", id: null });
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [dispatch, expressMenuOpen]);

  /* another record opens with both sheets closed */
  useEffect(() => {
    setLabOrderId(null);
    setAppointmentEditorSlotId(null);
    setExpressMenuOpen(false);
    setMemoOpen(false);
    setDetailsOpen(false);
  }, [patient?.id]);

  if (!patient) return null;

  const file = fileOf(patient);

  /* the allergies on the record as it stands, and what the field offers for what is typed */
  const allergies = allergiesOf(file.allergies);
  const pathologies = file.pathologies ?? [];
  const activePathologies = pathologies.filter(
    (pathology) => statusOf(pathology) === "active",
  );
  const curedPathologies = pathologies.filter(
    (pathology) => statusOf(pathology) === "cured",
  );
  const doctor = state.members.find((m) => m.id === file.doctorId);
  const back = () => dispatch({ type: "record", id: null });
  const section = navLabel(dashboard.nav[state.navIndex]?.label) || "Mes patients";

  const results = state.results.filter(
    (r) =>
      r.patientId === patient.id &&
      can("results.view") &&
      (r.access !== "confidential" || can("results.sign")),
  );
  const treatments = state.treatments.filter(
    (item) => item.patientId === patient.id,
  );
  const consults = state.consults.filter(
    (item) => item.patientId === patient.id,
  );
  const nameOfDoctor = (id: string) => {
    const member = state.members.find((m) => m.id === id);
    return member ? memberDisplayName(member, state.signedInId) : "Médecin non attribué";
  };
  const pastDoctor = (consult: PastConsult) => state.members.some(member => member.id === consult.doctorId) ? nameOfDoctor(consult.doctorId) : consult.authorSnapshot || "Médecin non attribué";
  // Only patient-ID-linked bookings are shown. The name-only waiting snapshot is not a reliable match.
  const appointments = (can("schedule.view") ? state.scheduleBookings : [])
    .filter((item) => item.patientId === patient.id)
    .flatMap((booking) => {
      const slot = resolveAgendaSlot(booking.slotId);
      return slot ? [{ booking, slot }] : [];
    });
  const cancelledAppointments = can("schedule.view") ? state.cancelledAppointments.filter(item => item.booking.patientId === patient.id).flatMap(item => { const slot = resolveAgendaSlot(item.booking.slotId); return slot ? [{ ...item, slot }] : []; }) : [];
  const appointmentEditorSlot = appointmentEditorSlotId
    ? resolveAgendaSlot(appointmentEditorSlotId)
    : undefined;
  const appointmentEditorBooking = appointmentEditorSlotId
    ? state.scheduleBookings.find((booking) => booking.slotId === appointmentEditorSlotId)
    : undefined;
  const appointmentDoctors = state.members.filter((member) => member.role === "doctor" && !member.archived);
  const appointmentRoomOf = (doctorId: string) => state.rooms[doctorId]?.trim() || "Accueil";
  const appointmentMonday = appointmentEditorSlot ? addDays(appointmentEditorSlot.date, -weekdayIndex(appointmentEditorSlot.date)) : "";
  const appointmentSlots = appointmentEditorSlot ? agendaSlotsForDates(Array.from({ length: 7 }, (_, i) => addDays(appointmentMonday, i)), state, state.scheduleBookings) : [];
  const appointmentFreeSlots = appointmentEditorSlot && appointmentEditorBooking
    ? appointmentSlots.filter(slot => slot.doctorId === appointmentEditorBooking.doctorId && recordSlotAvailable(slot, patient.id, state.scheduleBookings, state.hours, appointmentEditorBooking.durationMinutes ?? state.slotMinutes, appointmentEditorBooking.doctorId, appointmentEditorSlot.id, undefined, state))
    : [];
  const movePatientAppointment = (slotId: string) => {
    if (!appointmentEditorSlotId || !appointmentEditorBooking) return;
    const target = appointmentSlots.find((slot) => slot.id === slotId);
    if (!target || !recordSlotAvailable(target, patient.id, state.scheduleBookings, state.hours, appointmentEditorBooking.durationMinutes ?? state.slotMinutes, appointmentEditorBooking.doctorId, appointmentEditorSlotId, undefined, state)) return;
    dispatch({
      type: "scheduleBookings",
      tracking: { fromSlotId: appointmentEditorSlotId, toSlotId: slotId },
      bookings: state.scheduleBookings.map((booking) =>
        booking.slotId === appointmentEditorSlotId ? { ...booking, slotId } : booking,
      ),
    });
    setAppointmentEditorSlotId(null);
  };
  const cancelPatientAppointment = () => {
    if (!appointmentEditorSlotId || !appointmentEditorBooking) return;
    dispatch({
      type: "scheduleBookings",
      bookings: state.scheduleBookings.filter((booking) => booking.slotId !== appointmentEditorSlotId),
    });
    setAppointmentEditorSlotId(null);
  };
  const reassignPatientAppointment = (doctorId: string) => {
    if (!appointmentEditorSlotId || !appointmentEditorBooking || !appointmentEditorSlot) return;
    if (!recordSlotAvailable(appointmentEditorSlot, patient.id, state.scheduleBookings, state.hours, appointmentEditorBooking.durationMinutes ?? state.slotMinutes, doctorId, appointmentEditorSlotId, undefined, state)) { dispatch({ type: "toast", text: "Médecin indisponible : ce rendez-vous est en conflit ou hors horaires." }); return; }
    dispatch({
      type: "scheduleBookings",
      tracking: { fromSlotId: appointmentEditorSlotId, toSlotId: appointmentEditorSlotId },
      bookings: state.scheduleBookings.map((booking) =>
        booking.slotId === appointmentEditorSlotId ? { ...booking, doctorId } : booking,
      ),
    });
  };
  const history = [
    ...consults.map((consult) => ({
      type: "consult" as const,
      category: "consultation" as const,
      key: `consult-${consult.id}`,
      at: `${consult.date} ${consult.time}`,
      consult,
    })),
    ...consults.flatMap((consult) => [
      ...(consult.meds.length
        ? [
            {
              type: "consultArtifact" as const,
              category: "prescription" as const,
              key: `consult-prescription-${consult.id}`,
              at: `${consult.date} ${consult.time}`,
              consult,
              title: "Ordonnance en consultation",
              detail: `${consult.meds.length} ${consult.meds.length === 1 ? "médicament" : "médicaments"}`,
            },
          ]
        : []),
      ...(consult.tests.length
        ? [
            {
              type: "consultArtifact" as const,
              category: "lab" as const,
              key: `consult-lab-${consult.id}`,
              at: `${consult.date} ${consult.time}`,
              consult,
              title: "Analyses prescrites en consultation",
              detail: `${consult.tests.length} ${consult.tests.length === 1 ? "test" : "tests"}`,
            },
          ]
        : []),
      ...(consult.imaging.length
        ? [
            {
              type: "consultArtifact" as const,
              category: "imaging" as const,
              key: `consult-imaging-${consult.id}`,
              at: `${consult.date} ${consult.time}`,
              consult,
              title: "Imagerie en consultation",
              detail: `${consult.imaging.length} ${consult.imaging.length === 1 ? "examen" : "examens"}`,
            },
          ]
        : []),
    ]),
    ...(PAST_CONSULTS[patient.id] ?? []).map((consult, index) => ({
      type: "past" as const,
      category: "consultation" as const,
      key: `past-${patient.id}-${index}`,
      at: `${pastDateISO(consult.date)} ${consult.time}`,
      consult,
    })),
    ...(PAST_PRESCRIPTIONS[patient.id] ?? []).flatMap(prescription => { const consult = (PAST_CONSULTS[patient.id] ?? []).find(item => item.id === prescription.consultId); return consult ? [{ type: "pastPrescription" as const, category: "prescription" as const, key: `past-prescription-${consult.id}`, at: `${pastDateISO(consult.date)} ${consult.time}`, consult, prescription }] : []; }),
    // Seuls les résultats cliniques de la session sont présentés ; aucune origine n’est déduite.
    ...results.map((result) => ({
      type: "result" as const,
      category: result.kind,
      key: `result-${result.id}`,
      at: `${result.date} ${result.time}`,
      result,
    })),
    ...treatments.map((treatment) => ({
      type: "treatment" as const,
      category: "treatment" as const,
      key: `treatment-${treatment.id}`,
      at: `${latestOf(treatment).date} ${latestOf(treatment).time}`,
      treatment,
    })),
    ...cancelledAppointments.map(({ booking, slot, id, cancelledAt, cancelledBy }) => ({ cancelledAt, cancelledBy, type: "appointment" as const, category: "appointment" as const, key: `cancelled-${id}`, at: `${slot.date} ${slot.time}`, booking, slot, cancelled: true })),
    ...appointments.map(({ booking, slot }) => ({
      type: "appointment" as const,
      category: "appointment" as const,
      key: `appointment-${slot.id}`,
      cancelled: false, cancelledAt: undefined, cancelledBy: undefined,
      at: `${slot.date} ${slot.time}`,
      booking,
      slot,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at) || a.key.localeCompare(b.key));
  const normalizeHistory = (text: string) =>
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase();
  const terms = normalizeHistory(historyQuery)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const searchedHistory = history.filter((entry) => {
    if (!terms.length) return true;
    let text = `${entry.at} ${entry.category} ${HISTORY_FILTERS.find((item) => item.id === entry.category)?.label ?? ""}`;
    if (entry.type === "consult" || entry.type === "consultArtifact") {
      const c = entry.consult;
      text += ` ${bornLabel(c.date)} ${c.time} ${nameOfDoctor(c.doctorId)} ${c.reason} ${c.finishedAt ? "terminée" : c.suspendedAtMs !== undefined ? "en attente" : "en consultation"}`;
      if (entry.type === "consult")
        text += ` ${c.exam} ${c.diagnoses.map(diagnosisDisplayLabel).join(" ")}`;
      else if (entry.category === "prescription")
        text += ` ${entry.title} ${c.meds.map((med) => med.name).join(" ")}`;
      else if (entry.category === "lab")
        text += ` ${entry.title} ${c.tests.join(" ")}`;
      else text += ` ${entry.title} ${c.imaging.join(" ")}`;
    } else if (entry.type === "past") {
      const c = entry.consult;
      text += ` ${c.date} ${c.time} ${pastDoctor(c)} ${c.reason} ${c.exam} ${c.diagnoses.map(diagnosisDisplayLabel).join(" ")}`;
    } else if (entry.type === "pastPrescription") {
      text += ` ordonnance fictive consultation ${entry.consult.date} ${entry.consult.time} ${pastDoctor(entry.consult)} ${entry.prescription.lines.map(line => line.name).join(" ")}`;
    } else if (entry.type === "result") {
      const r = entry.result;
      text += ` ${bornLabel(r.date)} ${r.time} ${r.title} ${r.author} ${r.status} ${r.excerpt ?? ""} ${r.impression ?? ""} ${r.medications?.map((med) => med.drug).join(" ") ?? ""} ${r.labOrder?.tests.map((test) => test.name).join(" ") ?? ""} ${r.values?.map((value) => value.label).join(" ") ?? ""}`;
    } else if (entry.type === "treatment") {
      const t = entry.treatment;
      const last = latestOf(t);
      text += ` traitement chronique chronic treatment ${bornLabel(last.date)} ${nameOfDoctor(last.doctorId)} ${t.events.map((event) => event.name).join(" ")}`;
    } else {
      text += ` appointment booked ${bornLabel(entry.slot.date)} ${entry.slot.time} ${nameOfDoctor(entry.booking.doctorId)}`;
    }
    const normalized = normalizeHistory(text);
    return terms.every((term) => normalized.includes(term));
  });
  const historyCounts = Object.fromEntries(
    HISTORY_FILTERS.map((filter) => [
      filter.id,
      filter.id === "all"
        ? searchedHistory.length
        : searchedHistory.filter((entry) => entry.category === filter.id)
            .length,
    ]),
  ) as Record<HistoryFilter, number>;
  // Keep a useful reset when a search leaves the selected category empty.
  const activeHistoryFilter = historyFilter !== "all" && historyCounts[historyFilter] === 0 ? "all" : historyFilter;
  const visibleHistory = searchedHistory.filter(
    (entry) => activeHistoryFilter === "all" || entry.category === activeHistoryFilter,
  );
  // Group only explicitly linked items; sharing a date or patient is not evidence of a link.
  type HistoryEntry = (typeof history)[number];
  const consultationKey = (entry: HistoryEntry): string | undefined => {
    if (entry.type === "consult" || entry.type === "consultArtifact") return `session:${entry.consult.id}`;
    if (entry.type === "past" || entry.type === "pastPrescription") return entry.consult.id ? `past:${entry.consult.id}` : undefined;
    return undefined;
  };
  const isConsultation = (entry: HistoryEntry) => entry.type === "consult" || entry.type === "past";
  const parents = new Map(history.filter(isConsultation).map(entry => [consultationKey(entry), entry]));
  const groups = new Map<string, { key: string; at: string; parent?: HistoryEntry; entries: HistoryEntry[] }>();
  for (const entry of visibleHistory) {
    const linkedKey = consultationKey(entry);
    const parent = linkedKey ? parents.get(linkedKey) : undefined;
    const key = parent ? linkedKey! : `standalone:${entry.key}`;
    const group = groups.get(key) ?? { key, at: parent?.at ?? entry.at, parent, entries: [] };
    group.entries.push(entry);
    groups.set(key, group);
  }
  const timeline = [...groups.values()].sort((a, b) => b.at.localeCompare(a.at) || a.key.localeCompare(b.key));
  const nowStamp = localAgendaStamp();

  /* the money this patient has on the books, straight from the ledger */
  const invoices = state.invoices
    .filter((invoice) => invoice.patientId === patient.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  /* The invoice total is the full amount owed by the patient. */
  const billed = invoices.reduce((sum, invoice) => sum + invoice.total, 0);
  const collected = invoices.reduce((sum, invoice) => sum + (invoice.total - owedOf(invoice)), 0);
  const owed = invoices.reduce((sum, i) => sum + owedOf(i), 0);
  const overdue = invoices.filter(
    (i) => invoiceStatusOf(i) === "overdue",
  ).length;
  const financesIndex = dashboard.nav.findIndex(
    (item) => item.label === "Finances",
  );

  const details: [string, string][] = [
    ["Date de naissance", file.born ? bornLabel(file.born) : DASH],
    ["Sexe", file.sex ?? DASH],
    ["Groupe sanguin", file.blood || DASH],
    ["Téléphone", file.phone || DASH],
    ["E-mail", file.email || DASH],
    ["Médecin référent", doctor ? memberDisplayName(doctor, state.signedInId) : DASH],
    ["Suivi depuis", file.since ?? DASH],
  ];

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section role="region" aria-label="Contenu du dossier patient" tabIndex={0} className="scroll-thin flex min-h-0 flex-1 flex-col overflow-y-auto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#232c44] rounded-[12px] bg-white px-[22px] py-[20px]">
        {/* Patient navigation, identity, status and actions share one row on wide screens. */}
        <div className="flex min-w-0 flex-wrap items-center gap-[8px] xl:flex-nowrap">
          <div className="order-1 flex shrink-0 items-center gap-[8px]">
          <button
            type="button"
            aria-label={`Retour à ${section}`}
            onClick={back}
            className="clinical-touch flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#f1f4f8] text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
          >
            <ArrowLeft className="size-[18px]" aria-hidden="true" />
          </button>
          </div>
          <div className="order-2 flex min-w-[min(100%,210px)] flex-1 flex-nowrap items-center gap-[12px]">
          <div className="relative h-[46px] w-[46px] shrink-0">
            <PatientAvatar patient={patient} size={46} />
            {mayConsult && <button type="button" aria-label={`${patient.photo ? "Gérer" : "Ajouter"} la photo de ${patient.name}`} onClick={() => setPhotoOpen(true)} className="absolute inset-0 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">
              <span aria-hidden="true" className="absolute bottom-0 right-0 flex size-[20px] items-center justify-center rounded-full border border-white bg-[#232c44] text-white"><Camera className="size-[12px]" strokeWidth={2} /></span>
            </button>}
          </div>
          <div className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-center gap-x-[8px] gap-y-[4px]">
              <h1 className="min-w-0 break-words font-display text-[20px] font-medium leading-[1.2] tracking-[-0.004em] text-[#050616]">{patient.name}</h1>
              {patient.practiceRelationship && <span className="whitespace-nowrap rounded-full bg-[#e6eff9] px-[9px] py-[4px] text-[12px] font-semibold text-[#232c44]">{patient.practiceRelationship === "new" ? "Nouveau" : "Déjà suivi"}</span>}
              {patient.archived && <span className="whitespace-nowrap rounded-full bg-[#fff0d5] px-[9px] py-[4px] text-[12px] font-semibold text-[#77480a]">Dossier archivé</span>}
            </div>
            <p className="mt-[6px] break-words font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#59626e]">
              <span className="font-semibold text-[#344054]">{patientFollowUpLabel(patient)}</span> · {patientAgeLabel(patient)} ·{" "}
              {file.sex ?? "Sexe non renseigné"} · {patient.mrn}
            </p>
          </div>
          </div>
          <div className="order-4 ml-auto flex flex-wrap items-center gap-[8px] xl:shrink-0">
            {can("schedule.view") && can("schedule.book") && !patient.archived && (
              <button
                type="button"
                onClick={() => setAppointmentOpen(true)}
                className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-[12px] py-[7px] font-text text-[13px] font-semibold leading-none text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
              >
                Nouveau rendez-vous
              </button>
            )}
            <div ref={expressMenuRef} className="relative shrink-0">
              <button
                ref={expressTriggerRef}
                type="button"
                aria-label="Actions du patient"
                aria-expanded={expressMenuOpen}
                aria-controls="express-orders-menu"
                onClick={() => setExpressMenuOpen((open) => !open)}
                className="clinical-touch flex min-h-[40px] shrink-0 items-center justify-center gap-[6px] rounded-full bg-white px-[12px] font-text text-[13px] font-semibold leading-none text-[#232c44] ring-1 ring-inset ring-[#dbe2ec] hover:bg-[#f1f4f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
              >
                <Plus className="size-[14px]" strokeWidth={1.75} aria-hidden="true" />
                Actions
              </button>
              {expressMenuOpen && (
                <div
                  id="express-orders-menu"
                  className="absolute right-0 top-full z-20 mt-2 w-[200px] max-w-[calc(100vw-32px)] rounded-[12px] bg-white p-[5px] shadow-lg ring-1 ring-[#dbe2ec]"
                >
                  <button
                    type="button"
                    aria-disabled={!treatments.length && !mayPrescribe}
                    onClick={() => {
                      setExpressMenuOpen(false);
                      if (treatments.length)
                        dispatch({ type: "treatment", id: treatments[0].id });
                      else if (mayPrescribe)
                        dispatch({ type: "treatment", id: "new" });
                      else {
                        dispatch({
                          type: "toast",
                          text: "L’autorisation de prescrire est nécessaire pour démarrer un traitement.",
                        });
                        expressTriggerRef.current?.focus();
                      }
                    }}
                    className={`block w-full rounded-[8px] px-[10px] py-[9px] text-left font-text text-[12px] font-semibold leading-[1.3] focus-visible:outline-2 focus-visible:outline-[#232c44] ${treatments.length || mayPrescribe ? "text-[#232c44] hover:bg-[#f1f4f8]" : "text-[#5c6571]"}`}
                  >
                    <span className="block whitespace-nowrap">
                      Traitement chronique
                    </span>
                    <span className="mt-[3px] block text-[12px] font-normal text-[#59626e]">
                      {treatments.length
                        ? "Ouvrir le traitement chronique"
                        : "Démarrer un traitement chronique"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExpressMenuOpen(false);
                      dispatch({ type: "history", patientId: patient.id });
                    }}
                    className="block w-full rounded-[8px] px-[10px] py-[9px] text-left font-text text-[12px] font-semibold leading-[1.3] text-[#232c44] hover:bg-[#f1f4f8] focus-visible:outline-2 focus-visible:outline-[#232c44]"
                  >
                    <span className="block">Allergies et antécédents</span>
                    <span className="mt-[3px] block text-[12px] font-normal text-[#59626e]">Allergies, pathologies et antécédents gynéco-obstétricaux</span>
                  </button>
                </div>
              )}
            </div>
            {state.consults.filter(item => item.patientId === patient.id && !item.finishedAt && item.suspendedAtMs !== undefined).map(item => <button key={item.id} type="button" onClick={() => dispatch({type:"consult",id:item.id})} className="clinical-touch min-h-[40px] rounded-full bg-[#fff1d6] px-[14px] text-[13px] font-semibold text-[#704a0a] ring-1 ring-inset ring-[#e7c88f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Reprendre la saisie</button>)}
            <button
              type="button"
              aria-disabled={!mayConsult || !!patient.archived}
              disabled={!!patient.archived}
              onClick={() =>
                mayConsult
                  ? setConsultOpen(true)
                  : dispatch({
                      type: "toast",
                      text: "L’ouverture d’une consultation est réservée au médecin. Vous pouvez consulter le dossier.",
                    })
              }
              className={`clinical-touch flex min-h-[40px] items-center gap-[5px] rounded-full px-[14px] py-[7px] font-text text-[13px] font-semibold leading-none transition-[filter,transform] focus-visible:outline-2 focus-visible:outline-offset-2 ${
                mayConsult && !patient.archived
                  ? "cursor-pointer bg-navy text-[#f5fdff] hover:brightness-125 active:scale-[0.99] focus-visible:outline-[#0b1020]"
                  : "cursor-default bg-[#eef1f5] text-[#5c6571] focus-visible:outline-[#232c44]"
              }`}
            >
              <Plus aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.8} />
              Nouvelle consultation
            </button>
          </div>
        </div>

        {patient.archived && <div role="status" className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[10px] border border-[#f0d5a4] bg-[#fff8eb] px-4 py-3 text-[#77480a]"><CircleAlert aria-hidden="true" className="size-[18px] shrink-0"/><div className="min-w-0 flex-1 basis-[210px]"><p className="text-[13px] font-semibold">Dossier archivé</p><p className="mt-0.5 text-[12px] leading-[1.5]">Dossier archivé dans cette session. Les données et rendez-vous existants sont conservés ; réactivez le dossier avant toute nouvelle consultation, réservation ou arrivée.</p></div>{mayConsult && <button type="button" onClick={() => { setArchiveFromDetails(false); setArchiveDialog(true); }} className="clinical-touch min-h-[40px] rounded-full bg-white px-4 text-[13px] font-semibold text-[#704509] ring-1 ring-inset ring-[#e4c995] hover:bg-[#fff2d8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#77480a]">Réactiver le dossier</button>}</div>}
        {/* the nurse's sheet, on the record itself: the doctor reads the constants before opening
            the visit, and can open the sheet the nurse wrote */}
        {preconsult && can("preconsult.view") && (
          <section aria-label="Résumé de préconsultation" className="mt-[12px] rounded-[9px] border border-[#f2d99a] bg-[#fffbeb] px-[14px] py-[12px]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.05em] text-[#3f4652]">Préconsultation</h2>
              <p className="text-[13px] text-[#4a5565]">{recordedLocalDay(preconsult.recordedAt) ? new Date(preconsult.recordedAt!).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "Date non renseignée"} · {preconsult.at || "Heure non renseignée"} · {preconsultTaker(preconsult) ? memberDisplayName(preconsultTaker(preconsult)!, state.signedInId) : "Auteur non identifié"}</p>
              <button type="button" onClick={() => dispatch({ type: "preconsult", patient: patient.id })} className="clinical-touch ml-auto min-h-[40px] rounded-full bg-white px-[14px] py-[8px] text-[13px] font-semibold text-[#232c44] ring-inset ring-1 ring-[#cbd3dd] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Voir la fiche</button>
            </div>
            <dl aria-label="Constantes de préconsultation" className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4 xl:grid-cols-8">
              {VITAL_FIELDS.filter(vital => (preconsult.vitals[vital.key] ?? "").trim()).map(vital => {
                const read = preconsultRead(preconsult).readings[vital.key];
                const out = read.level === "warning" || read.level === "danger";
                return <div key={vital.key} className="min-w-0"><dt className="break-words text-[12px] leading-[1.3] text-[#4a5565]">{vital.label}</dt><dd className={`mt-1 break-words text-[13px] font-semibold leading-[1.3] ${out ? "text-[#9b1c1c]" : "text-[#232c44]"}`}>{preconsult.vitals[vital.key]} {vital.unit}{out && <> · {read.word} <CircleAlert role="img" aria-label="Hors plage de démonstration" className="inline-block size-[14px] align-[-2px]" strokeWidth={2} /></>}</dd></div>;
              })}
            </dl>
            {!preconsultRead(preconsult).referenceAvailable && <p className="mt-3 text-[13px] text-[#4a5565]">Comparaison aux références indisponible : {unavailableAdultReferenceReason(patient, preconsult.recordedAt)}.</p>}
            {preconsultRead(preconsult).out.length > 0 && <p className="mt-3 text-[13px] font-semibold text-[#9b1c1c]"><CircleAlert aria-hidden="true" className="mr-1 inline-block size-[14px] align-[-2px]" />{preconsultRead(preconsult).out.length} valeur(s) hors des plages de démonstration non validées</p>}
            {preconsult.note?.trim() && <div className="mt-3 min-w-0 border-t border-[#f2d99a] pt-3 text-[13px] leading-[1.5] text-[#232c44]" aria-label="Note de préconsultation pour le médecin"><span className="font-semibold">Note pour le médecin :</span>{" "}<span className="whitespace-pre-wrap break-words">{preconsult.note}</span></div>}
          </section>
        )}

        <div className="mt-[14px] grid min-h-[280px] shrink-0 gap-[12px] sm:grid-cols-[minmax(210px,264px)_minmax(0,1fr)]">
          {/* details, allergies, notes */}
          <section className="self-start rounded-[10px] bg-[#f7f9fb] px-[14px] py-[13px]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]">Détails</h2>
              {mayConsult && <button type="button" onClick={() => {  setDetailsOpen(true); }} aria-label={`Modifier les détails de ${patient.name}`} aria-haspopup="dialog" className="clinical-touch grid size-[40px] shrink-0 place-items-center rounded-full bg-white text-[#232c44] ring-1 ring-inset ring-[#dbe2ec] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"><Pencil aria-hidden="true" className="size-[16px]" strokeWidth={1.8} /></button>}
            </div>
            <dl className="mt-[10px] flex flex-col gap-[8px]">
              {details.map(([label, value]) => (
                <div
                  key={label}
                  className="flex flex-wrap items-baseline justify-between gap-x-[8px] gap-y-1"
                >
                  <dt className="shrink-0 font-text text-[13px] leading-[1.3] tracking-[-0.01em] text-[#5c6571]">
                    {label}
                  </dt>
                  <dd className="min-w-0 break-all text-right font-text text-[13px] font-semibold leading-[1.4] tracking-[-0.02em] text-[#232c44]">{label === "Téléphone" && file.phone ? <a className="rounded-sm underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-[#232c44]" href={`tel:${file.phone.replace(/[^+\d]/g, "")}`}>{value}</a> : label === "E-mail" && file.email ? <a className="rounded-sm underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-[#232c44]" href={`mailto:${file.email}`}>{value}</a> : value}</dd>
                </div>
              ))}
            </dl>
            {patient.contactPreference && (
              <div className="mt-[12px] rounded-[8px] bg-white px-[10px] py-[8px]">
                <h3 className="font-text text-[12px] font-semibold uppercase text-[#5c6571]">
                  Préférence de contact pour les soins
                </h3>
                {patient.contactPreference ? (
                  <p className="mt-[5px] break-words font-text text-[12px] leading-[1.45] text-[#232c44]">
                    {patient.contactPreference.status === "agreed"
                      ? `Accord donné · ${patient.contactPreference.channels.join(", ")}`
                      : "Refusé"}{" "}
                    · enregistré le{" "}
                    {new Date(
                      patient.contactPreference.recordedAt,
                    ).toLocaleString("fr-FR")}{" "}
                    par{" "}
                    {(() => { const member = state.members.find(item => item.id === patient.contactPreference?.recordedById); return member ? memberDisplayName(member, state.signedInId) : "un membre de l’équipe"; })()}
                  </p>
                ) : (
                  <p className="mt-[5px] font-text text-[12px] text-[#59626e]">
                    Non renseigné
                  </p>
                )}
              </div>
            )}

            <div className="mt-[14px] flex items-center gap-[6px]">
              <h2 className="font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]">
                Allergies
              </h2>
            </div>

            {allergies.length > 0 ? (
              <ul className="mt-[7px] flex flex-wrap gap-[4px]">
                {allergies.map((allergy) => (
                  <li
                    key={allergy.id}
                    className={`flex items-center gap-[2px] rounded-full px-[8px] py-[4px] font-text text-[13px] font-semibold leading-[1.3] ${ALLERGEN_KIND[allergy.kind].className}`}
                  >
                    {allergy.name} <span className="font-normal">· {ALLERGEN_KIND[allergy.kind].label}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-[6px] font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                {patient.allergyAssessment?.status === 'none-known' ? 'Aucune allergie ni intolérance connue, déclaré' : patient.allergyAssessment?.status === 'unable' ? 'Impossible à déterminer' : 'Non renseigné'}
              </p>
            )}

            {/* Pathologies actives dans le résumé du dossier. */}
            <div className="mt-[14px] flex items-baseline gap-[6px]">
              <h2 className="font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]">
                Pathologies
              </h2>
            </div>
            {activePathologies.length > 0 ? (
              <ul className="mt-[6px] flex flex-wrap gap-[4px]">
                {activePathologies.map((pathology) => (
                  <PathologyChip key={pathology.id} className="text-[13px]">{pathology.name}</PathologyChip>
                ))}
              </ul>
            ) : (
              <p className="mt-[6px] font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                {curedPathologies.length > 0 ? "Aucune pathologie active" : "Aucun renseignement"}
              </p>
            )}

            {signedInDoctor && (
              <div className="mt-[14px] border-t border-[#e4e9f0] pt-[12px]">
                {mayConsult ? (
                <button
                  type="button"
                  onClick={() => {
                    setMemoDraft(savedMemo);
                    setMemoOpen(true);
                  }}
                  aria-haspopup="dialog"
                  data-memo-trigger
                  className="block w-full rounded-[8px] border border-[#dbe2ec] bg-white px-[9px] py-[8px] text-left font-text text-[13px] leading-[1.5] text-[#232c44] hover:bg-[#f1f4f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                >
                  <span className="block font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#59626e]">Ma note</span>
                  <span className="mt-[7px] block whitespace-pre-wrap break-words">{savedMemo || "Aucune note pour le moment. Cliquez pour en ajouter une."}</span>
                  {savedMemo && <span className="mt-[5px] block text-[12px] font-semibold text-[#59626e]">Modifier la note</span>}
                </button>
                ) : (
                  <div className="rounded-[8px] border border-[#dbe2ec] bg-white px-[9px] py-[8px] text-left font-text text-[13px] leading-[1.5] text-[#232c44]">
                    <p className="font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#59626e]">Ma note</p>
                    <p className="mt-[7px] whitespace-pre-wrap break-words">{savedMemo || "Aucune note pour le moment."}</p>
                    <p className="mt-[5px] text-[12px] text-[#59626e]">Lecture seule : modification non autorisée.</p>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Historique et facturation du dossier. */}
          <Tabs asChild value={pane} onValueChange={(value) => { if (value === "history" || value === "billing") setPane(value); }} className="min-w-0 gap-0">
          <section className="flex min-w-0 self-start flex-col rounded-[10px] bg-[#f7f9fb] px-[14px] py-[13px]">
            <div className="flex flex-wrap items-center gap-x-[8px] gap-y-[7px]">
              {mayBill ? (
                <TabsList unstyled aria-label={`Dossier de ${patient.name}`} className="flex w-fit shrink-0 gap-[2px] rounded-full bg-[#eef1f5] p-[3px]">
                  {PANES.map((item) => {
                    const on = item.id === pane;
                    return (
                      <TabsTrigger
                        unstyled
                        key={item.id}
                        value={item.id}
                        id={`record-tab-${item.id}`}
                        aria-controls={`record-panel-${item.id}`}
                        className={`clinical-touch flex min-h-[40px] cursor-pointer items-center rounded-full px-[12px] font-text text-[12px] font-semibold leading-none tracking-[-0.02em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${on ? "bg-navy text-[#e6eff9]" : "text-[#59626e] hover:bg-white/70 hover:text-[#2c3037]"}`}
                      >
                        {item.label}
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
              ) : (
                <h2 className="font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]">Historique</h2>
              )}
              {pane === "history" && can("results.sign") && !patient.archived && <button type="button" onClick={() => setLabEntryId(crypto.randomUUID())} aria-label="Vérifier les résultats biologiques" className="clinical-touch min-h-[40px] rounded-full bg-[#eef2f7] px-3 font-text text-[12px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] sm:ml-auto">Vérifier les résultats biologiques</button>}
            </div>

            {/* the history stays mounted while the other tab shows, so aria-controls resolves */}
            <div
              {...(mayBill
                ? {
                    role: "tabpanel",
                    id: "record-panel-history",
                    "aria-labelledby": "record-tab-history",
                  }
                : {})}
              className={`${pane === "history" ? "flex" : "hidden"} flex-1 flex-col`}
            >
              {!can("schedule.view") && <p className="mt-3 text-[12px] text-[#59626e]">Agenda non autorisé</p>}
              <div className="mt-[9px]">
                <SearchField
                  value={historyQuery}
                  onChange={setHistoryQuery}
                  label="Rechercher dans l’historique du patient"
                  placeholder="Rechercher dans l’historique, par médecin ou date…"
                  clearLabel="Effacer la recherche dans l’historique"
                  stopEscapePropagation
                  touchFriendly
                  width="w-full"
                />
              </div>
              <div
                role="group"
                aria-label="Filtrer l’historique"
                className="scroll-thin mt-[12px] flex max-w-full shrink-0 gap-[6px] overflow-x-auto pb-[7px]"
              >
                {HISTORY_FILTERS.filter(filter => filter.id === "all" || historyCounts[filter.id] > 0).map((filter) => (
                  <button
                    type="button"
                    key={filter.id}
                    aria-pressed={activeHistoryFilter === filter.id}
                    onClick={() => setHistoryFilter(filter.id)}
                    className={`clinical-touch min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-full px-[9px] py-[6px] font-text text-[12px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${activeHistoryFilter === filter.id ? "bg-navy text-white" : "bg-white text-[#5c626b] ring-1 ring-inset ring-[#e4e9f0] hover:bg-[#eef2f7]"}`}
                  >
                    {filter.label}{" "}
                    {historyCounts[filter.id] > 0 && <span className={`ml-1 inline-flex min-w-[21px] items-center justify-center rounded-full px-1.5 py-0.5 tabular-nums ${activeHistoryFilter === filter.id ? "bg-white/20 text-white" : "bg-[#eef1f5] text-[#344054]"}`}>
                      {historyCounts[filter.id]}
                    </span>}
                  </button>
                ))}
              </div>
              <span className="sr-only" aria-live="polite">{visibleHistory.length} résultat{visibleHistory.length === 1 ? "" : "s"}</span>
              <div role="group" aria-label="Éléments de l’historique" className="min-w-0">
              <ol aria-label="Chronologie du dossier" className="mt-[10px] flex flex-col">
                {timeline.map((group, groupIndex) => {
                  const entries = group.parent ? [group.parent, ...group.entries.filter(entry => entry.key !== group.parent!.key)] : group.entries;
                  return <li key={group.key} className="flex min-w-0 gap-[9px]"><span aria-hidden="true" className="relative flex w-[11px] shrink-0 justify-center">{groupIndex < timeline.length - 1 && <span className="absolute top-[9px] bottom-[-9px] w-px bg-[#dfe6f2]" />}<span className="relative mt-[4px] size-[7px] rounded-full bg-[#1e3d8f] ring-2 ring-[#f7f9fb]" /></span><ul aria-label={group.parent ? "Consultation et éléments associés" : "Élément indépendant"} className="min-w-0 flex-1 pb-[14px]">
                {entries.map((entry) => {
                  let date = "Date non renseignée", title = "", detail = "", author = "", type = "", status = "";
                  let onOpen: (() => void) | undefined;
                  let dialog = false;
                  let statusClass = "bg-[#eef1f5] text-[#344054]";
                  if (entry.type === "consult") {
                    const c = entry.consult;
                    date = bornLabel(c.date); type = "Consultation"; title = c.reason;
                    const counts = [c.meds.length ? `${c.meds.length} médicament(s)` : "", c.tests.length ? `${c.tests.length} test(s)` : "", c.imaging.length ? `${c.imaging.length} examen(s)` : "", c.diagnoses.length ? `${c.diagnoses.length} diagnostic(s)` : ""].filter(Boolean).join(" · ");
                    detail = `${c.finishedAt ? `Terminée à ${c.finishedAt}` : c.suspendedAtMs !== undefined ? "Consultation en attente" : "Consultation en cours"}${counts ? ` · ${counts}` : ""}`; author = nameOfDoctor(c.doctorId);
                    status = c.finishedAt ? "Terminée" : c.suspendedAtMs !== undefined ? "En attente" : "En consultation"; onOpen = () => dispatch({type:"consult",id:c.id});
                  } else if (entry.type === "consultArtifact") {
                    date = bornLabel(entry.consult.date); type = entry.category === "prescription" ? "Ordonnance" : entry.category === "lab" ? "Biologie" : "Imagerie";
                    title = entry.title; detail = entry.detail; author = nameOfDoctor(entry.consult.doctorId); status = "Saisie enregistrée · dossier non mis à jour";
                    onOpen = () => entry.category === "prescription" ? setPrescriptionDetails({type:"consult",id:entry.consult.id}) : dispatch({type:"consult",id:entry.consult.id}); dialog = entry.category === "prescription";
                  } else if (entry.type === "past" || entry.type === "pastPrescription") {
                    const c = entry.consult; date = c.date; type = entry.type === "past" ? "Consultation" : "Ordonnance";
                    title = entry.type === "past" ? c.reason : "Ordonnance fictive associée à cette consultation";
                    detail = "Exemple fictif"; author = pastDoctor(c); onOpen = () => setPastConsult(c);
                  } else if (entry.type === "appointment") {
                    date = bornLabel(entry.slot.date); type = "Rendez-vous"; title = "Rendez-vous";
                    author = nameOfDoctor(entry.booking.doctorId); detail = entry.cancelled && entry.cancelledAt ? `Annulé par ${entry.cancelledBy ?? "inconnu"} le ${new Date(entry.cancelledAt).toLocaleString("fr-FR",{dateStyle:"medium",timeStyle:"short"})}` : "";
                    const outcome = entry.booking.demoOutcome;
                    const completedExample = outcome && outcome.slotId === entry.slot.id && outcome.patientId === entry.booking.patientId && outcome.doctorId === entry.booking.doctorId && outcome.scheduledAt === `${entry.slot.date} ${entry.slot.time}` && outcome.completedAt < nowStamp;
                    status = entry.cancelled ? "Annulé · session" : completedExample ? "Honoré · exemple fictif" : `${entry.slot.date} ${entry.slot.time}` < nowStamp ? "Issue à confirmer" : "Réservé";
                    if (!entry.cancelled) {onOpen = () => setAppointmentEditorSlotId(entry.slot.id); dialog = true;}
                  } else if (entry.type === "treatment") {
                    const last = latestOf(entry.treatment); date = bornLabel(last.date); type = "Traitement chronique"; title = "Traitement chronique · dossier patient";
                    detail = `${runningOf(entry.treatment).length} médicament(s) en cours`; author = nameOfDoctor(last.doctorId);
                    status = "Suivi patient"; onOpen = () => dispatch({type:"treatment",id:entry.treatment.id});
                  } else {
                    const r = entry.result; if (r.status === "abnormal") statusClass = STATUS_TONE_CLASS.danger; date = bornLabel(r.date); type = r.kind === "lab" ? "Biologie" : KIND[r.kind].label;
                    title = r.title; detail = ""; author = r.author || "Auteur non renseigné";
                    if (isExpressLabOrder(r) && (r.access !== "confidential" || can("results.sign"))) {
                      status = r.values?.length ? "Prescrit · résultats enregistrés" : "Prescrit · résultats en attente"; onOpen = () => setLabOrderId(r.id); dialog = true;
                    } else if (r.kind === "prescription" && r.medications?.length) {
                      detail = "Consultation d’origine non renseignée";
                      status = STATUS[r.status].label; onOpen = () => setPrescriptionDetails({type:"result",id:r.id}); dialog = true;
                    } else { status = STATUS[r.status].label; onOpen = () => setDocumentId(r.id); dialog = true; }
                  }
                  const eventTime = entry.at.split(" ")[1] || "Heure non renseignée";
                  const body = <><span className="flex flex-wrap items-baseline gap-[6px]"><span className="font-text text-[12px] font-semibold leading-[1.35] tabular-nums tracking-[-0.01em] text-[#3f4652]">{date} {eventTime}</span>{entry.type !== "appointment" && <span className="rounded-full bg-[#e9eef7] px-[6px] py-[2px] text-[12px] font-semibold leading-[1.2] text-[#29435f]">{type}</span>}{status && <span className={`rounded-full px-[6px] py-[2px] text-[12px] font-semibold leading-[1.2] ${statusClass}`}>{status}</span>}</span><span className="mt-[4px] block break-words text-[13px] font-semibold leading-[1.4] text-[#050515]">{title}</span></>;
                  const cls = "block w-full min-w-0 rounded-[5px] text-left";
                  const consult = entry.type === "consult" || entry.type === "past" ? entry.consult : undefined;
                  const vitals = consult ? VITAL_FIELDS.filter(v => (consult.vitals[v.key] ?? "").trim()) : [];
                  const measurementDay = entry.type === "consult" ? timelineVitalDay(entry.consult) : undefined;
                  const vitalReferences = consult ? vitals.map(v => ({...v, flag: timelineVitalReference(patient, measurementDay, v.key, consult.vitals[v.key] ?? "")})) : [];
                  const detailContent = <div className="mt-[4px] space-y-2 text-[12px] leading-[1.45] text-[#46566a]">
                    {consult && <>
                      {consult.exam?.trim() && <p className="whitespace-pre-wrap break-words"><strong>Examen clinique :</strong> {consult.exam}</p>}
                      {consult.diagnoses.length > 0 && <p className="break-words"><strong>Diagnostics :</strong> {consult.diagnoses.map(diagnosisDisplayLabel).join(", ")}</p>}
                      {vitals.length > 0 && <p className="break-words"><strong>Constantes enregistrées :</strong> {vitalReferences.map((v, index) => <span key={v.key}>{index > 0 && " · "}<span className={v.flag ? "font-semibold text-[#9b1c1c]" : undefined}>{v.label} : {consult.vitals[v.key]} {v.unit}{v.flag && ` · ${v.flag}`}</span></span>)} {entry.type === "past" ? "· dates des mesures non affichées" : entry.type === "consult" && entry.consult.vitalsFromPreconsult ? "· issues de la préconsultation" : "· saisie en consultation"}{vitalReferences.some(v => v.flag) && <> · <a href="https://medlineplus.gov/ency/article/002341.htm" target="_blank" rel="noreferrer" className="underline">Repères adultes au repos (MedlinePlus)</a>, à interpréter selon le contexte</>}</p>}

                    </>}
                    {entry.type === "pastPrescription" && <PrescriptionHistoryLines lines={entry.prescription.lines} label="Médicaments de l’ordonnance fictive" />}
                    {entry.type === "consultArtifact" && entry.category === "prescription" && <PrescriptionHistoryLines lines={entry.consult.meds} label="Médicaments de l’ordonnance en consultation" />}
                    {entry.type === "consultArtifact" && entry.category === "lab" && <p className="break-words"><strong>Analyses prescrites :</strong> {entry.consult.tests.join(", ")}</p>}
                    {entry.type === "consultArtifact" && entry.category === "imaging" && <p className="break-words"><strong>Examens demandés :</strong> {entry.consult.imaging.join(", ")}</p>}
                    {entry.type === "result" && <>
                      {entry.result.medications?.length ? <PrescriptionHistoryLines label="Médicaments du document" lines={entry.result.medications.map(med => ({name: med.medicineName || [med.drug, med.strength].filter(Boolean).join(" "), medicineId: med.medicineId, posology: med.directions, quantity: med.duration}))} /> : null}
                      {entry.result.labOrder?.tests.length ? <p className="break-words"><strong>Analyses prescrites :</strong> {entry.result.labOrder.tests.map(test => test.name).join(", ")}</p> : null}
                      {entry.result.values?.length ? <ul className="space-y-1" aria-label="Valeurs du document">{entry.result.values.map((v,index)=><li key={index} className={v.flag ? "break-words font-semibold text-[#9b1c1c]" : "break-words"}>{v.label} : {v.value}{v.range ? ` · référence indiquée : ${v.range}` : ""}{v.flag ? ` · ${v.flag === "high" ? "élevé" : "bas"}` : ""}</li>)}</ul> : null}
                      {entry.result.impression && <p className="whitespace-pre-wrap break-words"><strong>Conclusion :</strong> {entry.result.impression}</p>}
                      {entry.result.kind !== "prescription" && entry.result.excerpt && <p className="whitespace-pre-wrap break-words"><strong>Compte rendu :</strong> {entry.result.excerpt}</p>}
                    </>}
                    {entry.type === "consult" && can("results.view") && !!entry.consult.labComparisons?.length && <div><p className="font-semibold">Résultats biologiques à comparer · saisie manuelle</p><ul className="mt-1 space-y-1">{entry.consult.labComparisons.map(row => <li key={row.id} className="break-words">{row.testName} : {row.value}{row.unit && row.unit !== "Sans unité" ? ` ${row.unit}` : ""} · réalisé le {bornLabel(row.performedOn)}</li>)}</ul></div>}
                  </div>;
                  const hasDetail = Boolean((consult && (consult.exam?.trim() || consult.diagnoses.length || vitals.length || (entry.type === "consult" && can("results.view") && !!entry.consult.labComparisons?.length))) || entry.type === "pastPrescription" || entry.type === "consultArtifact" || (entry.type === "result" && (entry.result.medications?.length || entry.result.labOrder?.tests.length || entry.result.values?.length || entry.result.impression || entry.result.excerpt)));
                  return <li key={entry.key} className={`min-w-0 ${group.parent && entry.key !== group.parent.key ? "mt-[10px] border-l-2 border-[#dfe6f2] pl-3" : ""}`}>{onOpen ? <button type="button" aria-haspopup={dialog ? "dialog" : undefined} onClick={onOpen} className={`${cls} cursor-pointer hover:text-[#315477] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]`}>{body}</button> : <div className={cls}>{body}</div>}{detail && <p className="mt-[3px] break-words text-[12px] leading-[1.4] text-[#5c6571]">{detail}</p>}{hasDetail && detailContent}{author && <p className="mt-[3px] break-words text-[12px] leading-[1.4] text-[#5c6571]">{author}</p>}</li>;
                })}
                  </ul></li>;
                })}
                {!visibleHistory.length && (
                  <li><EmptyState compact kind={historyQuery.trim() || activeHistoryFilter !== "all" ? "search" : "empty"} title={historyQuery.trim() || activeHistoryFilter !== "all" ? "Aucun élément trouvé" : "Historique vide"} description={historyQuery.trim() ? `Aucun résultat pour « ${historyQuery} ». Essayez une autre recherche ou un autre filtre.` : activeHistoryFilter === "all" ? "Aucun élément n’a encore été ajouté à l’historique de ce patient." : `Aucun élément de type « ${HISTORY_FILTERS.find((item) => item.id === activeHistoryFilter)?.label.toLowerCase()} » dans l’historique de ce patient.`} /></li>
                )}
              </ol>
              </div>
            </div>

            {/* what they owe: the same ledger Finances reads, priced at the patient's share */}
            {mayBill && (
              <div
                role="tabpanel"
                id="record-panel-billing"
                aria-labelledby="record-tab-billing"
                className={`${pane === "billing" ? "flex" : "hidden"} flex-1 flex-col`}
              >
                {/* the account at a glance, then the door to the ledger */}
                <div className="mt-[9px] flex flex-wrap items-center gap-x-[16px] gap-y-[8px] rounded-[7px] bg-white px-[12px] py-[9px] ring-inset ring-1 ring-[#dfe6f2]">
                  {(
                    [
                      ["Facturé", money(billed), "text-[#232c44]"],
                      ["Encaissé", money(collected), "text-[#315610]"],
                      [
                        "Reste à payer",
                        money(owed),
                        owed > 0 ? "text-[#9b1c1c]" : "text-[#315610]",
                      ],
                    ] as const
                  ).map(([label, value, tone]) => (
                    <span
                      key={label}
                      className="flex min-w-0 flex-col gap-[5px]"
                    >
                      <span className="font-text text-[12px] font-semibold uppercase leading-none tracking-[0.05em] text-[#5c6571]">
                        {label}
                      </span>
                      <span
                        className={`truncate font-text text-[13px] font-semibold leading-none tabular-nums tracking-[-0.02em] ${tone}`}
                      >
                        {value}
                      </span>
                    </span>
                  ))}
                  {invoices.length > 0 && (
                    <span className="ml-auto font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                      {invoices.length}{" "}
                      {invoices.length === 1 ? "facture" : "factures"}
                      {overdue > 0
                        ? ` · ${overdue} en retard`
                        : " · aucun retard"}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({ type: "nav", index: financesIndex })
                    }
                    className={`${invoices.length > 0 ? "" : "ml-auto "}clinical-touch min-h-[40px] cursor-pointer rounded-full bg-[#f1f4f8] px-[11px] py-[5px] font-text text-[12px] font-semibold leading-none text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]`}
                  >
                    Ouvrir dans Finances
                  </button>
                </div>

                <ul className="mt-[6px] flex flex-col gap-[5px]">
                  {invoices.length === 0 ? (
                    <li><EmptyState compact title="Aucune facture" description="Les consultations terminées apparaîtront ici lorsqu’elles auront donné lieu à une facturation." /></li>
                  ) : (
                    invoices.map((invoice) => {
                      const status = invoiceStatusOf(invoice);
                      const pill = INVOICE_STATUS[status];
                      return (
                        <li key={invoice.id}>
                          <button
                            type="button"
                            onClick={(event) => { invoiceTrigger.current = event.currentTarget; setInvoiceId(invoice.id); }}
                            className="clinical-touch flex min-h-[40px] w-full flex-wrap cursor-pointer items-center gap-[8px] rounded-[7px] bg-white px-[10px] py-[8px] text-left ring-inset ring-1 ring-[#dfe6f2] transition-colors hover:ring-[#c7d3e6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                          >
                            <span className="sr-only">Afficher les détails de la facture : </span>
                            <StatusBadge tone={pill.tone} className="shrink-0">{pill.label}</StatusBadge>
                            <span className="min-w-0 flex-1">
                              <span className="block break-words font-text text-[13px] font-semibold leading-[1.4] tracking-[-0.02em] text-[#050515]">
                                {invoice.act}
                              </span>
                              <span className="mt-[3px] block break-words font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
                                {dayLabel(invoice.date)} · {invoice.number} ·{" "}
                                {nameOfDoctor(invoice.doctorId)}
                              </span>
                            </span>
                            <span className="shrink-0 font-text text-[13px] font-semibold leading-none tabular-nums tracking-[-0.02em] text-[#232c44]">
                              {money(invoice.total)}
                            </span>
                          </button>
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>
            )}
          </section>
          </Tabs>
        </div>

        {prescriptionDetails && (() => {
          const result = prescriptionDetails.type === "result" ? results.find(item => item.id === prescriptionDetails.id && item.kind === "prescription") : undefined;
          const consult = prescriptionDetails.type === "consult" ? consults.find(item => item.id === prescriptionDetails.id && item.meds.length > 0) : undefined;
          if (!result && !consult) return null;
          return <PrescriptionDetailsDialog result={result} consult={consult} patientName={patient.name} doctorName={result?.author ?? (consult ? nameOfDoctor(consult.doctorId) : "")} onClose={() => setPrescriptionDetails(null)} onOpenConsult={consult ? () => { setPrescriptionDetails(null); dispatch({ type: "consult", id: consult.id }); } : undefined} />;
        })()}
        {mayBill && invoiceId && (() => {
          const invoice = invoices.find((item) => item.id === invoiceId);
          return invoice ? <InvoiceDialog invoice={invoice} doctor={nameOfDoctor(invoice.doctorId)} members={state.members} signedInId={state.signedInId}
            onClose={() => { setInvoiceId(null); requestAnimationFrame(() => invoiceTrigger.current?.focus({ preventScroll: true })); }}
            onPay={can("billing.collect") ? () => { setInvoiceId(null); setPaymentInvoiceId(invoice.id); } : undefined} /> : null;
        })()}
        {mayBill && can("billing.collect") && paymentInvoiceId && (() => {
          const invoice = invoices.find((item) => item.id === paymentInvoiceId && owedOf(item) > 0);
          if (!invoice) return null;
          return <PaymentDialog invoices={[invoice]} selectedId={invoice.id}
            onClose={() => { setPaymentInvoiceId(null); setInvoiceId(invoice.id); }}
            onConfirm={(id, amount, method) => {
              if (id !== invoice.id) return;
              const now = new Date();
              const paidOn = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
              dispatch({ type: "payInvoice", id, amount, method, paidOn });
              setPaymentInvoiceId(null);
              setInvoiceId(invoice.id);
            }} />;
        })()}
        {consultOpen && <ConsultationDialog patient={patient} doctors={state.members.filter((m) => m.role === "doctor" && !m.archived)} defaultDoctorId={file.doctorId} onClose={() => setConsultOpen(false)} onSubmit={(reason, doctorId) => { setConsultOpen(false); dispatch({ type: "startConsult", startedAtMs: Date.now(), patientId: patient.id, reason, doctorId }); }} />}
        {archiveDialog && mayConsult && <Modal open compact labelledBy="patient-archive-title" title={patient.archived ? "Réactiver ce dossier ?" : "Archiver ce dossier ?"} subtitle={`${patient.name} · ${patient.mrn} · session de démonstration`} onClose={() => { setArchiveDialog(false); if (archiveFromDetails) setDetailsOpen(true); }} footer={<div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end"><button type="button" data-autofocus onClick={() => { setArchiveDialog(false); if (archiveFromDetails) setDetailsOpen(true); }} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Annuler</button><button type="button" onClick={() => { dispatch({type:"patientArchive", patientId:patient.id, archived:!patient.archived}); setArchiveDialog(false); }} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white">{patient.archived ? "Réactiver le dossier" : "Confirmer l’archivage"}</button></div>}><p className="px-5 py-4 text-[13px] leading-[1.5] text-[#344054]">{patient.archived ? "Le dossier réapparaîtra parmi les patients actifs. Les informations et rendez-vous conservés ne sont pas modifiés." : "Le dossier sera masqué des listes actives, sans suppression. Les rendez-vous existants restent réservés ; réactivez le dossier avant toute nouvelle consultation, réservation ou arrivée. Un passage ou une consultation en cours empêche l’archivage."}</p></Modal>}
        {detailsOpen && mayConsult && <EditPatientDetailsDialog key={patient.id} patient={patient} onClose={() => setDetailsOpen(false)} onArchive={() => { setDetailsOpen(false); setArchiveFromDetails(true); setArchiveDialog(true); }} />}
        <Modal
          open={memoOpen && Boolean(signedInDoctor) && mayConsult}
          onClose={closeMemo}
          containedScroll
          labelledBy="memo-dialog-title"
          title="Ma note"
          subtitle={`Note concernant ${patient.name}`}
          onSubmit={(event) => {
            event.preventDefault();
            dispatch({
              type: "saveDoctorMemo",
              patientId: patient.id,
              text: memoDraft,
            });
            setMemoOpen(false);
          }}
          footer={
            <div className="flex w-full flex-col gap-[8px] sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeMemo}
                className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 py-2 font-text text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={memoDraft.trim() === savedMemo}
                className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 py-2 font-text text-[13px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] disabled:bg-[#eef1f5] disabled:text-[#5c6571]"
              >
                Enregistrer la note
              </button>
            </div>
          }
        >
          <div className="px-[20px] py-[18px]">
            <label
              htmlFor="doctor-memo"
              className="block font-text text-[13px] font-semibold text-[#232c44]"
            >
              Note
            </label>
            <textarea
              id="doctor-memo"
              data-autofocus
              value={memoDraft}
              onChange={(event) => setMemoDraft(event.target.value)}
              maxLength={5000}
              rows={6}
              placeholder="Rédiger une note…"
              className="mt-2 block w-full resize-y rounded-[8px] border border-[#dbe2ec] bg-white px-3 py-2 font-text text-[16px] sm:text-[13px] leading-[1.5] text-[#232c44] outline-none focus:border-[#52647a] focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#52647a]"
            />
          </div>
        </Modal>
        {discardMemoDialog}

        <Modal
          open={!!pastConsult}
          onClose={() => setPastConsult(null)}
          labelledBy="past-consult-title"
          title="Consultation antérieure"
          subtitle={
            pastConsult
              ? `${pastConsult.date} · ${pastConsult.time} · ${pastDoctor(pastConsult)} · dossier de démonstration`
              : ""
          }
          footer={
            <button
              type="button"
              onClick={() => setPastConsult(null)}
              className="clinical-touch ml-auto min-h-[40px] cursor-pointer rounded-full bg-[#f1f4f8] px-[12px] py-[7px] font-text text-[13px] font-semibold text-[#232c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
            >
              Fermer
            </button>
          }
        >
          <div className="space-y-[10px] px-[20px] py-[16px] font-text text-[13px] leading-[1.5] text-[#232c44]">
            <p>
              <strong>Motif :</strong> {pastConsult?.reason}
            </p>
            <p>
              <strong>Examen clinique :</strong>{" "}
              {pastConsult?.exam || "Non renseigné"}
            </p>
            <p>
              <strong>Diagnostics :</strong>{" "}
              {pastConsult?.diagnoses.map(diagnosisDisplayLabel).join(", ") || "Non renseigné"}
            </p>
            {pastConsult && (PAST_PRESCRIPTIONS[patient.id] ?? []).filter(item => item.consultId === pastConsult.id).map(item => <div key={item.consultId} className="rounded-lg bg-[#f7f9fb] p-3"><p className="mb-2 font-semibold">Ordonnance fictive associée à cette consultation</p><PrescriptionHistoryLines lines={item.lines} /></div>)}
          </div>
        </Modal>

        {photoOpen && (
          <PatientPhotoDialog
            key={patient.id}
            patient={patient}
            onClose={() => setPhotoOpen(false)}
          />
        )}

        {appointmentOpen && (
          <RecordAppointmentDialog
            patient={patient}
            onClose={() => setAppointmentOpen(false)}
          />
        )}

        {appointmentEditorSlot && appointmentEditorBooking && (
          <ScheduleAppointment
            slot={appointmentEditorSlot}
            patient={state.patients.find((item) => item.id === appointmentEditorBooking.patientId)}
            doctor={
              state.members.find((member) => member.id === appointmentEditorBooking.doctorId)
                ? memberDisplayName(state.members.find((member) => member.id === appointmentEditorBooking.doctorId)!, state.signedInId)
                : "Médecin non attribué"
            }
            doctorId={appointmentEditorBooking.doctorId}
            doctors={appointmentEditorSlot.id.startsWith("g~") ? appointmentDoctors.filter(member => member.id === appointmentEditorBooking.doctorId) : appointmentDoctors}
            roomOf={appointmentRoomOf}
            freeSlots={appointmentFreeSlots}
            patients={state.patients}
            busy={state.scheduleBookings
              .filter((booking) => booking.slotId !== appointmentEditorSlot.id)
              .map((booking) => booking.patientId)}
            onBook={() => {}}
            onMove={movePatientAppointment}
            onCancel={cancelPatientAppointment}
            onDoctor={reassignPatientAppointment}
            onClose={() => setAppointmentEditorSlotId(null)}
            editable={can("schedule.view") && can("schedule.book") && `${appointmentEditorSlot.date} ${appointmentEditorSlot.time}` >= nowStamp && !state.queueChecked.some(entry => entry.appointmentSlotId === appointmentEditorSlot.id && !state.queueCancelled.includes(entry.id))}
            durationMinutes={appointmentEditorBooking.durationMinutes}
          />
        )}

        <PatientDocumentDialog result={results.find(item => item.id === documentId) ?? null} onClose={() => setDocumentId(null)} onReview={id => { setDocumentId(null); setReviewResultId(id); }} />
        {reviewResultId && (() => { const result = results.find(item => item.id === reviewResultId); return result ? <LabResultReviewDialog result={result} onClose={() => setReviewResultId(null)} /> : null; })()}
        {labEntryId && <LabResultReviewDialog key={labEntryId} patient={patient} entryId={labEntryId} onClose={() => setLabEntryId(null)} />}
        <LabOrderDetailsDialog
          result={
            state.results.find(
              (r: Result) => r.id === labOrderId && r.patientId === patient.id,
            ) ?? null
          }
          patient={patient}
          onClose={() => setLabOrderId(null)}
          onReview={id => { setLabOrderId(null); setReviewResultId(id); }}
        />

      </section>
    </div>
  );
}
