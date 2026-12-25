"use client";
import { personalMedicineName, personalMedicineValid } from "@/lib/personal-medicine";
import { CLINICAL_STATUSES, CLINICAL_STATUS_LABELS, clinicalStatusOf } from "@/lib/pathology-status";
import { ALLERGEN_CATALOG, allergenNamesMatch } from "@/lib/allergen-catalog";
import { normalizeSearchTerm } from "@/lib/search-normalization";
import {
  cleanExpenseTitle,
  expenseErrors,
  expenseTimestampValid,
  expenseValid,
  nextExpenseId,
  type Expense,
} from "@/lib/expenses";
import { cabinetPatch, roomNameError } from "@/lib/cabinet-settings";
import { PRESCRIPTION_IMAGE_DEFAULTS, prescriptionImageSourceValid } from "@/lib/prescription-images";
import { PRESCRIPTION_SERIAL_MAX, nextPrescriptionSerial } from "@/lib/prescription-sequence";
import {
  isActiveFileMedicine,
  prescriptionLinesAllowed,
  templateLinesAllowed,
} from "@/lib/active-medicine-policy";
import { patientFollowUps, patientFollowUpLabel } from "@/lib/patient-followups";
import { DIAGNOSIS_CATALOG, specialtyReasonOptions, patientFollowUpOptions } from "@/lib/clinical-catalog";

import { isAppointmentPriority, isAppointmentType, type AppointmentBooking } from "@/lib/appointment-type";

import { absenceError, absencesOverlap, doctorUnavailable } from "./doctor-absence";
import { memberDisplayName, memberFullName } from "./member-display";
import { isPatientSex } from "./patient-sex";
import { ageAt, localCalendarDay, adultReferenceEligible, recordedLocalDay } from "./patient-age";
import { doctorSchedule, generateAgendaSlots, resolveAgendaSlot } from "./agenda-slots";
import { localAgendaStamp, nextAppointmentLabel, recordSlotAvailable } from "./record-appointment";
import { availabilityError } from "./doctor-availability";

import { createContext, useCallback, useContext, useEffect, useReducer, useRef } from "react";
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
  type Member,
  type Patient,
  type Invoice,
  type PaymentMethod,
  REVENUE_MODE,
  invoicePayments,
  paidOf,
  type InvoicePayment,
  type PermissionId,
  type PreConsultation,
  type ChronicEvent,
  type PrescriptionTemplate,
  type Vitals,
} from "./mock-data";

/* the visit's vitals are the clinic's data; they are re-exported here, where the state lives */
export type { Vitals };
import { money } from "./format";
import { NO_VITALS, VITAL_FIELDS, tally, validateVitals } from "./vitals";
import type { Action, DashboardApi, State } from "./dashboard-model";
import { reduceContext } from "./reducer/context";
import { clinicReducer } from "./reducer/clinic";
import { consultReducer } from "./reducer/consult";
import { patientsReducer } from "./reducer/patients";
import { shellReducer } from "./reducer/shell";
import { staffReducer } from "./reducer/staff";
import {
  agendaCheckInError,
  ALLERGEN_KIND,
  preconsultEncounter,
  CHRONIC_KIND,
  PATHOLOGY_KIND,
  roomKey,
  roomOccupantOf,
  sharedRoomOccupantOf,
  walkInPatientError,
} from "./dashboard-selectors";
import type { RoomOccupant } from "./dashboard-selectors";
import type { Consult } from "./dashboard-model";
import { OPENING_VITALS } from "./dashboard-model";
export type { Action, DashboardApi, State, ConsultTab, Consult, Medicine, MemberRoleFilter, PrescriptionSetup } from "./dashboard-model";
export { OPENING_VITALS } from "./dashboard-model";
export type { RoomOccupant } from "./dashboard-selectors";
export { preconsultHasEncounter, preconsultReasonFor, walkInPatientError, agendaCheckInError, roomOccupantOf, roomKey, sharedRoomOccupantOf, PATHOLOGY_KIND, ALLERGEN_KIND, CHRONIC_KIND } from "./dashboard-selectors";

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
  templates: PRESCRIPTION_TEMPLATES,
  labTemplates: LAB_TEMPLATES,
  toast: null,
};

export function reducer(state: State, action: Action): State {
  // L’accès aux données partagées et leur modification restent deux permissions distinctes.
  const actor = state.members.find((member) => member.id === state.signedInId);
  if (["consultFinish", "consultPatch", "diagnosis", "medAdd", "medRemove", "medMove", "medClear", "order"].includes(action.type) && (!actor || !permissionsOf(actor).includes("records.view") || !permissionsOf(actor).includes("records.edit"))) return state;
  // Chaque tranche ne répond qu’à ses propres actions et renvoie null sinon.
  const ctx = reduceContext(state);
  return (
    shellReducer(ctx, action) ??
    patientsReducer(ctx, action) ??
    consultReducer(ctx, action) ??
    staffReducer(ctx, action) ??
    clinicReducer(ctx, action) ??
    state
  );
}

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
