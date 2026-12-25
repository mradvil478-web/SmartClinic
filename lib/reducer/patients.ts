import type { Action, State } from "../dashboard-model";
import type { ReducerContext } from "./context";
import { nextToastId, nextMrn, nextPatientId } from "./sequence";
import { personalMedicineName } from "@/lib/personal-medicine";
import { CLINICAL_STATUSES, CLINICAL_STATUS_LABELS, clinicalStatusOf } from "@/lib/pathology-status";
import { ALLERGEN_CATALOG, allergenNamesMatch } from "@/lib/allergen-catalog";
import { normalizeSearchTerm } from "@/lib/search-normalization";
import { isActiveFileMedicine } from "@/lib/active-medicine-policy";
import { patientFollowUps, patientFollowUpLabel } from "@/lib/patient-followups";
import { DIAGNOSIS_CATALOG, patientFollowUpOptions } from "@/lib/clinical-catalog";
import { isPatientSex } from "../patient-sex";
import { ageAt, localCalendarDay } from "../patient-age";
import {
  chronicLineKey,
  latestOf,
  fileOf,
  statusOf,
  permissionsOf,
  labResultsAwaited,
  Patient,
  ChronicEvent,
} from "../mock-data";
import { CHRONIC_KIND, PATHOLOGY_KIND } from "../dashboard-selectors";

