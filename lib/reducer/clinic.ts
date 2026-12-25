import type { Action, State } from "../dashboard-model";
import type { ReducerContext } from "./context";
import { nextToastId, nextTemplateId, makeInvoicePayment } from "./sequence";
import {
  cleanExpenseTitle,
  expenseErrors,
  expenseTimestampValid,
  expenseValid,
  nextExpenseId,
  Expense,
} from "@/lib/expenses";
import { cabinetPatch, roomNameError } from "@/lib/cabinet-settings";
import { templateLinesAllowed } from "@/lib/active-medicine-policy";
import { DIAGNOSIS_CATALOG, specialtyReasonOptions } from "@/lib/clinical-catalog";
import { isAppointmentPriority, isAppointmentType, AppointmentBooking } from "@/lib/appointment-type";
import { absenceError, absencesOverlap, doctorUnavailable } from "../doctor-absence";
import { memberDisplayName, memberFullName } from "../member-display";
import { doctorSchedule, generateAgendaSlots, resolveAgendaSlot } from "../agenda-slots";
import { localAgendaStamp, nextAppointmentLabel, recordSlotAvailable } from "../record-appointment";
import { availabilityError } from "../doctor-availability";
import {
  CLINIC_HOURS,
  DOCTOR_LISTS,
  DOCTOR_ROOMS,
  dashboard,
  minutesOf,
  permissionsOf,
  PRESCRIPTION_TEMPLATES,
  LabTemplate,
  owedOf,
  Patient,
  Invoice,
  invoicePayments,
  paidOf,
  PreConsultation,
  PrescriptionTemplate,
} from "../mock-data";
import { money } from "../format";
import { VITAL_FIELDS, validateVitals } from "../vitals";
import {
  agendaCheckInError,
  preconsultEncounter,
  roomKey,
  roomOccupantOf,
  sharedRoomOccupantOf,
  walkInPatientError,
} from "../dashboard-selectors";

