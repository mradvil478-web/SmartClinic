import type * as React from "react";
import type { AppointmentBooking, CancelledAppointment } from "./appointment-type";
import type { NavItem } from "./nav";
import type { DemoPassword } from "./demo-password";
import type { DoctorAbsence } from "./doctor-absence";
import type { DoctorAvailability } from "./doctor-availability";
import type { Expense, ExpenseInput } from "./expenses";
import type { GynecoObstetricEntry } from "./gyneco-obstetric";
import type {
  Allergen,
  ChronicEvent,
  ChronicTreatment,
  ClinicHours,
  DoctorListKind,
  DoctorLists,
  Invoice,
  LabTemplate,
  MedicalAct,
  Member,
  MemberRole,
  MemberStatus,
  Notification,
  Pathology,
  PathologyEvent,
  Patient,
  PaymentMethod,
  PermissionId,
  Practice,
  PreConsultation,
  PrescriptionTemplate,
  Result,
  Vitals,
} from "./mock-data";
import type { PersonalMedicine } from "./personal-medicine";
import type { VitalKey, VitalLevel, VitalReading } from "./vitals";

/* Modèle de l’interface : types d’état et d’actions, partagés par le reducer, les sélecteurs et l’écran. */

/* ------------------------------------------------------------------------------------------
   UI state of SmartClinic. Everything is client-side mock state: no API, no persistence.
-------------------------------------------------------------------------------------------- */

/** Qui occupe la salle d’un médecin : un patient appelé ou en consultation. */
export type RoomOccupant = {
  patientId?: string;
  passageId?: string;
  name: string;
  source: "waiting" | "consultation";
};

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
  templates: PrescriptionTemplate[];
  labTemplates: LabTemplate[];
  toast: { id: number; text: string; persistent?: boolean; title?: string; details?: string[] } | null;
};

export type Action =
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
  | { type: "consultPatch"; id: string; patch: Partial<Consult> }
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
  | { type: "listAdd"; doctorId: string; kind: DoctorListKind; value: string }
  | {
      type: "listRemove";
      doctorId: string;
      kind: DoctorListKind;
      value: string;
    }
  | { type: "listReset"; doctorId: string }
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

export type DashboardApi = {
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
  sections: NavItem[];
  /** who a doctor's room is with right now — null when the door is open */
  roomWith: (doctorId: string) => RoomOccupant | null;
};