/** Tranche « patients » du réducteur : renvoie null quand l’action ne la concerne pas. */
export function patientsReducer(ctx: ReducerContext, action: Action): State | null {
  const state = ctx.state;
  const actor = ctx.actor;
  switch (action.type) {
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
              id: nextToastId(),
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
      return {...state, patients:state.patients.map(item => item.id === patient.id ? {...item,allergyAssessment:assessment,allergyAssessmentHistory:[...(item.allergyAssessmentHistory ?? []),assessment]} : item),toast:{id:nextToastId(),text:`Évaluation des allergies mise à jour · ${patient.name}`}};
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
          id: nextToastId(),
          text: `${action.allergen.kind === "allergy" ? "Allergie" : action.allergen.kind === "intolerance" ? "Intolérance" : "Réaction à mécanisme inconnu"} ajoutée · ${action.allergen.name} · ${patient.name}`,
        },
      };
    }
    case "allergyCorrect": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const patient = state.patients.find(item => item.id === action.patientId);
      if (!actor || actor.role !== "doctor" || !permissionsOf(actor).includes("records.edit") || !patient) return state;
      const current = fileOf(patient).allergies ?? [];
      const name = (action.name ?? "").trim();
      const reason = (action.reason ?? "").trim();
      const reaction = (action.reaction ?? "").trim();
      const target = current.find(item => item.id === action.id && !item.enteredInError);
      if (name.length < 2 || !reason || !["allergy", "intolerance", "unknown"].includes(action.kind) || !target || current.some(item => !item.enteredInError && item.id !== action.id && allergenNamesMatch(item.name, name))) return state;
      const audit = {at:new Date().toISOString(), actorId:actor.id, action:"correction" as const, reason, before:JSON.stringify({name:target.name,kind:target.kind,reaction:target.reaction}), after:JSON.stringify({name,kind:action.kind,reaction})};
      return {...state, patients: state.patients.map(item => item.id === patient.id ? {...item, allergies: current.map(entry => entry.id === action.id ? {...entry, name, catalogId: entry.name === name ? entry.catalogId : undefined, kind: action.kind, reaction, audit:[...(entry.audit ?? []), audit]} : entry)} : item), toast: {id: nextToastId(), text: `Allergie ou intolérance corrigée · ${name} · ${patient.name}`}};
    }
    case "pathologyCorrect": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const patient = state.patients.find(item => item.id === action.patientId);
      if (!actor || actor.role !== "doctor" || !permissionsOf(actor).includes("records.edit") || !patient) return state;
      const current = fileOf(patient).pathologies ?? [];
      const target = current.find(item => item.id === action.id);
      const diagnosis = DIAGNOSIS_CATALOG.find(item => item.id === action.diagnosisId);
      const reason = (action.reason ?? "").trim();
      if (!target || !diagnosis || !reason || current.some(item => item.id !== action.id && (item.diagnosisId === diagnosis.id || normalizeSearchTerm(item.name) === normalizeSearchTerm(diagnosis.label)))) return state;
      const audit = {at:new Date().toISOString(), actorId:actor.id, action:"correction" as const, reason, before:target.name, after:diagnosis.label};
      return {...state, patients: state.patients.map(item => item.id === patient.id ? {...item, pathologies: current.map(entry => entry.id === action.id ? {...entry, name:diagnosis.label, diagnosisId:diagnosis.id, audit:[...(entry.audit ?? []), audit]} : entry)} : item), toast: {id: nextToastId(), text: `Nom de la pathologie corrigé · ${diagnosis.label} · ${patient.name}`}};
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
          id: nextToastId(),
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
          id: nextToastId(),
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
          id: nextToastId(),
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
      if (!patient || action.treatment.patientId !== state.recordId)
        return state;
      if (state.treatments.some((item) => item.patientId === patient.id)) {
        return {
          ...state,
          toast: {
            id: nextToastId(),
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
          id: nextToastId(),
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
      return {
        ...state,
        treatments: state.treatments.map((item) =>
          item.id === action.id
            ? { ...item, events: [...item.events, action.event] }
            : item,
        ),
        toast: {
          id: nextToastId(),
          text: `${CHRONIC_KIND[action.event.kind].toast} · ${action.event.name}`,
        },
      };
    }
    /* the window a started consultation opens in, and the way back to the record */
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
          id: nextToastId(),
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
      return { ...state, patients: state.patients.map(item => item.id === patient.id ? { ...item, name, firstName, lastName, condition, followUps: [...followUps], born: action.born, sex: action.sex, age: age.years, phone, email, blood: action.blood, doctorId: action.doctorId, practiceRelationship: action.practiceRelationship === undefined ? item.practiceRelationship : action.practiceRelationship === "new" || action.practiceRelationship === "known" ? action.practiceRelationship : undefined } : item), toast: { id: nextToastId(), text: `Détails du patient mis à jour · ${name}` } };
    }
    case "patientArchive": {
      const actor = state.members.find(member => member.id === state.signedInId);
      const patient = state.patients.find(item => item.id === action.patientId);
      if (!actor || actor.archived || !permissionsOf(actor).includes("records.view") || !permissionsOf(actor).includes("records.edit") || !patient || state.recordId !== patient.id || !!patient.archived === action.archived) return state;
      if (action.archived && (state.queueChecked.some(entry => entry.patientId === patient.id && !state.queueDone.includes(entry.id) && !state.queueCancelled.includes(entry.id)) || state.consults.some(consult => consult.patientId === patient.id && !consult.finishedAt))) return { ...state, toast: { id: nextToastId(), text: "Archivage impossible : un passage ou une consultation est en cours." } };
      return { ...state, patients: state.patients.map(item => item.id === patient.id ? { ...item, archived: action.archived } : item), toast: { id: nextToastId(), text: action.archived ? "Dossier archivé dans cette session. Aucun rendez-vous existant n’a été supprimé." : "Dossier réactivé dans cette session." } };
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
          id: nextToastId(),
          text: `Dossier patient créé : ${patient.name} · ${patient.mrn}`,
        },
      };
    }
    case "reviewResult": {
      if (!actor || actor.archived || !permissionsOf(actor).includes("results.sign") || !permissionsOf(actor).includes("results.view")) return state;
      const target = state.results.find(result => result.id === action.id && result.status !== "reviewed" && !labResultsAwaited(result));
      if (!target) return state;
      return { ...state, results: state.results.map(result => result.id === target.id ? { ...result, status: "reviewed", reviewedBy: actor.id, reviewedAt: new Date().toISOString() } : result), toast: { id: nextToastId(), text: "Document marqué comme consulté." } };
    }
    default:
      return null;
  }
}