/** Tranche « clinic » du réducteur : renvoie null quand l’action ne la concerne pas. */
export function clinicReducer(ctx: ReducerContext, action: Action): State | null {
  const state = ctx.state;
  const actor = ctx.actor;
  switch (action.type) {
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
            id: nextToastId(),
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
          id: nextToastId(),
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
      if (changedCheckedIn) return { ...state, toast: { id: nextToastId(), text: "Arrivée déjà enregistrée : ce rendez-vous ne peut plus être modifié dans cette session." } };
      const changedPast = state.scheduleBookings.some(old => {
        const slot = resolveAgendaSlot(old.slotId);
        if (!slot || `${slot.date} ${slot.time}` >= stamp) return false;
        const unchanged = action.bookings.find(item => sameBusiness(old, item));
        return !unchanged || (source === old.slotId && action.tracking?.toSlotId !== old.slotId);
      });
      if (changedPast) return { ...state, toast: { id: nextToastId(), text: "Un rendez-vous passé est conservé en lecture seule." } };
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
      })) return { ...state, toast: { id: nextToastId(), text: "Créneau indisponible : vérifiez les horaires et les conflits du patient ou du médecin." } };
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
    case "doctorAbsenceAdd": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const absence = action.absence;
      if (!actor || actor.role !== "doctor" || actor.archived || actor.id !== absence.doctorId || !permissionsOf(actor).includes("schedule.view") || absence.status !== "active" || absenceError(absence) || absence.startDate < localAgendaStamp().slice(0, 10) || state.doctorAbsences.some(item => item.id === absence.id || absencesOverlap(item, absence))) return state;
      return { ...state, doctorAbsences: [...state.doctorAbsences, { ...absence }], toast: { id: nextToastId(), text: "Indisponibilité enregistrée pour cette session. Les rendez-vous existants sont conservés." } };
    }
    case "doctorAbsenceCancel": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const absence = state.doctorAbsences.find(item => item.id === action.id);
      if (!actor || actor.role !== "doctor" || actor.archived || !absence || absence.doctorId !== actor.id || absence.status !== "active") return state;
      return { ...state, doctorAbsences: state.doctorAbsences.map(item => item.id === absence.id ? { ...item, status: "cancelled" } : item), toast: { id: nextToastId(), text: "Indisponibilité annulée pour cette session." } };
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
      const current = state.doctorPrescriptionPatientFields[actor.id] ?? {sex: true, address: true, weight: true};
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
      return { ...state, medicalActs: existing ? state.medicalActs.map(item => item.id === act.id ? saved : item) : [...state.medicalActs, saved], toast: { id: nextToastId(), text: existing ? "Acte et tarif mis à jour pour cette session." : "Acte ajouté pour cette session." } };
    }
    case "medicalActRemove": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const act = state.medicalActs.find(item => item.id === action.id && item.doctorId === action.doctorId);
      if (!actor || actor.role !== "doctor" || actor.archived || actor.id !== action.doctorId || !act) return state;
      return { ...state, medicalActs: state.medicalActs.filter(item => item.id !== act.id), toast: { id: nextToastId(), text: "Acte retiré du catalogue pour cette session. Les factures existantes sont inchangées." } };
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
          if (!act || ids.has(line.actId) || !Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 99 || line.unitPrice !== act.price || line.name !== act.name) return { ...state, toast: { id: nextToastId(), text: "Le catalogue ou les tarifs ont changé. Vérifiez les actes avant de facturer." } };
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
      return { ...state, invoices: [...state.invoices, invoice], toast: { id: nextToastId(), text: `Facture ${invoice.number} créée${payment ? " et paiement de démonstration enregistré" : ""} pour ${patient.name} · session de démonstration` } };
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
      return { ...state, expenses: [expense, ...state.expenses], toast: { id: nextToastId(), text: `Dépense enregistrée : ${title} · ${money(expense.amount)}` } };
    }
    case "payInvoice": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      const invoice = state.invoices.find((item) => item.id === action.id);
      if (!actor || !permissionsOf(actor).includes("billing.view") || !permissionsOf(actor).includes("billing.collect") || !invoice || !Number.isSafeInteger(action.amount) || action.amount <= 0 || action.amount > owedOf(invoice) || !["cash", "card", "transfer"].includes(action.method) || !/^\d{4}-\d{2}-\d{2}$/.test(action.paidOn)) return state;
      const paid = paidOf(invoice) + action.amount;
      const previous = invoicePayments(invoice);
      const payment = makeInvoicePayment(invoice, previous, action.amount, action.method, action.paidOn);
      return { ...state, invoices: state.invoices.map((item) => item.id === invoice.id ? { ...item, paid, method: action.method, paidOn: action.paidOn, payments: [...previous, payment] } : item), toast: { id: nextToastId(), text: `Paiement de démonstration enregistré · ${invoice.number}` } };
    }
    case "cabinet": {
      if (!actor || actor.archived || !permissionsOf(actor).includes("settings.manage") || !action.patch || typeof action.patch !== "object" || Array.isArray(action.patch)) return state;
      const patch = cabinetPatch(action.patch);
      return patch && Object.keys(patch).length ? { ...state, cabinet: { ...state.cabinet, ...patch } } : state;
    }
    /* a diagnosis goes on once — pressing it again in the list takes it off */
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
          id: nextToastId(),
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
        toast: { id: nextToastId(), text: `Modèle « ${gone.name} » supprimé` },
      };
    }
    case "labTemplateAdd": {
      const title = action.title.trim();
      if (!title || action.tests.length === 0) return state;
      const next: LabTemplate = {
        id: `lt-${nextTemplateId()}`,
        doctorId: action.doctorId,
        title,
        tests: action.tests,
      };
      return {
        ...state,
        labTemplates: [next, ...state.labTemplates],
        toast: { id: nextToastId(), text: `Modèle d’analyses « ${title} » enregistré` },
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
        toast: { id: nextToastId(), text: `Modèle d’analyses « ${gone.title} » supprimé` },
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
        id: `mt-${nextTemplateId()}-copy`,
        name,
        lines: source.lines.map((line) => ({ ...line })),
      };
      return {
        ...state,
        templates: [...state.templates, copy],
        toast: { id: nextToastId(), text: `Modèle « ${name} » créé` },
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
      if (roomOccupantOf(state, action.doctorId) && roomKey(state.rooms[action.doctorId]) !== roomKey(action.room)) return { ...state, toast: { id: nextToastId(), text: "Impossible de modifier la salle de consultation d’un médecin tant qu’un patient y est pris en charge." } };
      return {
        ...state,
        rooms: { ...state.rooms, [action.doctorId]: action.room },
      };
    case "roomsReset":
      if (!actor || actor.archived || !permissionsOf(actor).includes("settings.manage")) return state;
      if (Object.keys(state.rooms).some(id => roomOccupantOf(state, id) && roomKey(state.rooms[id]) !== roomKey(DOCTOR_ROOMS[id]))) return { ...state, toast: { id: nextToastId(), text: "Impossible de rétablir les salles de consultation pendant une prise en charge concernée." } };
      return { ...state, rooms: DOCTOR_ROOMS, toast: { id: nextToastId(), text: "Les salles de consultation par défaut du cabinet ont été rétablies." } };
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
          id: nextToastId(),
          text: `Constantes enregistrées pour ${patient.name} durant cette session`,
        },
      };
    }
    case "walkIn": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      const patient = state.patients.find((item) => item.id === action.patientId);
      const doctor = state.members.find((member) => member.id === action.doctorId && member.role === "doctor" && !member.archived && member.status === "on-shift");
      if (!actor || !permissionsOf(actor).includes("waiting.call") || !permissionsOf(actor).includes("records.view") || !patient || !doctor || doctorUnavailable(state.doctorAbsences, doctor.id, localAgendaStamp().slice(0, 10), localAgendaStamp().slice(11), 1) || !Number.isFinite(action.at) || action.reason.trim().length > 200 || walkInPatientError(state, patient.id)) return state;
      return { ...state, queueNextNumber: state.queueNextNumber + 1, queueChecked: [...state.queueChecked, { id: `pass-${state.queueNextNumber}`, number: state.queueNextNumber, patient: patient.name, patientId: patient.id, doctorId: doctor.id, arrived: new Date(action.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), arrivedAt: action.at, walkIn: true, reason: action.reason.trim() }], toast: { id: nextToastId(), text: `${patient.name} ajouté à la salle d’attente · sans rendez-vous · passage n° ${state.queueNextNumber}` } };
    }
    case "checkInAgenda": {
      const actor = state.members.find(m => m.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("waiting.call") || !permissionsOf(actor).includes("schedule.view") || !Number.isFinite(action.at)) return state;
      const problem = agendaCheckInError(state, action.slotId, action.patientId);
      if (problem) return { ...state, toast: { id: nextToastId(), text: problem } };
      const booking = state.scheduleBookings.find(item => item.slotId === action.slotId && item.patientId === action.patientId)!;
      const patient = state.patients.find(item => item.id === action.patientId)!;
      return { ...state, queueNextNumber: state.queueNextNumber + 1, queueChecked: [...state.queueChecked, { id: `pass-${state.queueNextNumber}`, number: state.queueNextNumber, patient: patient.name, patientId: patient.id, doctorId: booking.doctorId, appointmentSlotId: booking.slotId, arrived: new Date(action.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), arrivedAt: action.at }], toast: { id: nextToastId(), text: `${patient.name} enregistré à l’accueil · passage n° ${state.queueNextNumber}.` } };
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
      const confirmed = { ...state, queueRoomArrived: [...state.queueRoomArrived, entry.id], toast: { id: nextToastId(), text: "Patient en salle de consultation pour cette session." } };
      if (action.type === "queueConfirmRoomArrival") return confirmed;
      const index = dashboard.nav.findIndex(item => item.label === "My patients");
      return { ...confirmed, navIndex: index < 0 ? state.navIndex : index, recordId: entry.patientId, profileId: null, consultId: null, treatmentId: null, historyPatientId: null, preconsultId: null, appointmentPatientId: null };

    }
    case "queueReturn": {
      const actor = state.members.find(m => m.id === state.signedInId);
      const entry = state.queueChecked.find(item => item.id === action.passageId);
      if (!actor || !permissionsOf(actor).includes("waiting.call") || !entry || !state.queueCalled.includes(entry.id) || state.queueDone.includes(entry.id) || state.queueCancelled.includes(entry.id) || (actor.role === "doctor" && actor.id !== entry.doctorId) || state.consults.some(consult => consult.waitingPassageId === entry.id || (consult.patientId === entry.patientId && !consult.finishedAt))) return state;
      return { ...state, queueCalled: state.queueCalled.filter(id => id !== entry.id), queueRoomArrived: state.queueRoomArrived.filter(id => id !== entry.id), toast: { id: nextToastId(), text: `Passage n° ${entry.number} remis en attente dans cette session.` } };
    }
    case "queueRemove": {
      const actor = state.members.find(m => m.id === state.signedInId);
      const entry = state.queueChecked.find(item => item.id === action.passageId);
      if (!actor || !permissionsOf(actor).includes("waiting.call") || !entry || state.queueCalled.includes(entry.id) || state.queueDone.includes(entry.id) || state.queueCancelled.includes(entry.id) || state.consults.some(consult => consult.patientId === entry.patientId && !consult.finishedAt) || (actor.role === "doctor" && actor.id !== entry.doctorId)) return state;
      return { ...state, queueCancelled: [...state.queueCancelled, entry.id], toast: { id: nextToastId(), text: "Arrivée retirée de la file pour cette session. Le rendez-vous éventuel reste dans l’Agenda." } };
    }
    /* the board starts the morning over: everyone checked in is back in the queue */
    case "queueReset": {
      const actor = state.members.find((m) => m.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("waiting.call")) return state;
      if (state.queueChecked.some(entry => !state.queueDone.includes(entry.id) && !state.queueCancelled.includes(entry.id)) || state.consults.some(consult => !consult.finishedAt)) return { ...state, toast: { id: nextToastId(), text: "Réinitialisation impossible : un passage ou une consultation est en cours." } };
      return {
        ...state,
        queueCalled: [],
        queueRoomArrived: [],
        queueChecked: [],
        queueDone: [],
        queueCancelled: [],
              toast: {
          id: nextToastId(),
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
          toast: { id: nextToastId(), text: `${here} est déjà libre.` },
        };
      if (occupant.source === "consultation") {
        const doctor = state.members.find((m) => m.id === action.doctorId);
        return {
          ...state,
          toast: {
            id: nextToastId(),
            text: `${occupant.name} est toujours en consultation avec ${doctor ? memberDisplayName(doctor, state.signedInId) : "le médecin"} — terminez la consultation pour libérer ${here}.`,
          },
        };
      }
      return { ...state, toast: { id: nextToastId(), text: "Le patient a été appelé mais aucune consultation n’est terminée. Remettez-le en attente si nécessaire, ou démarrez puis terminez la consultation." } };
    }
    default:
      return null;
  }
}
