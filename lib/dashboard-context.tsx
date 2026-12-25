"use client";
import { personalMedicineName, personalMedicineValid, type PersonalMedicine } from "@/lib/personal-medicine";
import { CLINICAL_STATUSES, CLINICAL_STATUS_LABELS, clinicalStatusOf } from "@/lib/pathology-status";
import { ALLERGEN_CATALOG, allergenNamesMatch } from "@/lib/allergen-catalog";
import { normalizeSearchTerm } from "@/lib/search-normalization";
import { cleanExpenseTitle, expenseErrors, expenseTimestampValid, expenseValid, nextExpenseId, type Expense, type ExpenseInput } from "@/lib/expenses";
import { cabinetPatch, roomNameError } from "@/lib/cabinet-settings";
import { PRESCRIPTION_IMAGE_DEFAULTS, prescriptionImageSourceValid } from "@/lib/prescription-images";
import { PRESCRIPTION_SERIAL_MAX, nextPrescriptionSerial } from "@/lib/prescription-sequence";
import { labComparisonError, consultationLabTest, type LabComparisonValue, type LabComparisonInput } from "@/lib/consult-lab-values";
import { isActiveFileMedicine, prescriptionLinesAllowed, templateLinesAllowed } from "@/lib/active-medicine-policy";
import { activePatientPathologies, patientFollowUps, patientFollowUpLabel } from "@/lib/patient-followups";
import { DIAGNOSIS_CATALOG, specialtyReasonOptions, patientFollowUpOptions } from "@/lib/clinical-catalog";
import type { DemoPassword } from "@/lib/demo-password";
import { isAppointmentPriority, isAppointmentType, type AppointmentBooking, type CancelledAppointment } from "@/lib/appointment-type";

import type { GynecoObstetricEntry } from "./gyneco-obstetric";
import { absenceError, absencesOverlap, doctorUnavailable, type DoctorAbsence } from "./doctor-absence";
import { memberDisplayName, memberFullName } from "./member-display";
import { isPatientSex } from "./patient-sex";
import { ageAt, localCalendarDay, adultReferenceEligible, recordedLocalDay } from "./patient-age";
import type { ExamModel } from "./exam-models";
import { addDays, doctorSchedule, generateAgendaSlots, resolveAgendaSlot } from "./agenda-slots";
import { localAgendaStamp, nextAppointmentLabel, recordSlotAvailable } from "./record-appointment";
import {
  availabilityError,
  type DoctorAvailability,
} from "./doctor-availability";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
} from "react";
import {
  CABINET,
  CHRONIC_TREATMENTS,
  chronicLineKey,
  latestOf,
  CLINIC_HOURS,
  DOCTOR_LISTS,
  DEMO_MEDICAL_ACTS,
  DOCTOR_ROOMS,
  PRECONSULTATIONS,
  SLOT_MINUTES,
  dashboard,
  MEMBER_STATUS_LABEL,
  PAST_CONSULTS,
  availableNavIndex,
  navItemAllowed,
  fileOf,
  statusOf,
  minutesOf,
  permissionsOf,
  labResultsAwaited,
  invoices as seededInvoices,
  PRESCRIPTION_TEMPLATES,
  LAB_TEMPLATES,
  type LabTemplate,
  owedOf,
  type Allergen,
  type ClinicHours,
  type Notification,
  type Member,
  type MemberRole,
  type MemberStatus,
  type DoctorListKind,
  type DoctorLists,
  type Patient,
  type Invoice,
  type MedicalAct,
  type PaymentMethod,
  REVENUE_MODE,
  invoicePayments,
  paidOf,
  type InvoicePayment,
  type PermissionId,
  type PreConsultation,
  type Result,
  type Practice,
  type ChronicEvent,
  type ChronicTreatment,
  type Pathology,
  type PathologyEvent,
  type PrescriptionTemplate,
  type PathologyEventKind,
  type Vitals,
} from "./mock-data";

/* the visit's vitals are the clinic's data; they are re-exported here, where the state lives */
export type { Vitals };
import { money } from "./format";
import {
  NO_VITALS,
  VITAL_FIELDS,
  tally,
  validateVitals,
  type VitalKey,
  type VitalLevel,
  type VitalReading,
} from "./vitals";

/* ------------------------------------------------------------------------------------------
   UI state of SmartClinic. Everything is client-side mock state: no API, no persistence.
-------------------------------------------------------------------------------------------- */

/** The tabs a consultation carries beside the visit itself: all are open, always. */
export type ConsultTab = "prescription" | "labs";

/** One line of a prescription: what, how much, how often, for how long. */
/** A line of the prescription: the medicine as it is boxed ("Amlor 5 mg gél"), how it is to be
    taken ("1 gél le soir"), and how much is handed over ("30 days", "3 boxes"). */
export type Medicine = {
  id: string;
  /** the stock line it came from — one prescription never holds the same one twice */
  medicineId: string;
  name: string;
  /** posology — the dose and the moment, as the patient reads it */
  posology: string;
  /** days or quantity: "30 days", "1 month", "3 boxes" */
  quantity: string;
};

/** A consultation that was started from a patient's record and has not been closed yet. */
export type Consult = {
  waitingPassageId?: string;
  id: string;
  patientId: string;
  /** what the visit is for, as the doctor typed it */
  reason: string;
  doctorId: string;
  /** ISO day it started */
  date: string;
  /** the clock time it started, "08:45" */
  time: string;
  /** the number the prescription carries, given when its first medicine lands */
  serial?: number;
  /** the clinical examination, kept while the window is closed and opened again */
  exam: string;
  /** the diagnoses put on the visit, by their code */
  diagnoses: string[];
  vitals: Vitals;
  /** the constants came from the waiting room: who took them, and at what time — empty when the
      doctor took them in the room */
  vitalsBy?: string;
  vitalsAt?: string;
  vitalsFromPreconsult?: boolean;
  vitalsRecordedAt?: string;
  /** Date de saisie en consultation, distincte des mesures de préconsultation. */
  anthropometryRecordedAt?: Partial<Record<"weight" | "height", string>>;
  meds: Medicine[];
  /** Résultats saisis manuellement à comparer, sans validation de laboratoire. */
  labComparisons?: LabComparisonValue[];
  /** Consignes de la consultation, conservées en mémoire de session. */
  prescriptionInstructions?: string;
  /** ordered lab tests and imaging exams */
  tests: string[];
  imaging: string[];
  /** the clock time the doctor finished the visit, once its window is closed for good */
  finishedAt?: string;
  /** Real client-clock timestamps for the session timer, when available. */
  startedAtMs?: number;
  endedAtMs?: number;
  /** Incomplete visit whose patient has left the room; may still be edited. */
  suspendedAtMs?: number;
  suspendedTotalMs?: number;
};

/** The vitals a new consultation opens with — the ones the desk took before the visit. */
export const OPENING_VITALS: Vitals = {
  bp: "128/82",
  pulse: "76",
  temp: "36.8",
  weight: "72",
  spo2: "98",
  resp: "16",
  height: "174",
  glucose: "1.05",
};

/** Role filter of the team page. */
export type MemberRoleFilter = "all" | MemberRole;

/** The three switches at the top of Settings: what the practice sends you, and what it shares. */

/** How a prescription is numbered and printed — set once in Settings, read by every sheet. */
export type PrescriptionSetup = {
  /** the number the next prescription will carry */
  next: number;
  /** the paper the sheet is printed on */
  paper: "A5" | "A4";
  /** the ink: the practice prints in colour unless it is told otherwise */
  ink: "gray" | "colour";
  headerImage: string;
  footerImage: string;
};

export type State = {
  navIndex: number;
  /** Solo/server selector is a front-end demonstration only. */
  networkMode: "solo" | "server";
  notifications: Notification[];
  notificationsOpen: boolean;
  /** the "My patients" panel, newest first */
  patients: Patient[];
  patientDialogOpen: boolean;
  /** free text over name, condition and record number */
  patientQuery: string;
  /** 1-based page of the patient list */
  patientPage: number;
  /** id of the patient whose record (dossier) is open, or null */
  recordId: string | null;
  /** the chronic treatments on file, every action on every medicine */
  treatments: ChronicTreatment[];
  /** the patient whose history page is open — allergies and intolerances, pathologies */
  historyPatientId: string | null;
  gynecoObstetricEntries: GynecoObstetricEntry[];
  /** the treatment window that is open: an id, "new" for one being built, or null */
  treatmentId: string | null;
  /** everyone who works at the clinic */
  members: Member[];
  demoPasswords: Record<string, DemoPassword>;
  permissionLog: { actor: string; memberId: string; at: string; granted: PermissionId[]; revoked: PermissionId[] }[];
  memberDialogOpen: boolean;
  memberRole: MemberRoleFilter;
  /** id of the member whose permissions dialog is open, or null */
  permissionsId: string | null;
  /** what the clinic billed, and what came in against it */
  invoices: Invoice[];
  expenses: Expense[];
  medicalActs: MedicalAct[];
  /** consultations started from a record, newest first */
  consults: Consult[];
  /** the consultation whose window is open, or null */
  consultId: string | null;
  /** Résultats cliniques validés dans le dossier pendant la session. */
  results: Result[];
  /** rows per page for every paged list, set in Settings */
  pageSize: number;
  /** the Settings switches, on until the reader turns one off */
  /** prescription numbering and print setup */
  prescription: PrescriptionSetup;
  /** the letterhead the ordonnance is printed on — the cabinet's own details, edited in Settings */
  cabinet: Practice;
  /** language used for spoken waiting-room announcements */
  waitingAnnouncementLanguage: "fr" | "ar";
  /** the clinic's week: the days it opens, and its opening and closing hour — the agenda draws it */
  hours: ClinicHours;
  /** how long one appointment lasts, in minutes — the agenda and the board both read it */
  slotMinutes: number;
  doctorAvailability: Record<string, DoctorAvailability>;
  doctorAbsences: DoctorAbsence[];
  /** the room each doctor runs their clinic in, by doctor id */
  rooms: Record<string, string>;
  /** the patients the desk has already called out of the waiting room, by name */
  queueCalled: string[];
  /** Confirmation explicite d’arrivée en salle, distincte de l’appel. */
  queueRoomArrived: string[];
  /** the patients the desk has checked in from the arrivals lane, in the order they came */
  queueChecked: { id: string; number: number; patient: string; patientId: string; doctorId: string; arrived: string; arrivedAt: number; walkIn?: boolean; reason?: string; appointmentSlotId?: string; calledById?: string; calledAt?: string }[];
  /** the visit the desk has closed in a consulting room, by patient name — the room is free again */
  queueDone: string[];
  queueCancelled: string[];
  queueNextNumber: number;
  /** the constants taken in the waiting room this morning, by patient name */
  preconsults: Record<string, PreConsultation>;
  preconsultHistory: Record<string, PreConsultation[]>;
  /** the patient whose pre-consultation sheet is open, or null */
  preconsultId: string | null;
  /** the member at the desk: null until the sign-in screen is passed — every screen reads this
      one member, and their permissions decide what it draws */
  signedInId: string | null;
  /** Session-only doctor-authored patient memos; not a security boundary. */
  doctorMemos: { patientId: string; doctorId: string; text: string }[];
  scheduleBookings: AppointmentBooking[];
  cancelledAppointments: CancelledAppointment[];
  personalMedicines: PersonalMedicine[];
  demoSeededDates: string[];
  queueSessionDate: string | null;
  queueHistory: { date: string; checked: State["queueChecked"]; called: string[]; roomArrived?: string[]; done: string[]; cancelled: string[] }[];
  appointmentPatientId: string | null;
  /** the patient whose express prescription is open, or null — no consultation behind it */
  /** the doctor whose profile is open, or null */
  profileId: string | null;
  /** the subject the profile opens on — the pad can send a doctor straight to their modèles */
  profileTab: string;
  /** each doctor's own reasons and diagnoses */
  doctorLists: Record<string, DoctorLists>;
  doctorVitals: Record<string, VitalKey[]>;
  doctorGroupPrescriptionDurations: Record<string, boolean>;
  doctorPrescriptionPatientFields: Record<string, {sex: boolean; address: boolean; weight: boolean}>;
  /** the modèles de prescription, each one a doctor's own — the pad offers the visit doctor's */
  examModels: ExamModel[];
  templates: PrescriptionTemplate[];
  labTemplates: LabTemplate[];
  toast: { id: number; text: string; persistent?: boolean; title?: string; details?: string[] } | null;
};

function makeInvoicePayment(invoice: Pick<Invoice, "id" | "doctorId">, previous: InvoicePayment[], amount: number, method: PaymentMethod, paidOn: string): InvoicePayment {
  let sequence = previous.length + 1;
  let id = `${invoice.id}-payment-${sequence}`;
  while (previous.some(payment => payment.id === id)) id = `${invoice.id}-payment-${++sequence}`;
  return { id, amount, method, paidOn, mode: REVENUE_MODE, allocations: [{ doctorId: invoice.doctorId, amount }] };
}

