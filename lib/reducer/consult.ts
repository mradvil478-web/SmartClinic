import type { Action, State } from "../dashboard-model";
import type { ReducerContext } from "./context";
import { nextToastId, nextConsultId, nextMedId } from "./sequence";
import { personalMedicineName, personalMedicineValid } from "@/lib/personal-medicine";
import { prescriptionImageSourceValid } from "@/lib/prescription-images";
import { PRESCRIPTION_SERIAL_MAX, nextPrescriptionSerial } from "@/lib/prescription-sequence";
import { isActiveFileMedicine, prescriptionLinesAllowed } from "@/lib/active-medicine-policy";
import { DIAGNOSIS_CATALOG, specialtyReasonOptions } from "@/lib/clinical-catalog";
import { permissionsOf } from "../mock-data";
import { NO_VITALS } from "../vitals";
import { roomOccupantOf, sharedRoomOccupantOf } from "../dashboard-selectors";
import type { Consult } from "../dashboard-model";

/** Tranche « consult » du réducteur : renvoie null quand l’action ne la concerne pas. */
export function consultReducer(ctx: ReducerContext, action: Action): State | null {
  const state = ctx.state;
  const actor = ctx.actor;
  const editableConsult = ctx.editableConsult;
  const canPrescribe = ctx.canPrescribe;
  switch (action.type) {
    case "personalMedicineAdd": {
      if (!actor || actor.role !== "doctor" || actor.archived || !permissionsOf(actor).includes("prescriptions.issue") || action.medicine.doctorId !== actor.id || action.medicine.archived || !personalMedicineValid(action.medicine) || state.personalMedicines.some(item => item.id === action.medicine.id)) return state;
      if (action.replaces && !state.personalMedicines.some(item => item.id === action.replaces && item.doctorId === actor.id && !item.archived)) return state;
      return { ...state, personalMedicines: [...state.personalMedicines.map(item => item.id === action.replaces ? { ...item, archived: true } : item), action.medicine] };
    }
    case "personalMedicineArchive": {
      if (!actor || actor.role !== "doctor" || actor.archived || !permissionsOf(actor).includes("prescriptions.issue")) return state;
      return { ...state, personalMedicines: state.personalMedicines.map(item => item.id === action.id && item.doctorId === actor.id ? { ...item, archived: true } : item) };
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
      if (calledPassage && !state.queueRoomArrived.includes(calledPassage.id)) return { ...state, toast: { id: nextToastId(), text: "Confirmez d’abord l’arrivée du patient en salle de consultation." } };
      const occupying = sharedRoomOccupantOf(state, doctor.id);
      if (occupying && !(occupying.source === "waiting" && occupying.patientId === patient.id && roomOccupantOf(state, doctor.id)?.passageId === occupying.passageId)) return { ...state, toast: { id: nextToastId(), text: "Impossible de démarrer : médecin indisponible ou salle de consultation partagée occupée." } };

      const preconsult = permissionsOf(actor).includes("preconsult.view") ? state.preconsults[patient.id] : undefined;
      const vitalsByMember = preconsult
        ? state.members.find((member) => member.id === preconsult.byId)
        : undefined;
      const consult: Consult = {
        id: `consult-${nextConsultId()}`,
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
      return {...state, consults:state.consults.map(item => item.id === visit.id ? {...item, suspendedAtMs:action.atMs} : item), consultId:null, toast:{id:nextToastId(),text:"Consultation en attente · salle de consultation libérée · données de session conservées"}};
    }
    case "consultResume": {
      const visit = state.consults.find(item => item.id === action.id);
      if (!actor || actor.role !== "doctor" || actor.archived || (!permissionsOf(actor).includes("records.edit") || !permissionsOf(actor).includes("records.view")) || !visit || visit.doctorId !== actor.id || state.consultId !== visit.id || visit.finishedAt || visit.suspendedAtMs === undefined || !Number.isFinite(action.atMs) || action.atMs < visit.suspendedAtMs) return state;
      if (sharedRoomOccupantOf(state, actor.id)) return {...state, toast:{id:nextToastId(),text:"Reprise en salle de consultation impossible : médecin indisponible ou salle de consultation partagée occupée."}};
      const suspendedTotalMs = (visit.suspendedTotalMs ?? 0) + (action.atMs - visit.suspendedAtMs);
      return {...state, consults:state.consults.map(item => item.id === visit.id ? {...item,suspendedAtMs:undefined,suspendedTotalMs} : item), toast:{id:nextToastId(),text:"Consultation reprise en salle de consultation"}};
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
      return { ...state, consults: state.consults.map((item) => item.id === consult.id ? { ...item, reason } : item), toast: { id: nextToastId(), text: "Motif de consultation mis à jour." } };
    }
    case "consultPatch": {
      // Ne pas contourner les validations des résultats ni les mutations dédiées via un patch générique.
      const target = editableConsult(action.id);
      if (!target) return state;
      const { id: _id, patientId: _patient, doctorId: _doctor, reason: _reason, serial: _serial, meds: _meds, diagnoses: _diagnoses, tests, imaging: _imaging, prescriptionInstructions: _instructions, suspendedAtMs: _suspended, suspendedTotalMs: _total, finishedAt: _finished, endedAtMs: _ended, startedAtMs: _started, waitingPassageId: _passage, ...patch } = action.patch as Partial<Consult>;
      if (tests && (tests.length !== target.tests.length || new Set(tests).size !== tests.length || tests.some(test => !target.tests.includes(test)))) return state;
      return { ...state, consults: state.consults.map(item => item.id === action.id ? { ...item, ...patch, ...(tests ? { tests } : {}) } : item) };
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
      if (consult.serial === undefined && action.lines.length && candidate === null) return { ...state, toast: { id: nextToastId(), text: "Aucun numéro d’ordonnance sûr n’est disponible dans cette session." } };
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
      if (target.serial === undefined && candidate === null) return { ...state, toast: { id: nextToastId(), text: "Aucun numéro d’ordonnance sûr n’est disponible dans cette session." } };
      const med = { id: `med-${nextMedId()}`, ...action.med };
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
    default:
      return null;
  }
}