type Action =
  | { type: "switchDemoUser"; id: string }
  | { type: "seedDemoDay"; date: string; at?: string }
  | { type: "doctorAbsenceAdd"; absence: DoctorAbsence }
  | { type: "doctorAbsenceCancel"; id: string }
  | { type: "nav"; index: number }
  | { type: "networkMode"; mode: "solo" | "server" }
  | { type: "waitingAnnouncementLanguage"; language: "fr" | "ar" }
  | { type: "dismissNotification"; id: string }
  | { type: "notifications"; open: boolean }
  | { type: "patientDialog"; open: boolean }
  | { type: "patientQuery"; query: string }
  | { type: "patientPage"; page: number }
  | { type: "record"; id: string | null }
  | { type: "openPatientSearch"; id: string }
  | { type: "saveDoctorMemo"; patientId: string; text: string }
  | { type: "bookRecordAppointment"; patientId: string; slotId: string; at?: string }
  | { type: "startPatientAppointment"; patientId: string }
  | { type: "clearPatientAppointment" }
  | { type: "personalMedicineAdd"; medicine: PersonalMedicine; replaces?: string }
  | { type: "personalMedicineArchive"; id: string }
  | {
      type: "scheduleBookings";
      bookings: AppointmentBooking[];
      tracking?: { fromSlotId?: string; toSlotId: string };
      at?: string;
    }
  | { type: "treatment"; id: string | null }
  | { type: "allergyReview"; patientId: string; status: "unassessed" | "unable" | "none-known" }
  | { type: "allergyAdd"; patientId: string; allergen: Allergen }
  | { type: "allergyRemove"; patientId: string; id: string; reason: string }
  | { type: "allergyCorrect"; patientId: string; id: string; name: string; kind: Allergen["kind"]; reaction: string; reason: string }
  | { type: "pathologyFollowUp"; patientId: string; id: string; enabled: boolean }
  | { type: "pathologyCorrect"; patientId: string; id: string; diagnosisId: string; reason: string }
  | { type: "history"; patientId: string | null }
  | { type: "pathologyAdd"; patientId: string; pathology: Pathology }
  | {
      type: "pathologyEvent";
      patientId: string;
      id: string;
      event: PathologyEvent;
    }
  | { type: "treatmentFile"; treatment: ChronicTreatment }
  | { type: "treatmentEvent"; id: string; event: ChronicEvent }
  | {
      type: "doctorAvailabilitySave";
      doctorId: string;
      availability: DoctorAvailability;
    }
  | { type: "doctorVitals"; doctorId: string; keys: VitalKey[] }
  | { type: "doctorGroupPrescriptionDurations"; doctorId: string; enabled: boolean }
  | { type: "doctorPrescriptionPatientField"; doctorId: string; field: "sex" | "address" | "weight"; enabled: boolean }
  | { type: "consult"; id: string | null }
  | { type: "consultFinish"; id: string; time: string; endedAtMs?: number }
  | { type: "consultSuspend"; id: string; atMs: number }
  | { type: "consultResume"; id: string; atMs: number }
  | { type: "consultPatch"; id: string; patch: Partial<Omit<Consult, "labComparisons">> }
  | { type: "consultLabComparisonSave"; id: string; value: LabComparisonInput }
  | { type: "consultPrescriptionSet"; id: string; lines: Medicine[] }
  | { type: "consultPrescriptionInstructions"; id: string; text: string }
  | { type: "consultReason"; id: string; reason: string }
  | { type: "medAdd"; id: string; med: Omit<Medicine, "id"> }
  | { type: "medRemove"; id: string; medId: string }
  | { type: "medMove"; id: string; medId: string; by: -1 | 1 }
  | { type: "medClear"; id: string }
  | { type: "diagnosis"; id: string; code: string }
  | { type: "order"; id: string; kind: "tests"; value: string }
  | { type: "patientPhoto"; patientId: string; photo?: string }
  | { type: "patientVisit"; id: string; nextVisit: string }
  | { type: "updatePatientDetails"; patientId: string; firstName: string; lastName: string; born: string; sex: string; phone: string; email: string; blood: string; doctorId: string; practiceRelationship?: string; condition?: string; followUps?: string[]; at?: string }
  | { type: "patientArchive"; patientId: string; archived: boolean; at?: string }
  | { type: "addPatient"; patient: Omit<Patient, "id" | "mrn"> }
  | { type: "memberDialog"; open: boolean }
  | { type: "memberRole"; role: MemberRoleFilter }
  | { type: "addMember"; member: Omit<Member, "id">; demoPassword?: DemoPassword }
  | { type: "demoPasswordUpdate"; id: string; demoPassword: DemoPassword }
  | { type: "memberPhoto"; id: string; photo?: string }
  | { type: "memberStatus"; id: string; status: MemberStatus }
  | { type: "removeMember"; id: string }
  | { type: "restoreMember"; id: string }
  | { type: "editMember"; id: string; name: string; unit: string; email: string; phone: string; ordre?: string; replacementForDoctorId?: string }
  | { type: "permissionsDialog"; id: string | null }
  | { type: "setPermissions"; id: string; permissions: PermissionId[]; at: string }
  | { type: "pageSize"; size: number }
  | { type: "prescriptionSetup"; patch: Partial<PrescriptionSetup> }
  | { type: "cabinet"; patch: Partial<Practice> }
  | { type: "workday"; index: number; on: boolean }
  | { type: "hours"; index: number; open?: string; close?: string }
  | { type: "slotMinutes"; minutes: number }
  | { type: "room"; doctorId: string; room: string }
  | { type: "roomsReset" }
  | { type: "preconsult"; patient: string | null }
  | {
      type: "preconsultSave";
      patientId: string;
      recordedAt: string;
      vitals: Vitals;
      note: string;
      reason?: string;
    }
  | { type: "walkIn"; patientId: string; doctorId: string; reason: string; at: number }
  | { type: "queueCall"; passageId: string; at?: string }
  | { type: "queueConfirmRoomArrival"; passageId: string }
  | { type: "queueConfirmRoomArrivalOpenRecord"; passageId: string }
  | { type: "queueRemove"; passageId: string }
  | { type: "queueReturn"; passageId: string }
  | { type: "checkIn"; patient: string; doctorId: string; at: number }
  | { type: "checkInAgenda"; slotId: string; patientId: string; at: number }
  | { type: "queueReset" }
  | { type: "roomFree"; doctorId: string }
  | { type: "clinicReset" }
  | { type: "profile"; id: string | null; tab?: string }
  | {
      type: "resultReview";
      id: string;
      analytes: NonNullable<Result["values"]>;
    }
  | { type: "labResultRecord"; id: string; patientId: string; analytes: NonNullable<Result["values"]> }
  | { type: "listAdd"; doctorId: string; kind: DoctorListKind; value: string }
  | {
      type: "listRemove";
      doctorId: string;
      kind: DoctorListKind;
      value: string;
    }
  | { type: "listReset"; doctorId: string }
  | { type: "examModelSave"; model: ExamModel }
  | { type: "examModelRemove"; id: string }
  | { type: "templateSave"; template: PrescriptionTemplate }
  | { type: "templateRemove"; id: string }
  | { type: "labTemplateAdd"; doctorId: string; title: string; tests: string[] }
  | { type: "labTemplateRemove"; id: string }
  | { type: "templateDuplicate"; id: string }
  | { type: "templatesReset"; doctorId: string }
  | { type: "reviewResult"; id: string }
  | { type: "payInvoice"; id: string; amount: number; method: PaymentMethod; paidOn: string }
  | { type: "expenseAdd"; expense: ExpenseInput; at?: string }
  | { type: "medicalActSave"; act: MedicalAct }
  | { type: "medicalActRemove"; id: string; doctorId: string }
  | { type: "billConsult"; consultId: string; total: number; lines?: { actId: string; name: string; quantity: number; unitPrice: number }[]; payment?: { amount: number; method: PaymentMethod; paidOn: string } }
  | {
      type: "startConsult";
      startedAtMs: number;
      patientId: string;
      reason: string;
      doctorId: string;
    }
  | { type: "toast"; text: string; persistent?: boolean; title?: string; details?: string[] }
  | { type: "clearToast"; id?: number };

export const initialState: State = {
  navIndex: dashboard.nav.findIndex(item => item.label === "Schedule"),
  networkMode: "solo",
  notifications: dashboard.notifications,
  notificationsOpen: false,
  patients: dashboard.patients,
  patientDialogOpen: false,
  patientQuery: "",
  patientPage: 1,
  recordId: null,
  members: dashboard.members,
  permissionLog: [],
  demoPasswords: {},
  memberDialogOpen: false,
  memberRole: "all",
  permissionsId: null,
  invoices: seededInvoices,
  expenses: [],
  medicalActs: DEMO_MEDICAL_ACTS,
  consults: [],
  consultId: null,
  treatments: CHRONIC_TREATMENTS,
  treatmentId: null,
  historyPatientId: null,
  gynecoObstetricEntries: [],
  results: dashboard.results,
  pageSize: 10,
  prescription: { next: 1, paper: "A5", ink: "colour", ...PRESCRIPTION_IMAGE_DEFAULTS },
  cabinet: CABINET,
  waitingAnnouncementLanguage: "fr",
  hours: CLINIC_HOURS,
  slotMinutes: SLOT_MINUTES,
  doctorAvailability: {},
  doctorAbsences: [],
  rooms: DOCTOR_ROOMS,
  signedInId: dashboard.user.doctorId,
  doctorMemos: [],
  appointmentPatientId: null,
  cancelledAppointments: [],
  personalMedicines: [],
  demoSeededDates: [],
  queueSessionDate: null,
  queueHistory: [],
  scheduleBookings: dashboard.schedule.slots
    .filter((slot) => slot.patientId)
    .map((slot) => ({
      slotId: slot.id,
      patientId: slot.patientId!,
      doctorId: slot.doctorId,
      durationMinutes: SLOT_MINUTES,
      // Explicit fictional outcome, tied to this specific original reservation.
      demoOutcome: { slotId: slot.id, patientId: slot.patientId!, doctorId: slot.doctorId, scheduledAt: `${slot.date} ${slot.time}`, completedAt: localAgendaStamp(new Date(new Date(`${slot.date}T${slot.time}:00`).getTime() + SLOT_MINUTES * 60_000)) },
    })),
  preconsults: Object.fromEntries(
    Object.values(PRECONSULTATIONS).flatMap((sheet) => {
      const matches = dashboard.patients.filter(
        (patient) => patient.name === sheet.patient,
      );
      return matches.length === 1
        ? [[matches[0].id, { ...sheet, patientId: matches[0].id }]]
        : [];
    }),
  ),
  preconsultHistory: {},
  preconsultId: null,
  queueCalled: [],
  queueRoomArrived: [],
  queueChecked: [],
  queueDone: [],
  queueCancelled: [],
  queueNextNumber: 1,
  profileId: null,
  profileTab: "identity",
  // La session commence sans favoris cliniques préremplis ; le glossaire est distinct.
  doctorLists: Object.fromEntries(Object.entries(DOCTOR_LISTS).map(([id, lists]) => [id, { ...lists, reasons: [], diagnoses: [] }])) ,
  doctorVitals: {},
  doctorGroupPrescriptionDurations: {},
  doctorPrescriptionPatientFields: {},
  examModels: [],
  templates: PRESCRIPTION_TEMPLATES,
  labTemplates: LAB_TEMPLATES,
  toast: null,
};

/** Resolve only an unambiguous current encounter, never a different visit of the same patient. */
function preconsultEncounter(state: State, patientId: string) {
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
export type RoomOccupant = {
  patientId?: string;
  passageId?: string;
  name: string;
  source: "waiting" | "consultation";
};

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
    className: "bg-lime text-[#315610]",
  },
  reactivated: {
    label: "Réactivé",
    toast: "Pathologie réactivée",
    className: "bg-[#fde2e1] text-[#9b1c1c]",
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
    className: "bg-[#fde2e1] text-[#9b1c1c]",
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
    className: "bg-lime text-[#315610]",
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
    className: "bg-[#fde2e1] text-[#9b1c1c]",
  },
};

let toastSeq = 0;
let memberSeq = dashboard.members.reduce(
  (highest, member) => Math.max(highest, Number(member.id.slice(2)) || 0),
  0,
);
let consultSeq = 0;
let medSeq = 0;
let templateSeq = PRESCRIPTION_TEMPLATES.length;

/** PAT-2026-0183, counting up from the seeded records. */
function nextMrn(patients: Patient[]): string {
  const highest = [...dashboard.patients, ...patients].reduce((max, p) => {
    const n = Number(p.mrn.split("-").pop());
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  return `PAT-${new Date().getFullYear()}-${String(highest + 1).padStart(4, "0")}`;
}

/** IDs are allocated from state and reserved seed records, not mutable module counters. */
function nextPatientId(patients: Patient[]): string {
  const highest = [...dashboard.patients, ...patients].reduce((max, patient) => {
    const match = /^p-(\d+)$/.exec(patient.id);
    return Math.max(max, match ? Number(match[1]) : 0);
  }, 0);
  return `p-${highest + 1}`;
}

export function reducer(state: State, action: Action): State {
  // L’accès aux données partagées et leur modification restent deux permissions distinctes.
  const actor = state.members.find((member) => member.id === state.signedInId);
  if (["consultFinish", "consultPatch", "diagnosis", "medAdd", "medRemove", "medMove", "medClear", "order"].includes(action.type) && (!actor || !permissionsOf(actor).includes("records.view") || !permissionsOf(actor).includes("records.edit"))) return state;
  const editableConsult = (id: string) => {
    const consult = state.consults.find(item => item.id === id);
    return actor?.role === "doctor" && !actor.archived && permissionsOf(actor).includes("records.view") && permissionsOf(actor).includes("records.edit") && consult && consult.doctorId === actor.id && state.consultId === consult.id && !consult.finishedAt ? consult : undefined;
  };
  const canPrescribe = (id: string) => editableConsult(id) && actor && permissionsOf(actor).includes("prescriptions.issue");
  switch (action.type) {
    case "switchDemoUser": {
      const member = state.members.find(item => item.id === action.id && !item.archived);
      if (!member || member.id === state.signedInId) return state;
      const nextIndex = availableNavIndex(state.navIndex, member);
      return { ...state, signedInId: member.id, navIndex: nextIndex, recordId: null, profileId: null, historyPatientId: null, preconsultId: null, consultId: null, treatmentId: null, appointmentPatientId: null, patientDialogOpen: false, memberDialogOpen: false, permissionsId: null, notificationsOpen: false, patientQuery: "", patientPage: 1, toast: { id: ++toastSeq, text: `Profil de test : ${memberDisplayName(member, member.id)}` } };
    }
    case "nav":
      if (!Number.isInteger(action.index) || !navItemAllowed(dashboard.nav[action.index], actor)) return state;
      /* walking to another section closes the dossier or the profile standing in for this one */
      return {
        ...state,
        navIndex: action.index,
        appointmentPatientId: null,
        recordId: null,
        profileId: null,
        historyPatientId: null,
        preconsultId: null,
        consultId: null,
        treatmentId: null,
      };
    case "networkMode":
      return actor?.principal && !actor.archived && ["solo", "server"].includes(action.mode) ? { ...state, networkMode: action.mode } : state;
    case "waitingAnnouncementLanguage":
      return actor?.principal && !actor.archived && ["fr", "ar"].includes(action.language)
        ? { ...state, waitingAnnouncementLanguage: action.language }
        : state;
    case "dismissNotification":
      return {
        ...state,
        notifications: state.notifications.filter((n) => n.id !== action.id),
      };
    case "notifications":
      return {
        ...state,
        notificationsOpen: action.open,
        notifications: action.open
          ? state.notifications.map((n) => ({ ...n, unread: false }))
          : state.notifications,
      };
    case "patientDialog": {
      const actor = state.members.find(
        (member) => member.id === state.signedInId,
      );
      if (
        action.open &&
        (!actor || !permissionsOf(actor).includes("patients.register"))
      )
        return state;
      return { ...state, patientDialogOpen: action.open };
    }
    case "patientQuery":
      return { ...state, patientQuery: action.query, patientPage: 1 };
    case "patientPage":
      return { ...state, patientPage: action.page };
    case "pageSize":
      return actor && !actor.archived && permissionsOf(actor).includes("settings.manage") && [10, 15, 20].includes(action.size)
        ? { ...state, pageSize: action.size, patientPage: 1 }
        : state;
    case "seedDemoDay": {
      if (action.date !== localAgendaStamp().slice(0, 10) || state.demoSeededDates.includes(action.date)) return state;
      const slots = generateAgendaSlots(action.date, state);
      const bookings = [...state.scheduleBookings];
      // Seed separate examples only: never relocate or replace historic reservations.
      for (const [index, patientId] of ["p-1", "p-5", "p-7", "p-8"].entries()) {
        if (!state.patients.some(p => p.id === patientId && !p.archived) || bookings.some(b => b.patientId === patientId && resolveAgendaSlot(b.slotId)?.date === action.date)) continue;
        const preferred = index % 2 ? "m-2" : "m-1";
        const eligible = slots.filter(slot => slot.doctorId === preferred && state.members.some(m => m.id === slot.doctorId && !m.archived));
        const slot = eligible.find(slot => slot.time >= ["09:00", "09:20", "10:00", "10:20"][index] && recordSlotAvailable(slot, patientId, bookings, state.hours, doctorSchedule(state, slot.doctorId).slotMinutes, slot.doctorId, undefined, `${action.date} 00:00`, state));
        if (slot) bookings.push({ slotId: slot.id, patientId, doctorId: slot.doctorId, durationMinutes: doctorSchedule(state, slot.doctorId).slotMinutes, demoSeed: true });
      }
      const newDay = state.queueSessionDate !== null && state.queueSessionDate !== action.date;
      const queueHistory = newDay ? [...state.queueHistory, { date: state.queueSessionDate!, checked: state.queueChecked, called: state.queueCalled, roomArrived: state.queueRoomArrived, done: state.queueDone, cancelled: state.queueCancelled }] : state.queueHistory;
      return { ...state, queueHistory, queueSessionDate: action.date, ...(newDay ? { queueChecked: [], queueCalled: [], queueRoomArrived: [], queueDone: [], queueCancelled: [] } : {}), demoSeededDates: [...state.demoSeededDates, action.date], scheduleBookings: bookings };
    }
    case "bookRecordAppointment": {
      const actor = state.members.find(
        (member) => member.id === state.signedInId,
      );
      const patient = state.patients.find(
        (item) => item.id === action.patientId,
      );
      const slot = resolveAgendaSlot(action.slotId);
      const doctor =
        slot &&
        state.members.find(
          (item) => item.id === slot.doctorId && item.role === "doctor" && !item.archived,
        );
      if (
        !actor ||
        !permissionsOf(actor).includes("schedule.book") ||
        !permissionsOf(actor).includes("schedule.view") ||
        state.recordId !== action.patientId ||
        !patient ||
        patient.archived ||
        !slot ||
        !doctor ||
        (slot.id.startsWith("g~") && !generateAgendaSlots(slot.date, state).some(item => item.id === slot.id)) ||
        !recordSlotAvailable(
          slot,
          patient.id,
          state.scheduleBookings,
          state.hours,
          doctorSchedule(state, slot.doctorId).slotMinutes,
          slot.doctorId, undefined, undefined, state,
        )
      )
        return {
          ...state,
          toast: {
            id: ++toastSeq,
            text: "Impossible de réserver ce rendez-vous. Vérifiez le créneau et réessayez.",
          },
        };
      const nextVisit = new Date(`${slot.date}T00:00:00`).toLocaleDateString(
        "fr-FR",
        { day: "2-digit", month: "short" },
      );
      const nextBookings = [...state.scheduleBookings, { slotId: slot.id, doctorId: doctor.id, patientId: patient.id, durationMinutes: doctorSchedule(state, slot.doctorId).slotMinutes }];
      return {
        ...state,
        scheduleBookings: nextBookings,
        patients: state.patients.map((item) =>
          item.id === patient.id ? { ...item, nextVisit: nextAppointmentLabel(item.id, nextBookings) } : item,
        ),
        toast: {
          id: ++toastSeq,
          text: `Rendez-vous réservé · ${patient.name} · ${nextVisit} à ${slot.time} · ${memberDisplayName(doctor, state.signedInId)}`,
        },
      };
    }
    case "startPatientAppointment": {
      const member = state.members.find((m) => m.id === state.signedInId);
      const canBook = member && permissionsOf(member).includes("schedule.book");
      const canSee = member && permissionsOf(member).includes("schedule.view");
      const index = dashboard.nav.findIndex(
        (item) => item.label === "Schedule",
      );
      if (
        !canBook ||
        !canSee ||
        index < 0 ||
        !state.patients.some((p) => p.id === action.patientId && !p.archived)
      )
        return state;
      return {
        ...state,
        navIndex: index,
        recordId: null,
        appointmentPatientId: action.patientId,
      };
    }
    case "clearPatientAppointment":
      return { ...state, appointmentPatientId: null };
    case "personalMedicineAdd": {
      if (!actor || actor.role !== "doctor" || actor.archived || !permissionsOf(actor).includes("prescriptions.issue") || action.medicine.doctorId !== actor.id || action.medicine.archived || !personalMedicineValid(action.medicine) || state.personalMedicines.some(item => item.id === action.medicine.id)) return state;
      if (action.replaces && !state.personalMedicines.some(item => item.id === action.replaces && item.doctorId === actor.id && !item.archived)) return state;
      return { ...state, personalMedicines: [...state.personalMedicines.map(item => item.id === action.replaces ? { ...item, archived: true } : item), action.medicine] };
    }
    case "personalMedicineArchive": {
      if (!actor || actor.role !== "doctor" || actor.archived || !permissionsOf(actor).includes("prescriptions.issue")) return state;
      return { ...state, personalMedicines: state.personalMedicines.map(item => item.id === action.id && item.doctorId === actor.id ? { ...item, archived: true } : item) };
    }
    case "scheduleBookings": {
      const actor = state.members.find(
        (member) => member.id === state.signedInId,
      );
      if (!actor || !permissionsOf(actor).includes("schedule.book") || !permissionsOf(actor).includes("schedule.view"))
        return state;
      // Past reservations are immutable, including their classification. A proposed move
      // has an explicit source so that a different reservation is never inferred by name.
      const stamp = localAgendaStamp();
      const source = action.tracking?.fromSlotId;
      const sameBusiness = (a: AppointmentBooking, b: AppointmentBooking) => a.slotId === b.slotId && a.patientId === b.patientId && a.doctorId === b.doctorId && a.durationMinutes === b.durationMinutes && (a.appointmentType ?? "unspecified") === (b.appointmentType ?? "unspecified") && (a.priority ?? "normal") === (b.priority ?? "normal");
      const changedCheckedIn = state.queueChecked.some(entry => !state.queueCancelled.includes(entry.id) && entry.appointmentSlotId && state.scheduleBookings.some(old => old.slotId === entry.appointmentSlotId && !action.bookings.some(item => sameBusiness(old, item))));
      if (changedCheckedIn) return { ...state, toast: { id: ++toastSeq, text: "Arrivée déjà enregistrée : ce rendez-vous ne peut plus être modifié dans cette session." } };
      const changedPast = state.scheduleBookings.some(old => {
        const slot = resolveAgendaSlot(old.slotId);
        if (!slot || `${slot.date} ${slot.time}` >= stamp) return false;
        const unchanged = action.bookings.find(item => sameBusiness(old, item));
        return !unchanged || (source === old.slotId && action.tracking?.toSlotId !== old.slotId);
      });
      if (changedPast) return { ...state, toast: { id: ++toastSeq, text: "Un rendez-vous passé est conservé en lecture seule." } };
      // Les anciennes classifications restent inchangées, mais aucun nouveau choix n'est enregistré.
      if (action.bookings.some(booking => {
        const original = state.scheduleBookings.find(old => old.slotId === booking.slotId && old.patientId === booking.patientId)
          ?? (source && action.tracking?.toSlotId === booking.slotId ? state.scheduleBookings.find(old => old.slotId === source && old.patientId === booking.patientId) : undefined);
        return original ? booking.appointmentType !== original.appointmentType || booking.priority !== original.priority : booking.appointmentType !== undefined || booking.priority !== undefined;
      })) return state;
      // Existing historical bookings remain attributable to an archived doctor; new assignments do not.
      if (action.bookings.some((booking) => {
        if ((booking.appointmentType !== undefined && !isAppointmentType(booking.appointmentType)) || (booking.priority !== undefined && !isAppointmentPriority(booking.priority))) return true;
        const previous = state.scheduleBookings.find((item) => item.slotId === booking.slotId && item.patientId === booking.patientId && item.doctorId === booking.doctorId);
        return !previous && !state.members.some((member) => member.id === booking.doctorId && member.role === "doctor" && !member.archived);
      })) return state;
      if (new Set(action.bookings.map(booking => booking.slotId)).size !== action.bookings.length) return state;
      // Reject conflicting new or moved reservations without invalidating unchanged historical entries.
      if (action.bookings.some((booking) => {
        const existing = state.scheduleBookings.find(item => item.slotId === booking.slotId && item.patientId === booking.patientId && item.doctorId === booking.doctorId);
        if (existing) return existing.durationMinutes !== booking.durationMinutes;
        const slot = resolveAgendaSlot(booking.slotId);
        const moving = source && action.tracking?.toSlotId === booking.slotId ? state.scheduleBookings.find(item => item.slotId === source && item.patientId === booking.patientId) : undefined;
        if (moving ? booking.durationMinutes !== moving.durationMinutes : booking.durationMinutes !== doctorSchedule(state, booking.doctorId).slotMinutes) return true;
        return !slot || (slot.id.startsWith("g~") && (slot.doctorId !== booking.doctorId || !generateAgendaSlots(slot.date, state).some(item => item.id === slot.id))) || !state.patients.some(patient => patient.id === booking.patientId && !patient.archived) || !recordSlotAvailable(slot, booking.patientId, action.bookings, state.hours, booking.durationMinutes ?? state.slotMinutes, booking.doctorId, booking.slotId, undefined, state);
      })) return { ...state, toast: { id: ++toastSeq, text: "Créneau indisponible : vérifiez les horaires et les conflits du patient ou du médecin." } };
      // The source and destination identify the move for validation and cancellation handling.
      const change = action.tracking;
      let trackedBookings = action.bookings;
      // Never let a moved, modified or newly created booking inherit a fictional completed outcome.
      trackedBookings = trackedBookings.map(booking => {
        const unchanged = state.scheduleBookings.find(old => sameBusiness(old, booking));
        return { ...booking, demoOutcome: unchanged?.demoOutcome };
      });
      const removed = state.scheduleBookings.filter(old => !trackedBookings.some(item => item.slotId === old.slotId && item.patientId === old.patientId) && !(source === old.slotId && trackedBookings.some(item => item.slotId === change?.toSlotId && item.patientId === old.patientId)));
      const cancelledAppointments = [...state.cancelledAppointments, ...removed.map((booking, index) => ({ booking, id: `${action.at ?? "session"}:${booking.slotId}:${state.cancelledAppointments.length + index}`, cancelledAt: action.at, cancelledBy: memberFullName(actor) }))];
      const affected = new Set([...state.scheduleBookings, ...trackedBookings].map(item => item.patientId));
      return { ...state, cancelledAppointments, scheduleBookings: trackedBookings, patients: state.patients.map(patient => affected.has(patient.id) ? { ...patient, nextVisit: nextAppointmentLabel(patient.id, trackedBookings) } : patient) };
    }
    case "saveDoctorMemo": {
      const doctor = state.members.find(
        (member) => member.id === state.signedInId,
      );
      if (
        !doctor ||
        doctor.role !== "doctor" ||
        !permissionsOf(doctor).includes("records.edit") ||
        !state.patients.some((patient) => patient.id === action.patientId)
      )
        return state;
      const text = action.text.trim().slice(0, 5000);
      const others = state.doctorMemos.filter(
        (memo) =>
          memo.patientId !== action.patientId || memo.doctorId !== doctor.id,
      );
      return {
        ...state,
        doctorMemos: text
          ? [
              ...others,
              { patientId: action.patientId, doctorId: doctor.id, text },
            ]
          : others,
      };
    }
    case "openPatientSearch": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("records.view") || !state.patients.some((patient) => patient.id === action.id)) return state;
      const index = dashboard.nav.findIndex((item) => item.label === "My patients");
      return { ...state, navIndex: index < 0 ? state.navIndex : index, recordId: action.id, profileId: null, consultId: null, treatmentId: null, historyPatientId: null, preconsultId: null, appointmentPatientId: null };
    }
    case "record":
      if (action.id) {
        const actor = state.members.find(
          (member) => member.id === state.signedInId,
        );
        if (
          !actor ||
          !permissionsOf(actor).includes("records.view") ||
          !state.patients.some((patient) => patient.id === action.id)
        )
          return {
            ...state,
            toast: {
              id: ++toastSeq,
              text: "Ce dossier patient n’est pas accessible à votre profil.",
            },
          };
      }
      /* leaving the dossier takes the consultation window with it, and the treatment's */
      return {
        ...state,
        recordId: action.id,
        consultId: null,
        treatmentId: null,
        historyPatientId: null,
        preconsultId: null,
      };
    /* what the patient reacts to. The list the desk sees is the file's, so the two actions read
       it through `fileOf` and write the whole list back on the patient — one source after the
       first change, and nothing already on file is lost by adding to it. */
    case "allergyReview": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const patient = state.patients.find(item => item.id === action.patientId);
      if (!actor || !permissionsOf(actor).includes("records.edit") || !patient || !["unassessed", "unable", "none-known"].includes(action.status) || (action.status === "none-known" && (fileOf(patient).allergies ?? []).some(item => !item.enteredInError))) return state;
      const assessment = {status:action.status,at:new Date().toISOString(),actorId:actor.id};
      return {...state, patients:state.patients.map(item => item.id === patient.id ? {...item,allergyAssessment:assessment,allergyAssessmentHistory:[...(item.allergyAssessmentHistory ?? []),assessment]} : item),toast:{id:++toastSeq,text:`Évaluation des allergies mise à jour · ${patient.name}`}};
    }
    case "allergyAdd": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("records.edit") || action.allergen.doctorId !== actor.id) return state;
      const patient = state.patients.find(
        (item) => item.id === action.patientId,
      );
      if (!patient || action.allergen.name.trim().length < 2 || (action.allergen.catalogId && !ALLERGEN_CATALOG.some(item => item.id === action.allergen.catalogId && item.label === action.allergen.name))) return state;
      const current = fileOf(patient).allergies ?? [];
      if (
        current.some(
          (item) =>
            !item.enteredInError && (item.catalogId === action.allergen.catalogId && Boolean(item.catalogId) || allergenNamesMatch(item.name, action.allergen.name)),
        )
      )
        return state;
      return {
        ...state,
        patients: state.patients.map((item) =>
          item.id === action.patientId
            ? { ...item, allergies: [...current, action.allergen], ...(item.allergyAssessment?.status === "none-known" ? {allergyAssessment:undefined} : {}) }
            : item,
        ),
        toast: {
          id: ++toastSeq,
          text: `${action.allergen.kind === "allergy" ? "Allergie" : action.allergen.kind === "intolerance" ? "Intolérance" : "Réaction à mécanisme inconnu"} ajoutée · ${action.allergen.name} · ${patient.name}`,
        },
      };
    }
    case "allergyCorrect": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const patient = state.patients.find(item => item.id === action.patientId);
      if (!actor || actor.role !== "doctor" || !permissionsOf(actor).includes("records.edit") || !patient) return state;
      const current = fileOf(patient).allergies ?? [];
      const name = action.name.trim();
      const target = current.find(item => item.id === action.id && !item.enteredInError);
      if (name.length < 2 || !action.reason.trim() || !["allergy", "intolerance", "unknown"].includes(action.kind) || !target || current.some(item => !item.enteredInError && item.id !== action.id && allergenNamesMatch(item.name, name))) return state;
      const audit = {at:new Date().toISOString(), actorId:actor.id, action:"correction" as const, reason:action.reason.trim(), before:JSON.stringify({name:target.name,kind:target.kind,reaction:target.reaction}), after:JSON.stringify({name,kind:action.kind,reaction:action.reaction.trim()})};
      return {...state, patients: state.patients.map(item => item.id === patient.id ? {...item, allergies: current.map(entry => entry.id === action.id ? {...entry, name, catalogId: entry.name === name ? entry.catalogId : undefined, kind: action.kind, reaction: action.reaction.trim(), audit:[...(entry.audit ?? []), audit]} : entry)} : item), toast: {id: ++toastSeq, text: `Allergie ou intolérance corrigée · ${name} · ${patient.name}`}};
    }
    case "pathologyFollowUp": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const patient = state.patients.find(item => item.id === action.patientId);
      if (!actor || !permissionsOf(actor).includes("records.edit") || !patient) return state;
      const current = fileOf(patient).pathologies ?? [];
      const target = current.find(item => item.id === action.id);
      if (!target || typeof action.enabled !== "boolean" || (target.careFollowUp ?? statusOf(target) === "active") === action.enabled) return state;
      const audit = {at:new Date().toISOString(), actorId:actor.id, action:"follow-up" as const, reason:"Choix du suivi", before:action.enabled ? "Non incluse dans les suivis" : "Incluse dans les suivis", after:action.enabled ? "Incluse dans les suivis" : "Non incluse dans les suivis"};
      return {...state, patients:state.patients.map(item => item.id === patient.id ? {...item,pathologies:current.map(pathology => pathology.id === target.id ? {...pathology,careFollowUp:action.enabled,audit:[...(pathology.audit ?? []),audit]} : pathology)} : item),toast:{id:++toastSeq,text:`Suivi ${action.enabled ? "ajouté" : "retiré"} · ${target.name} · ${patient.name}`}};
    }
    case "pathologyCorrect": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const patient = state.patients.find(item => item.id === action.patientId);
      if (!actor || actor.role !== "doctor" || !permissionsOf(actor).includes("records.edit") || !patient) return state;
      const current = fileOf(patient).pathologies ?? [];
      const target = current.find(item => item.id === action.id);
      const diagnosis = DIAGNOSIS_CATALOG.find(item => item.id === action.diagnosisId);
      if (!target || !diagnosis || !action.reason.trim() || current.some(item => item.id !== action.id && (item.diagnosisId === diagnosis.id || normalizeSearchTerm(item.name) === normalizeSearchTerm(diagnosis.label)))) return state;
      const audit = {at:new Date().toISOString(), actorId:actor.id, action:"correction" as const, reason:action.reason.trim(), before:target.name, after:diagnosis.label};
      return {...state, patients: state.patients.map(item => item.id === patient.id ? {...item, pathologies: current.map(entry => entry.id === action.id ? {...entry, name:diagnosis.label, diagnosisId:diagnosis.id, audit:[...(entry.audit ?? []), audit]} : entry)} : item), toast: {id: ++toastSeq, text: `Nom de la pathologie corrigé · ${diagnosis.label} · ${patient.name}`}};
    }
    case "allergyRemove": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("records.edit")) return state;
      const patient = state.patients.find(
        (item) => item.id === action.patientId,
      );
      if (!patient) return state;
      const current = fileOf(patient).allergies ?? [];
      const gone = current.find((item) => item.id === action.id);
      if (!gone || gone.enteredInError || !action.reason.trim()) return state;
      const audit = {at:new Date().toISOString(), actorId:actor.id, action:"entered-in-error" as const, reason:action.reason.trim(), before:JSON.stringify({name:gone.name,kind:gone.kind,reaction:gone.reaction})};
      return {
        ...state,
        patients: state.patients.map((item) =>
          item.id === action.patientId
            ? {
                ...item,
                allergies: current.map(item => item.id === action.id ? {...item, enteredInError:true, audit:[...(item.audit ?? []), audit]} : item),
              }
            : item,
        ),
        toast: {
          id: ++toastSeq,
          text: `${gone?.kind === "intolerance" ? "Intolérance" : "Allergie"} signalée comme erronée · ${gone?.name ?? "la liste"} · ${patient.name}`,
        },
      };
    }
    /* the patient's history: allergies and intolerances, and what they went through — a page of
       its own beside the treatment, with the same kind of timeline */
    case "history":
      return { ...state, historyPatientId: action.patientId };
    case "pathologyAdd": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("records.edit") || !action.pathology.events.length || action.pathology.events.some(event => event.doctorId !== actor.id)) return state;
      const patient = state.patients.find(
        (item) => item.id === action.patientId,
      );
      const diagnosis = DIAGNOSIS_CATALOG.find(item => item.id === action.pathology.diagnosisId);
      if (!patient || !diagnosis || action.pathology.name !== diagnosis.label) return state;
      const current = fileOf(patient).pathologies ?? [];
      if (
        current.some(
          (item) =>
            item.diagnosisId === diagnosis.id || normalizeSearchTerm(item.name) === normalizeSearchTerm(diagnosis.label),
        )
      )
        return state;
      return {
        ...state,
        patients: state.patients.map((item) =>
          item.id === action.patientId
            ? { ...item, pathologies: [...current, action.pathology] }
            : item,
        ),
        toast: {
          id: ++toastSeq,
          text: `Pathologie enregistrée · ${action.pathology.name} · ${patient.name}`,
        },
      };
    }
    case "pathologyEvent": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("records.edit") || action.event.doctorId !== actor.id) return state;
      const patient = state.patients.find(
        (item) => item.id === action.patientId,
      );
      if (!patient) return state;
      const current = fileOf(patient).pathologies ?? [];
      const target = current.find((pathology) => pathology.id === action.id);
      if (!target || target.events.some((event) => event.id === action.event.id) || !action.event.note.trim()) return state;
      const status = statusOf(target);
      if ((action.event.kind === "reactivated" && status !== "cured") ||
          (action.event.kind === "cured" && status !== "active") ||
          !["reactivated", "cured", "status-changed"].includes(action.event.kind)) return state;
      if (action.event.kind === "status-changed" && (!action.event.clinicalStatus || !CLINICAL_STATUSES.includes(action.event.clinicalStatus) || action.event.clinicalStatus === clinicalStatusOf(target))) return state;
      return {
        ...state,
        patients: state.patients.map((item) =>
          item.id === action.patientId
            ? {
                ...item,
                pathologies: current.map((pathology) =>
                  pathology.id === action.id
                    ? {
                        ...pathology,
                        events: [...pathology.events, action.event],
                      }
                    : pathology,
                ),
              }
            : item,
        ),
        toast: {
          id: ++toastSeq,
          text: `${action.event.kind === "status-changed" && action.event.clinicalStatus ? `Statut : ${CLINICAL_STATUS_LABELS[action.event.clinicalStatus]}` : PATHOLOGY_KIND[action.event.kind].toast} · ${
            current.find((pathology) => pathology.id === action.id)?.name ?? ""
          } · ${patient.name}`,
        },
      };
    }
    /* the chronic treatment's own window: "new" builds one, an id opens the one on file */
    case "treatment": {
      if (action.id !== "new") return { ...state, treatmentId: action.id };
      const existing = state.treatments
        .filter(
          (treatment) =>
            treatment.patientId === state.recordId &&
            treatment.events.length > 0,
        )
        .sort((a, b) =>
          `${latestOf(b).date} ${latestOf(b).time}`.localeCompare(
            `${latestOf(a).date} ${latestOf(a).time}`,
          ),
        )[0];
      return { ...state, treatmentId: existing?.id ?? "new" };
    }
    /* filed from the window: it joins the record's history and the window closes on it */
    case "treatmentFile": {
      const actor = state.members.find(
        (member) => member.id === state.signedInId,
      );
      if (
        !actor ||
        actor.role !== "doctor" ||
        !permissionsOf(actor).includes("prescriptions.issue") ||
        !permissionsOf(actor).includes("records.view") ||
        !action.treatment.events.length ||
        action.treatment.events.some((event) => event.doctorId !== actor.id || !(isActiveFileMedicine(event.medicineId) || state.personalMedicines.some(item => item.id === event.medicineId && item.doctorId === actor.id && !item.archived && personalMedicineName(item) === event.name)))
      )
        return state;
      const patient = state.patients.find(
        (item) => item.id === action.treatment.patientId,
      );
      if (!patient || action.treatment.patientId !== state.recordId || action.treatment.events.some(event => (event.pathologyId || event.followUp) && !activePatientPathologies(patient).some(pathology => pathology.id === event.pathologyId && pathology.name === event.followUp)))
        return state;
      if (state.treatments.some((item) => item.patientId === patient.id)) {
        return {
          ...state,
          toast: {
            id: ++toastSeq,
            text: "Un traitement chronique existe déjà pour ce patient. Votre brouillon n’a pas été enregistré.",
          },
        };
      }
      const running = action.treatment.events.length;
      return {
        ...state,
        treatments: [action.treatment, ...state.treatments],
        treatmentId: null,
        toast: {
          id: ++toastSeq,
          text: `Traitement chronique enregistré · ${patient?.name ?? "patient"} · ${running} ${
            running === 1 ? "action" : "actions"
          } dans l’historique`,
        },
      };
    }
    /* one more action on a treatment already on file — a renewal, a stop, a dose that moved */
    case "treatmentEvent": {
      const actor = state.members.find(
        (member) => member.id === state.signedInId,
      );
      if (
        !actor ||
        actor.role !== "doctor" ||
        !permissionsOf(actor).includes("prescriptions.issue") ||
        !permissionsOf(actor).includes("records.view") ||
        action.event.doctorId !== actor.id
      )
        return state;
      const treatment = state.treatments.find((item) => item.id === action.id);
      if (!treatment || treatment.patientId !== state.recordId) return state;
      if (["started", "renewed", "changed", "extended", "reactivated"].includes(action.event.kind) && !(isActiveFileMedicine(action.event.medicineId) || state.personalMedicines.some(item => item.id === action.event.medicineId && item.doctorId === actor.id && !item.archived && (action.event.kind !== "started" || personalMedicineName(item) === action.event.name)))) return state;
      const prior = [...treatment.events]
        .reverse()
        .find(
          (event) => chronicLineKey(event) === chronicLineKey(action.event),
        );
      if (action.event.kind === "reactivated") {
        if (
          !prior ||
          prior.kind !== "stopped" ||
          prior.medicineId !== action.event.medicineId ||
          !action.event.posology.trim() ||
          !action.event.duration.trim()
        )
          return state;
        const latest = new Map<string, ChronicEvent>();
        treatment.events.forEach((event) =>
          latest.set(chronicLineKey(event), event),
        );
        if (
          [...latest.values()].some(
            (line) =>
              line.medicineId === prior.medicineId &&
              line.kind !== "stopped" &&
              line.kind !== "paused" &&
              line.kind !== "entered-in-error",
          )
        )
          return state;
      } else if (action.event.kind === "entered-in-error") {
        if (!prior || prior.kind === "entered-in-error" || prior.medicineId !== action.event.medicineId) return state;
      } else if (
        action.event.kind !== "started" &&
        (!prior || prior.kind === "stopped" || prior.kind === "paused" || prior.kind === "entered-in-error" || prior.medicineId !== action.event.medicineId)
      )
        return state;
      if (action.event.kind === "started" && prior) return state;
      if (action.event.kind === "started" && (action.event.pathologyId || action.event.followUp)) {
        const patient = state.patients.find(item => item.id === treatment.patientId);
        if (!patient || !activePatientPathologies(patient).some(pathology => pathology.id === action.event.pathologyId && pathology.name === action.event.followUp)) return state;
      }
      const savedEvent = prior ? { ...action.event, followUp: prior.followUp, pathologyId: prior.pathologyId } : action.event;
      return {
        ...state,
        treatments: state.treatments.map((item) =>
          item.id === action.id
            ? { ...item, events: [...item.events, savedEvent] }
            : item,
        ),
        toast: {
          id: ++toastSeq,
          text: `${CHRONIC_KIND[action.event.kind].toast} · ${action.event.name}`,
        },
      };
    }
    /* the window a started consultation opens in, and the way back to the record */
    case "doctorAbsenceAdd": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const absence = action.absence;
      if (!actor || actor.role !== "doctor" || actor.archived || actor.id !== absence.doctorId || !permissionsOf(actor).includes("schedule.view") || absence.status !== "active" || absenceError(absence) || absence.startDate < localAgendaStamp().slice(0, 10) || state.doctorAbsences.some(item => item.id === absence.id || absencesOverlap(item, absence))) return state;
      return { ...state, doctorAbsences: [...state.doctorAbsences, { ...absence }], toast: { id: ++toastSeq, text: "Indisponibilité enregistrée pour cette session. Les rendez-vous existants sont conservés." } };
    }
    case "doctorAbsenceCancel": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const absence = state.doctorAbsences.find(item => item.id === action.id);
      if (!actor || actor.role !== "doctor" || actor.archived || !absence || absence.doctorId !== actor.id || absence.status !== "active") return state;
      return { ...state, doctorAbsences: state.doctorAbsences.map(item => item.id === absence.id ? { ...item, status: "cancelled" } : item), toast: { id: ++toastSeq, text: "Indisponibilité annulée pour cette session." } };
    }
    case "doctorAvailabilitySave": {
      const doctor = state.members.find(
        (member) => member.id === state.signedInId,
      );
      if (
        !doctor ||
        doctor.role !== "doctor" ||
        doctor.id !== action.doctorId ||
        availabilityError(action.availability)
      )
        return state;
      return {
        ...state,
        doctorAvailability: {
          ...state.doctorAvailability,
          [doctor.id]: {
            slotMinutes: action.availability.slotMinutes,
            days: action.availability.days.map((day) => ({ ...day })),
          },
        },
      };
    }
    case "doctorPrescriptionPatientField": {
      if (!actor || actor.role !== "doctor" || actor.archived || actor.id !== action.doctorId || !permissionsOf(actor).includes("prescriptions.issue") || !["sex", "address", "weight"].includes(action.field) || typeof action.enabled !== "boolean") return state;
      const current = state.doctorPrescriptionPatientFields[actor.id] ?? {sex: true, address: true, weight: false};
      return {...state, doctorPrescriptionPatientFields: {...state.doctorPrescriptionPatientFields, [actor.id]: {...current, [action.field]: action.enabled}}};
    }
    case "doctorGroupPrescriptionDurations": {
      if (!actor || actor.role !== "doctor" || actor.archived || actor.id !== action.doctorId || !permissionsOf(actor).includes("prescriptions.issue") || typeof action.enabled !== "boolean") return state;
      return {...state, doctorGroupPrescriptionDurations: {...state.doctorGroupPrescriptionDurations, [actor.id]: action.enabled}};
    }
    case "doctorVitals": {
      const doctor = state.members.find(
        (member) => member.id === state.signedInId,
      );
      const valid = new Set(VITAL_FIELDS.map((field) => field.key));
      if (
        !doctor ||
        doctor.role !== "doctor" ||
        doctor.id !== action.doctorId ||
        !action.keys.length ||
        action.keys.some((key) => !valid.has(key))
      )
        return state;
      const unique = [...new Set(action.keys)];
      return {
        ...state,
        doctorVitals: { ...state.doctorVitals, [doctor.id]: unique },
      };
    }
    case "medicalActSave": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const { act } = action;
      const name = act.name.trim();
      const existing = state.medicalActs.find(item => item.id === act.id);
      if (!actor || actor.role !== "doctor" || actor.archived || actor.id !== act.doctorId || !act.id || act.id.length > 100 || (existing && existing.doctorId !== actor.id) || !name || name.length > 100 || !Number.isSafeInteger(act.price) || act.price < 0 || act.price > 100000000 || state.medicalActs.some(item => item.doctorId === actor.id && item.id !== act.id && item.name.toLocaleLowerCase("fr") === name.toLocaleLowerCase("fr"))) return state;
      const saved = { id: act.id, doctorId: actor.id, name, price: act.price };
      return { ...state, medicalActs: existing ? state.medicalActs.map(item => item.id === act.id ? saved : item) : [...state.medicalActs, saved], toast: { id: ++toastSeq, text: existing ? "Acte et tarif mis à jour pour cette session." : "Acte ajouté pour cette session." } };
    }
    case "medicalActRemove": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const act = state.medicalActs.find(item => item.id === action.id && item.doctorId === action.doctorId);
      if (!actor || actor.role !== "doctor" || actor.archived || actor.id !== action.doctorId || !act) return state;
      return { ...state, medicalActs: state.medicalActs.filter(item => item.id !== act.id), toast: { id: ++toastSeq, text: "Acte retiré du catalogue pour cette session. Les factures existantes sont inchangées." } };
    }
    case "billConsult": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      const consult = state.consults.find((item) => item.id === action.consultId);
      const patient = consult && state.patients.find((item) => item.id === consult.patientId);
      if (!actor || !permissionsOf(actor).includes("billing.view") || !permissionsOf(actor).includes("billing.manage") || (action.payment !== undefined && !permissionsOf(actor).includes("billing.collect")) || !consult || consult.finishedAt || state.consultId !== consult.id || !patient || state.invoices.some((item) => item.consultId === consult.id) || !Number.isSafeInteger(action.total) || action.total <= 0 || action.total > 100000000) return state;
      const payment = action.payment;
      if (payment && (!Number.isSafeInteger(payment.amount) || payment.amount <= 0 || payment.amount > action.total || !["cash", "card", "transfer"].includes(payment.method) || !/^\d{4}-\d{2}-\d{2}$/.test(payment.paidOn))) return state;
      let lines: Invoice["lines"];
      if (action.lines?.length) {
        const ids = new Set<string>();
        lines = [];
        for (const line of action.lines) {
          const act = state.medicalActs.find(item => item.id === line.actId && item.doctorId === consult.doctorId);
          if (!act || ids.has(line.actId) || !Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 99 || line.unitPrice !== act.price || line.name !== act.name) return { ...state, toast: { id: ++toastSeq, text: "Le catalogue ou les tarifs ont changé. Vérifiez les actes avant de facturer." } };
          ids.add(line.actId);
          lines.push({ actId: act.id, name: act.name, unitPrice: act.price, quantity: line.quantity });
        }
        const sum = lines.reduce((total, line) => total + line.unitPrice * line.quantity, 0);
        if (!Number.isSafeInteger(sum) || sum !== action.total) return state;
      }
      const sequence = state.invoices.reduce((max, item) => {
        const match = item.number.match(/(\d+)$/);
        return Math.max(max, match ? Number(match[1]) : 0);
      }, 0) + 1;
      const invoiceBase: Invoice = { id: `invoice-consult-${consult.id}`, number: `INV-${consult.date.slice(0, 4)}-${String(sequence).padStart(4, "0")}`, consultId: consult.id, patientId: patient.id, patient: patient.name, doctorId: consult.doctorId, replacementForDoctorId: state.members.find(member => member.id === consult.doctorId)?.replacementForDoctorId, act: lines?.map(line => line.name).join(" · ") || "Consultation", lines, kind: "consult", date: consult.date, time: consult.time, total: action.total, paid: payment?.amount ?? 0 };
      const recordedPayment = payment ? makeInvoicePayment(invoiceBase, [], payment.amount, payment.method, payment.paidOn) : undefined;
      const invoice: Invoice = { ...invoiceBase, ...(payment ? { method: payment.method, paidOn: payment.paidOn, payments: recordedPayment ? [recordedPayment] : [] } : {}) };
      return { ...state, invoices: [...state.invoices, invoice], toast: { id: ++toastSeq, text: `Facture ${invoice.number} créée${payment ? " et paiement de démonstration enregistré" : ""} pour ${patient.name} · session de démonstration` } };
    }
    case "expenseAdd": {
      if (!actor || actor.role !== "doctor" || actor.archived || !permissionsOf(actor).includes("billing.expenses.create") || !expenseValid(expenseErrors(action.expense, state.members))) return state;
      const input = action.expense;
      const createdAt = action.at ?? new Date().toISOString();
      if (!expenseTimestampValid(createdAt)) return state;
      const title = cleanExpenseTitle(input.title);
      const expense: Expense = {
        id: nextExpenseId(state.expenses), title, date: input.date, amount: input.amount,
        ...(input.note?.trim() ? { note: input.note.trim() } : {}),
        createdById: actor.id, createdByNameSnapshot: memberFullName(actor), createdAt,
        allocations: input.allocations.map(row => {
          const doctor = state.members.find(member => member.id === row.doctorId && member.role === "doctor" && !member.archived)!;
          return { doctorId: doctor.id, doctorNameSnapshot: memberFullName(doctor), amount: row.amount };
        }),
      };
      return { ...state, expenses: [expense, ...state.expenses], toast: { id: ++toastSeq, text: `Dépense enregistrée : ${title} · ${money(expense.amount)}` } };
    }
    case "payInvoice": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      const invoice = state.invoices.find((item) => item.id === action.id);
      if (!actor || !permissionsOf(actor).includes("billing.view") || !permissionsOf(actor).includes("billing.collect") || !invoice || !Number.isSafeInteger(action.amount) || action.amount <= 0 || action.amount > owedOf(invoice) || !["cash", "card", "transfer"].includes(action.method) || !/^\d{4}-\d{2}-\d{2}$/.test(action.paidOn)) return state;
      const paid = paidOf(invoice) + action.amount;
      const previous = invoicePayments(invoice);
      const payment = makeInvoicePayment(invoice, previous, action.amount, action.method, action.paidOn);
      return { ...state, invoices: state.invoices.map((item) => item.id === invoice.id ? { ...item, paid, method: action.method, paidOn: action.paidOn, payments: [...previous, payment] } : item), toast: { id: ++toastSeq, text: `Paiement de démonstration enregistré · ${invoice.number}` } };
    }
    case "startConsult": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      const patient = state.patients.find((item) => item.id === action.patientId);
      const doctor = state.members.find(
        (member) => member.id === action.doctorId && member.role === "doctor",
      );
      const reason = action.reason.trim();
      const startedAt = new Date(action.startedAtMs);
      if (
        !actor ||
        actor.role !== "doctor" ||
        !permissionsOf(actor).includes("records.edit") ||
        !patient ||
        patient.archived ||
        state.recordId !== patient.id ||
        !doctor ||
        doctor.id !== actor.id ||
        !reason ||
        Number.isNaN(startedAt.getTime())
      )
        return state;

      /* Reopen the patient's unfinished visit instead of creating a duplicate. */
      const existing = state.consults.find(
        (item) => item.patientId === patient.id && !item.finishedAt,
      );
      if (existing) return { ...state, consultId: existing.id };
      const calledPassage = state.queueChecked.find(entry => entry.patientId === patient.id && entry.doctorId === doctor.id && state.queueCalled.includes(entry.id) && !state.queueDone.includes(entry.id) && !state.queueCancelled.includes(entry.id));
      if (calledPassage && !state.queueRoomArrived.includes(calledPassage.id)) return { ...state, toast: { id: ++toastSeq, text: "Confirmez d’abord l’arrivée du patient en salle de consultation." } };
      const occupying = sharedRoomOccupantOf(state, doctor.id);
      if (occupying && !(occupying.source === "waiting" && occupying.patientId === patient.id && roomOccupantOf(state, doctor.id)?.passageId === occupying.passageId)) return { ...state, toast: { id: ++toastSeq, text: "Impossible de démarrer : médecin indisponible ou salle de consultation partagée occupée." } };

      const preconsult = permissionsOf(actor).includes("preconsult.view") ? state.preconsults[patient.id] : undefined;
      const vitalsByMember = preconsult
        ? state.members.find((member) => member.id === preconsult.byId)
        : undefined;
      const consult: Consult = {
        id: `consult-${++consultSeq}`,
        patientId: patient.id,
        reason,
        doctorId: doctor.id,
        waitingPassageId: state.queueChecked.find(entry => entry.patientId === patient.id && entry.doctorId === doctor.id && state.queueCalled.includes(entry.id) && !state.queueDone.includes(entry.id) && !state.queueCancelled.includes(entry.id))?.id,
        date: `${startedAt.getFullYear()}-${String(startedAt.getMonth() + 1).padStart(2, "0")}-${String(startedAt.getDate()).padStart(2, "0")}`,
        time: startedAt.toLocaleTimeString("fr-FR", {
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        }),
        exam: "",
        diagnoses: [],
        vitals: { ...(preconsult?.vitals ?? NO_VITALS) },
        vitalsBy: vitalsByMember
          ? `${vitalsByMember.role === "doctor" ? "Dr. " : ""}${vitalsByMember.name}`
          : undefined,
        vitalsAt: preconsult?.at,
        vitalsFromPreconsult: Boolean(preconsult),
        vitalsRecordedAt: preconsult?.recordedAt,
        meds: [],
        tests: [],
        imaging: [],
        startedAtMs: action.startedAtMs,
      };
      return {
        ...state,
        consults: [...state.consults, consult],
        consultId: consult.id,
      };
    }
    case "consult":
      if (action.id && (!actor || !permissionsOf(actor).includes("records.view") || !state.consults.some((item) => item.id === action.id))) return state;
      return { ...state, consultId: action.id };
    case "consultSuspend": {
      const visit = state.consults.find(item => item.id === action.id);
      if (!actor || actor.role !== "doctor" || actor.archived || (!permissionsOf(actor).includes("records.edit") || !permissionsOf(actor).includes("records.view")) || !visit || visit.doctorId !== actor.id || state.consultId !== visit.id || visit.finishedAt || visit.suspendedAtMs !== undefined || !Number.isFinite(action.atMs) || action.atMs < (visit.startedAtMs ?? 0)) return state;
      return {...state, consults:state.consults.map(item => item.id === visit.id ? {...item, suspendedAtMs:action.atMs} : item), consultId:null, toast:{id:++toastSeq,text:"Consultation en attente · salle de consultation libérée · données de session conservées"}};
    }
    case "consultResume": {
      const visit = state.consults.find(item => item.id === action.id);
      if (!actor || actor.role !== "doctor" || actor.archived || (!permissionsOf(actor).includes("records.edit") || !permissionsOf(actor).includes("records.view")) || !visit || visit.doctorId !== actor.id || state.consultId !== visit.id || visit.finishedAt || visit.suspendedAtMs === undefined || !Number.isFinite(action.atMs) || action.atMs < visit.suspendedAtMs) return state;
      if (sharedRoomOccupantOf(state, actor.id)) return {...state, toast:{id:++toastSeq,text:"Reprise en salle de consultation impossible : médecin indisponible ou salle de consultation partagée occupée."}};
      const suspendedTotalMs = (visit.suspendedTotalMs ?? 0) + (action.atMs - visit.suspendedAtMs);
      return {...state, consults:state.consults.map(item => item.id === visit.id ? {...item,suspendedAtMs:undefined,suspendedTotalMs} : item), toast:{id:++toastSeq,text:"Consultation reprise en salle de consultation"}};
    }
    /* the visit is closed: it keeps its finished time, and the window goes back to the record */
    case "consultFinish": {
      const closed = state.consults.find((item) => item.id === action.id);
      if (!actor || actor.role !== "doctor" || actor.archived || !closed || closed.doctorId !== actor.id || state.consultId !== closed.id || closed.finishedAt) return state;
      return {
        ...state,
        consults: state.consults.map((item) =>
          item.id === action.id
            ? { ...item, finishedAt: action.time, endedAtMs: action.endedAtMs }
            : item,
        ),
        consultId: null,
        queueDone: closed.waitingPassageId && state.queueChecked.some(entry => entry.id === closed.waitingPassageId && entry.patientId === closed.patientId && entry.doctorId === closed.doctorId) && !state.queueDone.includes(closed.waitingPassageId) && !state.queueCancelled.includes(closed.waitingPassageId) ? [...state.queueDone, closed.waitingPassageId] : state.queueDone,
      };
    }
    case "consultReason": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      const consult = state.consults.find((item) => item.id === action.id);
      const reason = action.reason.trim();
      if (!actor || actor.role !== "doctor" || actor.archived || !permissionsOf(actor).includes("records.edit") || !consult || consult.id !== state.consultId || consult.finishedAt || consult.doctorId !== actor.id || !reason) return state;
      const own = state.doctorLists[consult.doctorId]?.reasons ?? [];
      const allowed = specialtyReasonOptions(state.members.find(member => member.id === consult.doctorId)?.unit, own).map(item => item.id);
      if (reason !== consult.reason && !allowed.includes(reason)) return state;
      return { ...state, consults: state.consults.map((item) => item.id === consult.id ? { ...item, reason } : item), toast: { id: ++toastSeq, text: "Motif de consultation mis à jour." } };
    }
    case "consultPatch": {
      // Ne pas contourner les validations des résultats ni les mutations dédiées via un patch générique.
      const target = editableConsult(action.id);
      if (!target) return state;
      const { id: _id, patientId: _patient, doctorId: _doctor, reason: _reason, serial: _serial, meds: _meds, diagnoses: _diagnoses, tests, imaging: _imaging, prescriptionInstructions: _instructions, labComparisons: _ignored, suspendedAtMs: _suspended, suspendedTotalMs: _total, finishedAt: _finished, endedAtMs: _ended, startedAtMs: _started, waitingPassageId: _passage, ...patch } = action.patch as Partial<Consult>;
      if (tests && (tests.length !== target.tests.length || new Set(tests).size !== tests.length || tests.some(test => !target.tests.includes(test)))) return state;
      return { ...state, consults: state.consults.map(item => item.id === action.id ? { ...item, ...patch, ...(tests ? { tests } : {}) } : item) };
    }
    case "consultLabComparisonSave": {
      const consult = state.consults.find(item => item.id === action.id);
      const input = action.value;
      if (!actor || actor.role !== "doctor" || actor.archived || !permissionsOf(actor).includes("records.edit") || !permissionsOf(actor).includes("results.view") || !consult || consult.id !== state.consultId || consult.finishedAt || consult.doctorId !== actor.id || labComparisonError(input)) return state;
      const existing = (consult.labComparisons ?? []).find(item => item.id === input.id);
      if (existing && existing.testId !== input.testId) return state;
      const test = consultationLabTest(input.testId)!;
      const now = new Date().toISOString();
      const history = existing ? [...(existing.corrections ?? []), { id: existing.id, testId: existing.testId, testName: existing.testName, value: existing.value, unit: existing.unit, kind: existing.kind, performedOn: existing.performedOn, enteredBy: existing.enteredBy, enteredAt: existing.enteredAt }] : [];
      const value: LabComparisonValue = { ...input, value: input.value.trim(), unit: input.unit.trim(), testName: test.name, enteredBy: actor.id, enteredAt: now, ...(history.length ? { corrections: history } : {}) };
      return { ...state, consults: state.consults.map(item => item.id === consult.id ? { ...item, labComparisons: existing ? (item.labComparisons ?? []).map(row => row.id === value.id ? value : row) : [...(item.labComparisons ?? []), value] } : item), toast: { id: ++toastSeq, text: existing ? "Résultat corrigé dans la consultation." : "Résultat ajouté à la consultation." } };
    }
    /* A line goes on once — the same stock medicine twice on one prescription is a mistake — and
       the first line of a prescription is what gives it its number. The number never goes back
       over one already on a sheet, whatever the start number says. */
    case "consultPrescriptionInstructions": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      const consult = state.consults.find((item) => item.id === action.id);
      if (!actor || actor.role !== "doctor" || actor.archived || !permissionsOf(actor).includes("prescriptions.issue") || !editableConsult(action.id) || !consult || action.text.length > 2000) return state;
      return { ...state, consults: state.consults.map((item) => item.id === consult.id ? { ...item, prescriptionInstructions: action.text } : item) };
    }
    case "consultPrescriptionSet": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      const consult = state.consults.find((item) => item.id === action.id);
      if (!actor || actor.role !== "doctor" || actor.archived || !permissionsOf(actor).includes("prescriptions.issue") || !editableConsult(action.id) || !consult) return state;
      if (action.lines.some((line) => !line.id || !line.name.trim()) || new Set(action.lines.map((line) => line.id)).size !== action.lines.length || !prescriptionLinesAllowed(consult.meds, action.lines.filter(line => !state.personalMedicines.some(item => item.id === line.medicineId && item.doctorId === actor.id && !item.archived && personalMedicineName(item) === line.name)))) return state;
      const handedOut = state.consults.reduce((max, item) => Math.max(max, item.serial ?? 0), 0);
      const candidate = nextPrescriptionSerial(state.prescription.next, handedOut);
      if (consult.serial === undefined && action.lines.length && candidate === null) return { ...state, toast: { id: ++toastSeq, text: "Aucun numéro d’ordonnance sûr n’est disponible dans cette session." } };
      const newSerial = consult.serial ?? (action.lines.length ? candidate ?? undefined : undefined);
      return { ...state, consults: state.consults.map((item) => item.id === consult.id ? { ...item, meds: action.lines, serial: newSerial } : item), prescription: consult.serial === undefined && newSerial !== undefined ? { ...state.prescription, next: newSerial + 1 } : state.prescription };
    }
    case "medAdd": {
      if (!canPrescribe(action.id) || !isActiveFileMedicine(action.med.medicineId) || !action.med.name.trim()) return state;
      const target = state.consults.find(item => item.id === action.id)!;
      if (target.meds.some(line => action.med.medicineId ? line.medicineId === action.med.medicineId : line.name.toLowerCase() === action.med.name.toLowerCase())) return state;
      const handedOut = state.consults.reduce(
        (highest, item) => Math.max(highest, item.serial ?? 0),
        0,
      );
      const candidate = nextPrescriptionSerial(state.prescription.next, handedOut);
      if (target.serial === undefined && candidate === null) return { ...state, toast: { id: ++toastSeq, text: "Aucun numéro d’ordonnance sûr n’est disponible dans cette session." } };
      const med = { id: `med-${++medSeq}`, ...action.med };
      let issued: number | undefined;
      const consults = state.consults.map((item) => {
        if (item.id !== action.id) return item;
        const already = item.meds.some((line) =>
          action.med.medicineId
            ? line.medicineId === action.med.medicineId
            : line.name.toLowerCase() === action.med.name.toLowerCase(),
        );
        if (already) return item;
        const serial = item.serial ?? candidate!;
        if (item.serial === undefined) issued = serial;
        return { ...item, serial, meds: [...item.meds, med] };
      });
      return {
        ...state,
        consults,
        prescription:
          issued === undefined
            ? state.prescription
            : { ...state.prescription, next: issued + 1 },
      };
    }
    case "prescriptionSetup": {
      if (!actor || actor.archived || !permissionsOf(actor).includes("settings.manage") || !action.patch || typeof action.patch !== "object" || Array.isArray(action.patch)) return state;
      const next = action.patch.next;
      const highestIssued = state.consults.reduce((highest, consult) => Math.max(highest, consult.serial ?? 0), 0);
      if (next !== undefined && (!Number.isSafeInteger(next) || next < 1 || next > PRESCRIPTION_SERIAL_MAX || next <= highestIssued)) return state;
      if (Object.keys(action.patch).some(key => !["next", "paper", "ink", "headerImage", "footerImage"].includes(key))) return state;
      if (action.patch.paper !== undefined && !["A5", "A4"].includes(action.patch.paper)) return state;
      if (action.patch.ink !== undefined && !["gray", "colour"].includes(action.patch.ink)) return state;
      if (action.patch.headerImage !== undefined && !prescriptionImageSourceValid(action.patch.headerImage)) return state;
      if (action.patch.footerImage !== undefined && !prescriptionImageSourceValid(action.patch.footerImage)) return state;
      return Object.keys(action.patch).length ? { ...state, prescription: { ...state.prescription, ...action.patch } } : state;
    }
    /* Les coordonnées restent indépendantes des images fixes de l’ordonnance. */
    case "cabinet": {
      if (!actor || actor.archived || !permissionsOf(actor).includes("settings.manage") || !action.patch || typeof action.patch !== "object" || Array.isArray(action.patch)) return state;
      const patch = cabinetPatch(action.patch);
      return patch && Object.keys(patch).length ? { ...state, cabinet: { ...state.cabinet, ...patch } } : state;
    }
    /* a diagnosis goes on once — pressing it again in the list takes it off */
    case "diagnosis": {
      const consult = editableConsult(action.id);
      if (!consult || (!consult.diagnoses.includes(action.code) && !DIAGNOSIS_CATALOG.some(item => item.id === action.code))) return state;
      return {
        ...state,
        consults: state.consults.map((item) =>
          item.id === action.id
            ? {
                ...item,
                diagnoses: item.diagnoses.includes(action.code)
                  ? item.diagnoses.filter((code) => code !== action.code)
                  : [...item.diagnoses, action.code],
              }
            : item,
        ),
      };
    }
    case "medRemove":
      if (!canPrescribe(action.id)) return state;
      return {
        ...state,
        consults: state.consults.map((item) =>
          item.id === action.id
            ? {
                ...item,
                meds: item.meds.filter((med) => med.id !== action.medId),
              }
            : item,
        ),
      };
    /* the order of the lines is the order the pharmacist reads them in */
    case "medMove":
      if (!canPrescribe(action.id)) return state;
      return {
        ...state,
        consults: state.consults.map((item) => {
          if (item.id !== action.id) return item;
          const from = item.meds.findIndex((med) => med.id === action.medId);
          const to = from + action.by;
          if (from < 0 || to < 0 || to >= item.meds.length) return item;
          const meds = [...item.meds];
          [meds[from], meds[to]] = [meds[to], meds[from]];
          return { ...item, meds };
        }),
      };
    case "medClear":
      if (!canPrescribe(action.id)) return state;
      return {
        ...state,
        consults: state.consults.map((item) =>
          item.id === action.id ? { ...item, meds: [] } : item,
        ),
      };
    /* a lab test or an exam is ordered once — pressing the chip again takes it off */
    case "order":
      if (!editableConsult(action.id) || action.kind !== "tests" || !action.value.trim()) return state;
      return {
        ...state,
        consults: state.consults.map((item) => {
          if (item.id !== action.id) return item;
          const list = item[action.kind];
          return {
            ...item,
            [action.kind]: list.includes(action.value)
              ? list.filter((value) => value !== action.value)
              : [...list, action.value],
          };
        }),
      };
    /* the schedule owns the appointments, so it tells the panel when a next visit moves */
    case "patientPhoto": {
      const actor = state.members.find(
        (member) => member.id === state.signedInId,
      );
      if (
        !actor ||
        actor.role !== "doctor" ||
        !permissionsOf(actor).includes("records.view") ||
        !permissionsOf(actor).includes("records.edit") ||
        state.recordId !== action.patientId ||
        !state.patients.some((patient) => patient.id === action.patientId) ||
        (action.photo !== undefined &&
          (!action.photo.startsWith("data:image/jpeg;base64,") ||
            action.photo.length > 500000))
      )
        return state;
      return {
        ...state,
        patients: state.patients.map((patient) =>
          patient.id === action.patientId
            ? { ...patient, photo: action.photo }
            : patient,
        ),
        toast: {
          id: ++toastSeq,
          text: action.photo
            ? "Photo du patient mise à jour pour cette session."
            : "Photo du patient retirée pour cette session.",
        },
      };
    }
    case "patientVisit":
      return {
        ...state,
        patients: state.patients.map((p) =>
          p.id === action.id ? { ...p, nextVisit: action.nextVisit } : p,
        ),
      };
    case "updatePatientDetails": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const patient = state.patients.find(item => item.id === action.patientId);
      const firstName = action.firstName.trim(), lastName = action.lastName.trim();
      const name = `${firstName} ${lastName}`, phone = action.phone.trim(), email = action.email.trim();
      const existingFollowUps = patient ? patientFollowUps(patient) : [];
      const followUps = action.followUps !== undefined ? action.followUps : action.condition !== undefined ? (action.condition.trim() && action.condition.trim() !== "Non renseigné" ? [action.condition.trim()] : []) : existingFollowUps;
      const validFollowUps = Array.isArray(followUps) && followUps.every(item => typeof item === "string" && item.length > 0 && item === item.trim() && (existingFollowUps.includes(item) || patientFollowUpOptions().some(option => option.id === item))) && new Set(followUps).size === followUps.length;
      const condition = followUps[0] ?? "Non renseigné";
      const age = ageAt(action.born, localCalendarDay());
      if (!actor || !permissionsOf(actor).includes("records.edit") || !patient || state.recordId !== patient.id ||
          !firstName || !lastName || firstName.length > 100 || lastName.length > 100 || !age || !(isPatientSex(action.sex) || (Boolean(fileOf(patient).sex) && !isPatientSex(fileOf(patient).sex) && action.sex === fileOf(patient).sex)) ||
          (phone && (phone.length > 32 || !/^\+?[\d\s().-]+$/.test(phone) || phone.replace(/\D/g, "").length < 7 || phone.replace(/\D/g, "").length > 15)) ||
          (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) ||
          !["", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].includes(action.blood) ||
          (action.doctorId && !state.members.some(m => m.id === action.doctorId && m.role === "doctor" && (!m.archived || m.id === fileOf(patient).doctorId))) ||
          (action.practiceRelationship !== undefined && !["", "new", "known"].includes(action.practiceRelationship)) ||
          !validFollowUps) return state;
      const file = fileOf(patient);
      const values = [
        ["Prénom", patient.firstName ?? `Non séparé · nom complet : ${patient.name}`, firstName], ["Nom", patient.lastName ?? `Non séparé · nom complet : ${patient.name}`, lastName],
        ["Date de naissance", file.born ?? "", action.born], ["Sexe", file.sex ?? "", action.sex],
        ["Téléphone", file.phone ?? "", phone], ["E-mail", file.email ?? "", email],
        ["Groupe sanguin", file.blood ?? "", action.blood], ["Médecin référent", file.doctorId ?? "", action.doctorId],
        ["Patient au cabinet", patient.practiceRelationship ?? "", action.practiceRelationship ?? patient.practiceRelationship ?? ""],
        ["Suivis principaux", patientFollowUpLabel(patient), followUps.join(" · ") || "Non renseigné"],
      ];
      const changes = values.filter(([, before, after]) => before !== after).map(([field, before, after]) => ({ field, before, after }));
      if (!changes.length) return state;
      return { ...state, patients: state.patients.map(item => item.id === patient.id ? { ...item, name, firstName, lastName, condition, followUps: [...followUps], born: action.born, sex: action.sex, age: age.years, phone, email, blood: action.blood, doctorId: action.doctorId, practiceRelationship: action.practiceRelationship === undefined ? item.practiceRelationship : action.practiceRelationship === "new" || action.practiceRelationship === "known" ? action.practiceRelationship : undefined } : item), toast: { id: ++toastSeq, text: `Détails du patient mis à jour · ${name}` } };
    }
    case "patientArchive": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const patient = state.patients.find(item => item.id === action.patientId);
      if (!actor || actor.archived || !permissionsOf(actor).includes("records.view") || !permissionsOf(actor).includes("records.edit") || !patient || state.recordId !== patient.id || !!patient.archived === action.archived) return state;
      if (action.archived && (state.queueChecked.some(entry => entry.patientId === patient.id && !state.queueDone.includes(entry.id) && !state.queueCancelled.includes(entry.id)) || state.consults.some(consult => consult.patientId === patient.id && !consult.finishedAt))) return { ...state, toast: { id: ++toastSeq, text: "Archivage impossible : un passage ou une consultation est en cours." } };
      return { ...state, patients: state.patients.map(item => item.id === patient.id ? { ...item, archived: action.archived } : item), toast: { id: ++toastSeq, text: action.archived ? "Dossier archivé dans cette session. Aucun rendez-vous existant n’a été supprimé." : "Dossier réactivé dans cette session." } };
    }
    case "addPatient": {
      const actor = state.members.find(
        (member) => member.id === state.signedInId,
      );
      if (
        !state.patientDialogOpen ||
        !actor ||
        !permissionsOf(actor).includes("patients.register") ||
        !action.patient.name.trim() ||
        !action.patient.born ||
        !isPatientSex(action.patient.sex) ||
        (action.patient.practiceRelationship !== undefined && !["new", "known"].includes(action.patient.practiceRelationship)) ||
        (action.patient.blood && !["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].includes(action.patient.blood)) ||
        (action.patient.doctorId && !state.members.some(member => member.id === action.patient.doctorId && member.role === "doctor" && !member.archived)) ||
        (action.patient.contactPreference &&
          action.patient.contactPreference.recordedById !== actor.id)
      )
        return state;
      const requestedFollowUps = action.patient.followUps ?? (action.patient.condition.trim() && action.patient.condition.trim() !== "Non renseigné" ? [action.patient.condition.trim()] : []);
      const allowed = new Set(patientFollowUpOptions().map(item => item.id));
      const followUps = permissionsOf(actor).includes("records.edit") && Array.isArray(requestedFollowUps) ? [...new Set(requestedFollowUps.filter((item): item is string => typeof item === "string" && allowed.has(item)))] : [];
      const condition = followUps[0] ?? "Non renseigné";
      const patient: Patient = {
        ...action.patient,
        condition,
        followUps,
        id: nextPatientId(state.patients),
        mrn: nextMrn(state.patients),
      };
      return {
        ...state,
        patients: [patient, ...state.patients],
        patientDialogOpen: false,
        patientQuery: "",
        patientPage: 1,
        toast: {
          id: ++toastSeq,
          text: `Dossier patient créé : ${patient.name} · ${patient.mrn}`,
        },
      };
    }
    case "memberDialog":
      return { ...state, memberDialogOpen: action.open };
    case "memberRole":
      return { ...state, memberRole: action.role };
    case "addMember": {
      /* recruiting is the principal doctor's call, checked here as well as on the button */
      const actor = state.members.find((m) => m.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("team.manage"))
        return {
          ...state,
          memberDialogOpen: false,
          toast: {
            id: ++toastSeq,
            text: "Seul le médecin responsable peut ajouter des membres.",
          },
        };
      const email = action.member.email.trim();
      const phoneDigits = action.member.phone.replace(/\D/g, "");
      if (action.member.name.trim().length < 2 || action.member.unit.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || phoneDigits.length < 7 || phoneDigits.length > 15 || state.members.some(member => member.email.trim().toLowerCase() === email.toLowerCase())) return { ...state, toast: { id: ++toastSeq, text: "Vérifiez les coordonnées et l’unicité de l’adresse e-mail." } };
      if (action.member.role === "doctor" && !action.member.ordre?.trim()) return { ...state, toast: { id: ++toastSeq, text: "Le numéro d’ordre du médecin est obligatoire." } };
      const replacementForDoctorId = action.member.role === "doctor" ? action.member.replacementForDoctorId?.trim() || undefined : undefined;
      if (replacementForDoctorId && !state.members.some(member => member.id === replacementForDoctorId && member.role === "doctor" && !member.archived)) return { ...state, toast: { id: ++toastSeq, text: "Le médecin remplacé doit être un médecin actif de l’équipe." } };
      const member: Member = { ...action.member, principal: false, permissions: undefined, replacementForDoctorId, ordre: action.member.role === "doctor" ? action.member.ordre?.trim().slice(0, 60) : undefined, id: `m-${++memberSeq}` };
      return {
        ...state,
        members: [...state.members, member],
        demoPasswords: action.demoPassword ? { ...state.demoPasswords, [member.id]: action.demoPassword } : state.demoPasswords,
        memberDialogOpen: false,
        memberRole: "all",
        toast: {
          id: ++toastSeq,
          text: `${memberDisplayName(member, state.signedInId)} rejoint l’équipe · ${member.unit}`,
        },
      };
    }
    case "demoPasswordUpdate": {
      const member = state.members.find(item => item.id === state.signedInId);
      if (!member || member.archived || member.id !== action.id || state.profileId !== member.id) return state;
      if (!/^[0-9a-f]{32}$/.test(action.demoPassword.salt) || !/^[0-9a-f]{64}$/.test(action.demoPassword.digest)) return state;
      return { ...state, demoPasswords: { ...state.demoPasswords, [member.id]: action.demoPassword }, toast: {id: ++toastSeq, text: "Mot de passe fictif modifié pour cette session. Aucune connexion réelle n’est activée."} };
    }
    case "memberPhoto": {
      const member = state.members.find((m) => m.id === action.id);
      const actor = state.members.find((m) => m.id === state.signedInId);
      // Simulation : seul le titulaire, depuis son propre profil, peut gérer sa photo.
      if (!member || !actor || actor.archived || actor.id !== action.id || state.profileId !== actor.id) return state;
      if (action.photo !== undefined && (!action.photo.startsWith("data:image/jpeg;base64,") || action.photo.length > 500000)) return state;
      return {
        ...state,
        members: state.members.map((m) =>
          m.id === action.id ? { ...m, photo: action.photo } : m,
        ),
        toast: {
          id: ++toastSeq,
          text: action.photo
            ? `Photo de ${memberDisplayName(member, state.signedInId)} enregistrée pour cette session`
            : `Photo de ${memberDisplayName(member, state.signedInId)} retirée`,
        },
      };
    }
    case "memberStatus": {
      const actor = state.members.find((m) => m.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("team.manage"))
        return {
          ...state,
          toast: {
            id: ++toastSeq,
            text: "Seul le médecin responsable peut modifier les statuts.",
          },
        };
      const member = state.members.find((m) => m.id === action.id);
      if (!member || member.status === action.status) return state;
      return {
        ...state,
        members: state.members.map((m) =>
          m.id === action.id ? { ...m, status: action.status } : m,
        ),
        toast: {
          id: ++toastSeq,
          text: `Statut de ${memberDisplayName(member, state.signedInId)} · ${MEMBER_STATUS_LABEL[action.status]}`,
        },
      };
    }
    case "removeMember": {
      const actor = state.members.find((m) => m.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("team.manage"))
        return {
          ...state,
          toast: {
            id: ++toastSeq,
            text: "Seul le médecin responsable peut retirer des membres.",
          },
        };
      const member = state.members.find((m) => m.id === action.id);
      if (!member) return state;
      if (member.principal)
        return {
          ...state,
          toast: {
            id: ++toastSeq,
            text: "Le médecin responsable ne peut pas être retiré du cabinet.",
          },
        };
      if (member.id === state.signedInId)
        return {
          ...state,
          toast: {
            id: ++toastSeq,
            text: "Vous ne pouvez pas retirer votre propre compte du cabinet.",
          },
        };
      return {
        ...state,
        members: state.members.map((m) => m.id === member.id ? { ...m, archived: true } : m),
        permissionsId: state.permissionsId === member.id ? null : state.permissionsId,
        profileId: state.profileId === member.id ? null : state.profileId,
        toast: { id: ++toastSeq, text: `${memberDisplayName(member, state.signedInId)} a été archivé. Son historique est conservé.` },
      };
    }
    case "restoreMember": {
      const actor = state.members.find((m) => m.id === state.signedInId);
      const member = state.members.find((m) => m.id === action.id);
      if (!actor || !permissionsOf(actor).includes("team.manage") || !member?.archived) return state;
      return { ...state, members: state.members.map((m) => m.id === member.id ? { ...m, archived: false } : m), toast: { id: ++toastSeq, text: `${memberDisplayName(member, state.signedInId)} a été réactivé.` } };
    }
    case "editMember": {
      const actor = state.members.find((m) => m.id === state.signedInId);
      const member = state.members.find((m) => m.id === action.id);
      const name = action.name.trim(), unit = action.unit.trim(), email = action.email.trim(), phone = action.phone.trim();
      if (member?.role === "doctor" && !action.ordre?.trim()) return { ...state, toast: { id: ++toastSeq, text: "Le numéro d’ordre du médecin est obligatoire." } };
      if (!actor || !permissionsOf(actor).includes("team.manage") || !member || name.length < 2 || unit.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || phone.replace(/\D/g, "").length < 7 || phone.replace(/\D/g, "").length > 15 || state.members.some((m) => m.id !== member.id && m.email.toLowerCase() === email.toLowerCase())) return { ...state, toast: { id: ++toastSeq, text: "Vérifiez les coordonnées et l’unicité de l’adresse e-mail." } };
      const replacementForDoctorId = member.role !== "doctor" ? undefined : action.replacementForDoctorId === undefined ? member.replacementForDoctorId : action.replacementForDoctorId.trim() || undefined;
      const replacement = replacementForDoctorId ? state.members.find(item => item.id === replacementForDoctorId) : undefined;
      if (replacementForDoctorId && (!replacement || replacement.role !== "doctor" || replacement.id === member.id || (replacement.archived && replacementForDoctorId !== member.replacementForDoctorId))) return { ...state, toast: { id: ++toastSeq, text: "Le médecin remplacé doit être un autre médecin actif de l’équipe." } };
      return { ...state, members: state.members.map((m) => m.id === member.id ? { ...m, name, unit, email, phone, replacementForDoctorId, ordre: m.role === "doctor" ? action.ordre?.trim().slice(0, 60) || undefined : undefined } : m), toast: { id: ++toastSeq, text: `Fiche de ${name} mise à jour.` } };
    }
    case "permissionsDialog": {
      /* the list opens for the responsible doctor only — enforced here, not just on the button */
      if (action.id) {
        const actor = state.members.find((m) => m.id === state.signedInId);
        if (!actor || !permissionsOf(actor).includes("team.manage"))
          return {
            ...state,
            toast: {
              id: ++toastSeq,
              text: "Seul le médecin responsable peut gérer les autorisations.",
            },
          };
      }
      return { ...state, permissionsId: action.id };
    }
    case "setPermissions": {
      const actor = state.members.find((m) => m.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("team.manage"))
        return {
          ...state,
          permissionsId: null,
          toast: {
            id: ++toastSeq,
            text: "Seul le médecin responsable peut modifier les autorisations.",
          },
        };
      const member = state.members.find((m) => m.id === action.id);
      /* a principal holds every permission by position: the list is shown, never written */
      if (member?.principal)
        return {
          ...state,
          permissionsId: null,
          toast: {
            id: ++toastSeq,
            text: `${memberDisplayName(member, state.signedInId)} est le médecin responsable — ses autorisations sont celles du cabinet.`,
          },
        };
      const allowedPermissions: PermissionId[] = [...new Set<PermissionId>(
        action.permissions.filter((id) =>
          (id !== "records.edit" || (member?.role === "doctor" && action.permissions.includes("records.view"))) &&
          (id !== "results.sign" || (member?.role === "doctor" && action.permissions.includes("results.view"))) &&
          (id !== "prescriptions.issue" || member?.role === "doctor") &&
          (id !== "billing.collect" || action.permissions.includes("billing.view")) &&
          (!id.startsWith("billing.expenses.") || member?.role === "doctor") &&
          (id !== "billing.expenses.create" || action.permissions.includes("billing.expenses.view")) &&
          (id !== "preconsult.take" || action.permissions.includes("preconsult.view")) &&
          ((id !== "team.view" && id !== "team.manage") || member?.principal),
        ),
      )];
      if (!member || member.archived) return state;
      const previous = permissionsOf(member);
      const granted = allowedPermissions.filter((id) => !previous.includes(id));
      const revoked = previous.filter((id) => !allowedPermissions.includes(id));
      const count = allowedPermissions.length;
      return {
        ...state,
        permissionLog: granted.length || revoked.length ? [{ actor: actor.name, memberId: member.id, at: action.at, granted, revoked }, ...state.permissionLog] : state.permissionLog,
        members: state.members.map((m) =>
          m.id === action.id ? { ...m, permissions: allowedPermissions } : m,
        ),
        permissionsId: null,
        toast: {
          id: ++toastSeq,
          text: member
            ? `${memberDisplayName(member, state.signedInId)} · ${count} autorisation${count === 1 ? "" : "s"} enregistrée${count === 1 ? "" : "s"}`
            : "Autorisations enregistrées",
        },
      };
    }
    case "labResultRecord": {
      const patient = state.patients.find(item => item.id === action.patientId && !item.archived);
      if (!actor || actor.role !== "doctor" || actor.archived || !permissionsOf(actor).includes("results.sign") || !permissionsOf(actor).includes("results.view") || !patient || state.recordId !== patient.id || !action.id.trim() || state.results.some(result => result.id === action.id) || !action.analytes.length || action.analytes.some(row => !row.label.trim() || !row.value.trim())) return state;
      const now = new Date();
      const result: Result = {
        id: action.id,
        patientId: patient.id,
        patient: patient.name,
        kind: "lab",
        title: "Résultats biologiques",
        date: localCalendarDay(now),
        time: now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
        status: "reviewed",
        access: "clinical",
        author: memberDisplayName(actor, state.signedInId),
        reviewedBy: actor.id,
        reviewedAt: now.toISOString(),
        values: action.analytes.map(row => ({ ...row, label: row.label.trim(), value: row.value.trim() })),
      };
      return { ...state, results: [result, ...state.results], toast: { id: ++toastSeq, text: `Résultats d’analyses validés · ${patient.name} (${action.analytes.length})` } };
    }
    case "resultReview": {
      const target = state.results.find((r) => r.id === action.id);
      if (!actor || actor.archived || !permissionsOf(actor).includes("results.sign") || !permissionsOf(actor).includes("results.view") || !target || target.kind !== "lab" || !action.analytes.length || action.analytes.some(row => !row.label.trim() || !row.value.trim())) return state;
      return {
        ...state,
        results: state.results.map((r) =>
          r.id === action.id
            ? { ...r, values: action.analytes.map(row => ({ ...row, label: row.label.trim(), value: row.value.trim() })), status: "reviewed", reviewedBy: actor.id, reviewedAt: new Date().toISOString() }
            : r,
        ),
        toast: {
          id: ++toastSeq,
          text: `Résultats d’analyses validés · ${target.patient} (${action.analytes.length})`,
        },
      };
    }
    case "reviewResult": {
      if (!actor || actor.archived || !permissionsOf(actor).includes("results.sign") || !permissionsOf(actor).includes("results.view")) return state;
      const target = state.results.find(result => result.id === action.id && result.status !== "reviewed" && !labResultsAwaited(result));
      if (!target) return state;
      return { ...state, results: state.results.map(result => result.id === target.id ? { ...result, status: "reviewed", reviewedBy: actor.id, reviewedAt: new Date().toISOString() } : result), toast: { id: ++toastSeq, text: "Document marqué comme consulté." } };
    }
    case "profile":
      if (action.id && (!actor || actor.archived || (actor.id !== action.id && !actor.principal) || !state.members.some(member => member.id === action.id && !member.archived))) return state;
      /* a profile from the header stands in for whatever is open, dossier included, and opens
         on the subject it was asked for — identity unless somebody sent it elsewhere */
      return {
        ...state,
        profileId: action.id,
        profileTab: action.tab ?? "identity",
      };
    /* the doctor's own lists: add, take away, or put back what the clinic started them with */
    case "listAdd": {
      const doctor = state.members.find(member => member.id === state.signedInId);
      const lists = state.doctorLists[action.doctorId] ?? { reasons: [], diagnoses: [], glossary: [] };
      const value = action.value.trim();
      if (!doctor || doctor.id !== action.doctorId || doctor.role !== "doctor" || doctor.archived || !value) return state;
      if (action.kind === "reasons" && !specialtyReasonOptions(doctor.unit, []).some(item => item.id === value)) return state;
      const current = lists[action.kind] ?? [];
      if (current.some((item) => item.toLowerCase() === value.toLowerCase()))
        return state;
      return {
        ...state,
        doctorLists: {
          ...state.doctorLists,
          [action.doctorId]: {
            ...lists,
            [action.kind]: [...current, value],
          },
        },
      };
    }
    case "listRemove": {
      const doctor = state.members.find(member => member.id === state.signedInId);
      const lists = state.doctorLists[action.doctorId];
      if (!doctor || doctor.id !== action.doctorId || doctor.role !== "doctor" || doctor.archived || !lists) return state;
      const current = lists[action.kind] ?? [];
      return {
        ...state,
        doctorLists: {
          ...state.doctorLists,
          [action.doctorId]: {
            ...lists,
            [action.kind]: current.filter((item) => item !== action.value),
          },
        },
      };
    }
    /* the modèles de prescription: written, rewritten and thrown away by their own doctor */
    case "examModelSave": {
      const { model } = action;
      const doctor = state.members.find(
        (member) => member.id === state.signedInId,
      );
      const existing = state.examModels.find((item) => item.id === model.id);
      const title = model.title.trim();
      const body = model.body.trim();
      if (
        !doctor ||
        doctor.role !== "doctor" ||
        model.doctorId !== doctor.id ||
        (existing && existing.doctorId !== doctor.id) ||
        !title ||
        !body ||
        title.length > 100 ||
        body.length > 5000 ||
        state.examModels.some(
          (item) =>
            item.doctorId === doctor.id &&
            item.id !== model.id &&
            item.title.toLocaleLowerCase() === title.toLocaleLowerCase(),
        )
      )
        return state;
      return {
        ...state,
        examModels: existing
          ? state.examModels.map((item) =>
              item.id === model.id ? { ...model, title, body } : item,
            )
          : [...state.examModels, { ...model, title, body }],
      };
    }
    case "examModelRemove": {
      const doctor = state.members.find(
        (member) => member.id === state.signedInId,
      );
      const model = state.examModels.find((item) => item.id === action.id);
      if (!doctor || doctor.role !== "doctor" || model?.doctorId !== doctor.id)
        return state;
      return {
        ...state,
        examModels: state.examModels.filter((item) => item.id !== action.id),
      };
    }
    case "templateSave": {
      const name = action.template.name.trim();
      const previous = state.templates.find(item => item.id === action.template.id);
      if (!name || (!DIAGNOSIS_CATALOG.some(item => item.id === action.template.diagnosis) && previous?.diagnosis !== action.template.diagnosis) || !templateLinesAllowed(previous?.lines ?? [], action.template.lines)) return state;
      const held = state.templates.find(
        (item) =>
          item.doctorId === action.template.doctorId &&
          item.name.toLowerCase() === name.toLowerCase() &&
          item.id !== action.template.id,
      );
      if (held) return state;
      const saved: PrescriptionTemplate = {
        ...action.template,
        name,
        lines: action.template.lines.filter(
          (line) => line.medicineId && line.posology.trim(),
        ),
      };
      const known = state.templates.some((item) => item.id === saved.id);
      return {
        ...state,
        templates: known
          ? state.templates.map((item) => (item.id === saved.id ? saved : item))
          : [...state.templates, saved],
        toast: {
          id: ++toastSeq,
          text: known
            ? `Modèle « ${saved.name} » enregistré`
            : `Modèle « ${saved.name} » créé · ${saved.lines.length} ${
                saved.lines.length === 1 ? "ligne" : "lignes"
              }`,
        },
      };
    }
    case "templateRemove": {
      const gone = state.templates.find((item) => item.id === action.id);
      if (!gone) return state;
      return {
        ...state,
        templates: state.templates.filter((item) => item.id !== action.id),
        toast: { id: ++toastSeq, text: `Modèle « ${gone.name} » supprimé` },
      };
    }
    case "labTemplateAdd": {
      const title = action.title.trim();
      if (!title || action.tests.length === 0) return state;
      const next: LabTemplate = {
        id: `lt-${++templateSeq}`,
        doctorId: action.doctorId,
        title,
        tests: action.tests,
      };
      return {
        ...state,
        labTemplates: [next, ...state.labTemplates],
        toast: { id: ++toastSeq, text: `Modèle d’analyses « ${title} » enregistré` },
      };
    }
    case "labTemplateRemove": {
      const gone = state.labTemplates.find((item) => item.id === action.id);
      if (!gone) return state;
      return {
        ...state,
        labTemplates: state.labTemplates.filter(
          (item) => item.id !== action.id,
        ),
        toast: { id: ++toastSeq, text: `Modèle d’analyses « ${gone.title} » supprimé` },
      };
    }
    case "templateDuplicate": {
      const source = state.templates.find((item) => item.id === action.id);
      if (!source) return state;
      const taken = new Set(
        state.templates
          .filter((item) => item.doctorId === source.doctorId)
          .map((item) => item.name.toLowerCase()),
      );
      let name = `${source.name} (copie)`;
      let n = 2;
      while (taken.has(name.toLowerCase()))
        name = `${source.name} (copie ${n++})`;
      const copy: PrescriptionTemplate = {
        ...source,
        id: `mt-${++templateSeq}-copy`,
        name,
        lines: source.lines.map((line) => ({ ...line })),
      };
      return {
        ...state,
        templates: [...state.templates, copy],
        toast: { id: ++toastSeq, text: `Modèle « ${name} » créé` },
      };
    }
    case "templatesReset":
      return {
        ...state,
        templates: [
          ...state.templates.filter(
            (item) => item.doctorId !== action.doctorId,
          ),
          ...PRESCRIPTION_TEMPLATES.filter(
            (item) => item.doctorId === action.doctorId,
          ),
        ],
      };
    case "listReset": {
      const doctor = state.members.find(member => member.id === state.signedInId);
      if (!doctor || doctor.id !== action.doctorId || doctor.role !== "doctor" || doctor.archived) return state;
      const base = DOCTOR_LISTS[action.doctorId] ?? { reasons: [], diagnoses: [], glossary: [] };
      return {
        ...state,
        doctorLists: { ...state.doctorLists, [action.doctorId]: { ...base, reasons: [], diagnoses: [] } },
      };
    }
    case "workday":
      if (!actor || actor.archived || !permissionsOf(actor).includes("settings.manage") || !state.hours.days[action.index]) return state;
      return {
        ...state,
        hours: {
          ...state.hours,
          days: state.hours.days.map((day, index) =>
            index === action.index ? { ...day, on: action.on } : day,
          ),
        },
      };
    /* one day's span: a clinic needs at least an hour between its doors */
    case "hours": {
      if (!actor || actor.archived || !permissionsOf(actor).includes("settings.manage")) return state;
      const day = state.hours.days[action.index];
      if (!day) return state;
      const open = action.open ?? day.open;
      const close = action.close ?? day.close;
      if (minutesOf(close) - minutesOf(open) < 60) return state;
      return {
        ...state,
        hours: {
          ...state.hours,
          days: state.hours.days.map((item, index) =>
            index === action.index ? { ...item, open, close } : item,
          ),
        },
      };
    }
    case "clinicReset":
      if (!actor || actor.archived || !permissionsOf(actor).includes("settings.manage")) return state;
      return { ...state, hours: CLINIC_HOURS };
    /* the length of one appointment: the agenda spaces with it and the board times patients out
       with it, so a 15-minute practice and a 30-minute one read differently everywhere */
    case "slotMinutes":
      if (!actor || actor.archived || !permissionsOf(actor).includes("settings.manage") || ![10, 15, 20, 30, 45, 60].includes(action.minutes)) return state;
      return { ...state, slotMinutes: action.minutes };
    /* one room per doctor: the board names it, the appointment sheet prints it */
    /* kept exactly as it is typed — trimming here would eat the space in "Room 1" — and read
       trimmed everywhere it is used; an empty field is a doctor without a room */
    case "room":
      if (!actor || actor.archived || !permissionsOf(actor).includes("settings.manage") || !state.members.some(member => member.id === action.doctorId && member.role === "doctor" && !member.archived) || roomNameError(action.room)) return state;
      if (roomOccupantOf(state, action.doctorId) && roomKey(state.rooms[action.doctorId]) !== roomKey(action.room)) return { ...state, toast: { id: ++toastSeq, text: "Impossible de modifier la salle de consultation d’un médecin tant qu’un patient y est pris en charge." } };
      return {
        ...state,
        rooms: { ...state.rooms, [action.doctorId]: action.room },
      };
    case "roomsReset":
      if (!actor || actor.archived || !permissionsOf(actor).includes("settings.manage")) return state;
      if (Object.keys(state.rooms).some(id => roomOccupantOf(state, id) && roomKey(state.rooms[id]) !== roomKey(DOCTOR_ROOMS[id]))) return { ...state, toast: { id: ++toastSeq, text: "Impossible de rétablir les salles de consultation pendant une prise en charge concernée." } };
      return { ...state, rooms: DOCTOR_ROOMS, toast: { id: ++toastSeq, text: "Les salles de consultation par défaut du cabinet ont été rétablies." } };
    case "preconsult":
      if (action.patient && (!actor || actor.archived || !state.patients.some(patient => patient.id === action.patient) || (!permissionsOf(actor).includes("preconsult.take") && !(permissionsOf(actor).includes("preconsult.view") && state.preconsults[action.patient])))) return state;
      return { ...state, preconsultId: action.patient };
    case "preconsultSave": {
      const patient = state.patients.find((p) => p.id === action.patientId);
      const by = state.members.find((m) => m.id === state.signedInId);
      if (
        !patient || patient.archived ||
        state.preconsultId !== patient.id ||
        !by || by.archived ||
        !permissionsOf(by).includes("preconsult.take") ||
        validateVitals(action.vitals) ||
        Number.isNaN(Date.parse(action.recordedAt))
      )
        return state;
      const previous = state.preconsults[patient.id];
      const at = new Date(action.recordedAt).toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      });
      const encounter = preconsultEncounter(state, patient.id);
      const sheet: PreConsultation = {
        patient: patient.name,
        patientId: patient.id,
        byId: by.id,
        at,
        recordedAt: action.recordedAt,
        vitals: { ...action.vitals },
        note: action.note.trim(),
        ...(encounter && action.reason !== undefined ? { reason: action.reason.trim().slice(0, 200), reasonPassageId: encounter.passageId, reasonSlotId: encounter.slotId, reasonDoctorId: encounter.doctorId, reasonDate: localAgendaStamp().slice(0, 10) } : {}),
      };
      return {
        ...state,
        preconsults: { ...state.preconsults, [patient.id]: sheet },
        preconsultHistory: previous
          ? {
              ...state.preconsultHistory,
              [patient.id]: [
                ...(state.preconsultHistory[patient.id] ?? []),
                previous,
              ],
            }
          : state.preconsultHistory,
        preconsultId: null,
        toast: {
          id: ++toastSeq,
          text: `Constantes enregistrées pour ${patient.name} durant cette session`,
        },
      };
    }
    case "walkIn": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      const patient = state.patients.find((item) => item.id === action.patientId);
      const doctor = state.members.find((member) => member.id === action.doctorId && member.role === "doctor" && !member.archived && member.status === "on-shift");
      if (!actor || !permissionsOf(actor).includes("waiting.call") || !permissionsOf(actor).includes("records.view") || !patient || !doctor || doctorUnavailable(state.doctorAbsences, doctor.id, localAgendaStamp().slice(0, 10), localAgendaStamp().slice(11), 1) || !Number.isFinite(action.at) || action.reason.trim().length > 200 || walkInPatientError(state, patient.id)) return state;
      return { ...state, queueNextNumber: state.queueNextNumber + 1, queueChecked: [...state.queueChecked, { id: `pass-${state.queueNextNumber}`, number: state.queueNextNumber, patient: patient.name, patientId: patient.id, doctorId: doctor.id, arrived: new Date(action.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), arrivedAt: action.at, walkIn: true, reason: action.reason.trim() }], toast: { id: ++toastSeq, text: `${patient.name} ajouté à la salle d’attente · sans rendez-vous · passage n° ${state.queueNextNumber}` } };
    }
    case "checkInAgenda": {
      const actor = state.members.find(m => m.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("waiting.call") || !permissionsOf(actor).includes("schedule.view") || !Number.isFinite(action.at)) return state;
      const problem = agendaCheckInError(state, action.slotId, action.patientId);
      if (problem) return { ...state, toast: { id: ++toastSeq, text: problem } };
      const booking = state.scheduleBookings.find(item => item.slotId === action.slotId && item.patientId === action.patientId)!;
      const patient = state.patients.find(item => item.id === action.patientId)!;
      return { ...state, queueNextNumber: state.queueNextNumber + 1, queueChecked: [...state.queueChecked, { id: `pass-${state.queueNextNumber}`, number: state.queueNextNumber, patient: patient.name, patientId: patient.id, doctorId: booking.doctorId, appointmentSlotId: booking.slotId, arrived: new Date(action.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), arrivedAt: action.at }], toast: { id: ++toastSeq, text: `${patient.name} enregistré à l’accueil · passage n° ${state.queueNextNumber}.` } };
    }
    // Historical name-only snapshot is not a source for today's check-ins.
    case "checkIn": return state;
    /* the desk calls a patient out of the waiting room: they leave the queue, and the badge that
       counted them drops with them */
    case "queueCall": {
      const actor = state.members.find(m => m.id === state.signedInId);
      const entry = state.queueChecked.find(item => item.id === action.passageId);
      const doctor = entry && state.members.find(m => m.id === entry.doctorId && m.role === "doctor");
      if (!actor || !permissionsOf(actor).includes("waiting.call") || !entry || !doctor || state.queueCalled.includes(entry.id) || state.queueDone.includes(entry.id) || state.queueCancelled.includes(entry.id) || doctor.status !== "on-shift" || doctor.archived || doctorUnavailable(state.doctorAbsences, doctor.id, localAgendaStamp().slice(0, 10), localAgendaStamp().slice(11), 1) || (actor.role === "doctor" && actor.id !== doctor.id) || sharedRoomOccupantOf(state, doctor.id)) return state;
      return { ...state, queueCalled: [...state.queueCalled, entry.id], queueRoomArrived: state.queueRoomArrived.filter(id => id !== entry.id), queueChecked: state.queueChecked.map(item => item.id === entry.id ? { ...item, calledById: actor.id, calledAt: action.at && Number.isFinite(Date.parse(action.at)) ? action.at : undefined } : item) };
    }
    case "queueConfirmRoomArrival":
    case "queueConfirmRoomArrivalOpenRecord": {
      const entry = state.queueChecked.find(item => item.id === action.passageId);
      if (!actor || actor.archived || actor.role !== "doctor" || !permissionsOf(actor).includes("waiting.call") || !permissionsOf(actor).includes("records.view") || !entry || entry.doctorId !== actor.id || !state.queueCalled.includes(entry.id) || state.queueRoomArrived.includes(entry.id) || state.queueDone.includes(entry.id) || state.queueCancelled.includes(entry.id) || state.consults.some(item => item.waitingPassageId === entry.id || (item.patientId === entry.patientId && !item.finishedAt))) return state;
      if (action.type === "queueConfirmRoomArrivalOpenRecord" && (state.consultId || !state.patients.some(patient => patient.id === entry.patientId))) return state;
      const confirmed = { ...state, queueRoomArrived: [...state.queueRoomArrived, entry.id], toast: { id: ++toastSeq, text: "Arrivée en salle de consultation confirmée pour cette session." } };
      if (action.type === "queueConfirmRoomArrival") return confirmed;
      const index = dashboard.nav.findIndex(item => item.label === "My patients");
      return { ...confirmed, navIndex: index < 0 ? state.navIndex : index, recordId: entry.patientId, profileId: null, consultId: null, treatmentId: null, historyPatientId: null, preconsultId: null, appointmentPatientId: null };

    }
    case "queueReturn": {
      const actor = state.members.find(m => m.id === state.signedInId);
      const entry = state.queueChecked.find(item => item.id === action.passageId);
      if (!actor || !permissionsOf(actor).includes("waiting.call") || !entry || !state.queueCalled.includes(entry.id) || state.queueDone.includes(entry.id) || state.queueCancelled.includes(entry.id) || (actor.role === "doctor" && actor.id !== entry.doctorId) || state.consults.some(consult => consult.waitingPassageId === entry.id || (consult.patientId === entry.patientId && !consult.finishedAt))) return state;
      return { ...state, queueCalled: state.queueCalled.filter(id => id !== entry.id), queueRoomArrived: state.queueRoomArrived.filter(id => id !== entry.id), toast: { id: ++toastSeq, text: `Passage n° ${entry.number} remis en attente dans cette session.` } };
    }
    case "queueRemove": {
      const actor = state.members.find(m => m.id === state.signedInId);
      const entry = state.queueChecked.find(item => item.id === action.passageId);
      if (!actor || !permissionsOf(actor).includes("waiting.call") || !entry || state.queueCalled.includes(entry.id) || state.queueDone.includes(entry.id) || state.queueCancelled.includes(entry.id) || state.consults.some(consult => consult.patientId === entry.patientId && !consult.finishedAt) || (actor.role === "doctor" && actor.id !== entry.doctorId)) return state;
      return { ...state, queueCancelled: [...state.queueCancelled, entry.id], toast: { id: ++toastSeq, text: "Arrivée retirée de la file pour cette session. Le rendez-vous éventuel reste dans l’Agenda." } };
    }
    /* the board starts the morning over: everyone checked in is back in the queue */
    case "queueReset": {
      const actor = state.members.find((m) => m.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("waiting.call")) return state;
      if (state.queueChecked.some(entry => !state.queueDone.includes(entry.id) && !state.queueCancelled.includes(entry.id)) || state.consults.some(consult => !consult.finishedAt)) return { ...state, toast: { id: ++toastSeq, text: "Réinitialisation impossible : un passage ou une consultation est en cours." } };
      return {
        ...state,
        queueCalled: [],
        queueRoomArrived: [],
        queueChecked: [],
        queueDone: [],
        queueCancelled: [],
              toast: {
          id: ++toastSeq,
          text: "Les arrivées et appels ont été réinitialisés ; les rendez-vous restent dans l’Agenda.",
        },
      };
    }
    /* the doctor is done with whoever is in their room: the door is open for the next one */
    case "roomFree": {
      const actor = state.members.find((m) => m.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("waiting.call") || (actor.role === "doctor" && actor.id !== action.doctorId)) return state;
      const occupant = roomOccupantOf(state, action.doctorId);
      const here = state.rooms[action.doctorId]?.trim() || "La salle de consultation";
      if (!occupant)
        return {
          ...state,
          toast: { id: ++toastSeq, text: `${here} est déjà libre.` },
        };
      if (occupant.source === "consultation") {
        const doctor = state.members.find((m) => m.id === action.doctorId);
        return {
          ...state,
          toast: {
            id: ++toastSeq,
            text: `${occupant.name} est toujours en consultation avec ${doctor ? memberDisplayName(doctor, state.signedInId) : "le médecin"} — terminez la consultation pour libérer ${here}.`,
          },
        };
      }
      return { ...state, toast: { id: ++toastSeq, text: "Le patient a été appelé mais aucune consultation n’est terminée. Remettez-le en attente si nécessaire, ou démarrez puis terminez la consultation." } };
    }
    case "toast":
      return { ...state, toast: { id: ++toastSeq, text: action.text, persistent: action.persistent, title: action.title, details: action.details } };
    case "clearToast":
      return action.id !== undefined && state.toast?.id !== action.id ? state : { ...state, toast: null };
    default:
      return state;
  }
}

type DashboardApi = {
  state: State;
  dispatch: React.Dispatch<Action>;
  setTreatmentLeaveGuard: (guard: ((proceed: () => void) => boolean) | null) => void;
  setPreconsultLeaveGuard: (guard: ((proceed: () => void) => boolean) | null) => void;
  setProfileLeaveGuard: (guard: ((proceed: () => void) => boolean) | null) => void;
  setSettingsLeaveGuard: (guard: ((proceed: () => void) => boolean) | null) => void;
  unreadCount: number;
  /** patients of the panel matching the panel search, newest first */
  patients: Patient[];
  /** every patient, regardless of the search */
  patientsTotal: number;
  /** the patient whose record is open */
  recordPatient: Patient | null;
  /** the member whose permissions are open */
  permissionMember: Member | null;
  /** the constants taken this morning for a patient, if the nurse has been to see them */
  preconsultOf: (patient: string) => PreConsultation | undefined;
  /** the reading of those constants: every field, how many left their range, and the worst */
  preconsultRead: (preconsult: PreConsultation) => {
    readings: Record<VitalKey, VitalReading>;
    out: VitalKey[];
    worst: VitalLevel;
    referenceAvailable: boolean;
  };
  /** the member who took them, for the line under the sheet */
  preconsultTaker: (preconsult: PreConsultation) => Member | undefined;
  /** the panel patient behind a name, for the screens that only hold names */
  patientNamed: (name: string) => Patient | undefined;
  /** members of the clinic, filtered by role */
  members: Member[];
  /** patients checked in and not called yet — the number the Waiting tab carries */
  waitingCount: number;
  /** the member signed in — the whole app is drawn for them */
  me: Member;
  /** what that member may do, from their own list or their role's */
  can: (permission: PermissionId) => boolean;
  /** every section the header shows for them, in the nav's order */
  sections: typeof dashboard.nav;
  /** who a doctor's room is with right now — null when the door is open */
  roomWith: (doctorId: string) => RoomOccupant | null;
};

const DashboardContext = createContext<DashboardApi | null>(null);

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [state, rawDispatch] = useReducer(reducer, initialState);
  useEffect(() => {
    const seed = () => { const now = new Date(); rawDispatch({ type: "seedDemoDay", date: localAgendaStamp(now).slice(0, 10), at: now.toISOString() }); };
    seed();
    const timer = window.setInterval(seed, 30000);
    return () => window.clearInterval(timer);
  }, []);
  const treatmentLeaveGuard = useRef<((proceed: () => void) => boolean) | null>(null);
  const setTreatmentLeaveGuard = useCallback((guard: ((proceed: () => void) => boolean) | null) => { treatmentLeaveGuard.current = guard; }, []);
  const preconsultLeaveGuard = useRef<((proceed: () => void) => boolean) | null>(null);
  const profileLeaveGuard = useRef<((proceed: () => void) => boolean) | null>(null);
  const setProfileLeaveGuard = useCallback((guard: ((proceed: () => void) => boolean) | null) => { profileLeaveGuard.current = guard; }, []);
  const settingsLeaveGuard = useRef<((proceed: () => void) => boolean) | null>(null);
  const setSettingsLeaveGuard = useCallback((guard: ((proceed: () => void) => boolean) | null) => { settingsLeaveGuard.current = guard; }, []);
  const currentState = useRef(state);
  currentState.current = state;
  const setPreconsultLeaveGuard = useCallback(
    (guard: ((proceed: () => void) => boolean) | null) => {
      preconsultLeaveGuard.current = guard;
    },
    [],
  );
  const dispatch = useCallback((action: Action) => {
    const leaves = [
      "nav",
      "switchDemoUser",
      "record",
      "openPatientSearch",
      "queueConfirmRoomArrivalOpenRecord",
      "history",
      "preconsult",
      "startConsult",
      "profile",
      "startPatientAppointment",
    ].includes(action.type) || (action.type === "treatment" && action.id !== currentState.current.treatmentId);
    // Capture the timestamp outside the reducer, once for the accepted user action.
    const stampedAction = action.type === "scheduleBookings" || action.type === "bookRecordAppointment" || action.type === "queueCall" || action.type === "updatePatientDetails" || action.type === "patientArchive" || action.type === "expenseAdd" ? { ...action, at: new Date().toISOString() } : action;
    const proceed = () => rawDispatch(stampedAction);
    const afterTreatment = () => {
      if (leaves && currentState.current.treatmentId && treatmentLeaveGuard.current && !treatmentLeaveGuard.current(proceed)) return;
      proceed();
    };
    const afterProfile = () => {
      if (leaves && preconsultLeaveGuard.current && !preconsultLeaveGuard.current(afterTreatment)) return;
      afterTreatment();
    };
    const afterSettings = () => {
      if (leaves && profileLeaveGuard.current && !profileLeaveGuard.current(afterProfile)) return;
      afterProfile();
    };
    if (leaves && !(action.type === "nav" && action.index === currentState.current.navIndex) && settingsLeaveGuard.current && !settingsLeaveGuard.current(afterSettings)) return;
    afterSettings();
  }, []);

  /* Le compte de démonstration du médecin responsable. */
  const me =
    state.members.find((member) => member.id === state.signedInId) ??
    state.members.find((member) => member.principal) ??
    state.members[0];

  const api: DashboardApi = {
    state,
    dispatch,
    setPreconsultLeaveGuard,
    setProfileLeaveGuard,
    setSettingsLeaveGuard,
    setTreatmentLeaveGuard,
    preconsultOf: (patientId: string) => state.preconsults[patientId],
    preconsultRead: (preconsult: PreConsultation) => tally(preconsult.vitals, adultReferenceEligible(state.patients.find(patient => patient.id === preconsult.patientId), recordedLocalDay(preconsult.recordedAt))),
    preconsultTaker: (preconsult: PreConsultation) =>
      state.members.find((member) => member.id === preconsult.byId),
    unreadCount: state.notifications.filter((n) => n.unread).length,
    patients: state.patients.filter((p) => {
      const normalizePatientSearch = (value: string) => value.trim().toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const q = normalizePatientSearch(state.patientQuery);
      if (!q) return true;
      return (
        normalizePatientSearch(p.name).includes(q) ||
        normalizePatientSearch(p.mrn).includes(q)
      );
    }),
    patientsTotal: state.patients.length,
    recordPatient: state.patients.find((p) => p.id === state.recordId) ?? null,
    permissionMember:
      state.members.find((m) => m.id === state.permissionsId) ?? null,
    patientNamed: (name: string) =>
      state.patients.find(
        (p) => p.name.toLowerCase() === name.trim().toLowerCase(),
      ),
    members:
      state.members.filter((m) => !m.archived && (state.memberRole === "all" || m.role === state.memberRole)),
    me,
    can: (permission: PermissionId) => permissionsOf(me).includes(permission),
    sections: dashboard.nav.filter(item => navItemAllowed(item, me)),
    waitingCount:
      state.queueChecked.filter(
        (entry) =>
          !state.queueCalled.includes(entry.id) &&
          !state.queueDone.includes(entry.id) && !state.queueCancelled.includes(entry.id),
      ).length,
    roomWith: (doctorId: string) => roomOccupantOf(state, doctorId),
  };

  return (
    <DashboardContext.Provider value={api}>
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard(): DashboardApi {
  const api = useContext(DashboardContext);
  if (!api)
    throw new Error("useDashboard must be used inside <DashboardProvider>");
  return api;
}
