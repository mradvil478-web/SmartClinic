import type { Action, State } from "../dashboard-model";
import type { ReducerContext } from "./context";
import { nextToastId } from "./sequence";
import { memberDisplayName } from "../member-display";
import { dashboard, availableNavIndex, navItemAllowed, permissionsOf } from "../mock-data";

/** Tranche « shell » du réducteur : renvoie null quand l’action ne la concerne pas. */
export function shellReducer(ctx: ReducerContext, action: Action): State | null {
  const state = ctx.state;
  const actor = ctx.actor;
  switch (action.type) {
    case "switchDemoUser": {
      const member = state.members.find(item => item.id === action.id && !item.archived);
      if (!member || member.id === state.signedInId) return state;
      const nextIndex = availableNavIndex(state.navIndex, member);
      return { ...state, signedInId: member.id, navIndex: nextIndex, recordId: null, profileId: null, historyPatientId: null, preconsultId: null, consultId: null, treatmentId: null, appointmentPatientId: null, patientDialogOpen: false, memberDialogOpen: false, permissionsId: null, notificationsOpen: false, patientQuery: "", patientPage: 1, toast: { id: nextToastId(), text: `Profil de test : ${memberDisplayName(member, member.id)}` } };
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
    case "openPatientSearch": {
      const actor = state.members.find((member) => member.id === state.signedInId);
      if (!actor || !permissionsOf(actor).includes("records.view") || !state.patients.some((patient) => patient.id === action.id)) return state;
      const index = dashboard.nav.findIndex((item) => item.label === "My patients");
      return { ...state, navIndex: index < 0 ? state.navIndex : index, recordId: action.id, profileId: null, consultId: null, treatmentId: null, historyPatientId: null, preconsultId: null, appointmentPatientId: null };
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
    case "toast":
      return { ...state, toast: { id: nextToastId(), text: action.text, persistent: action.persistent, title: action.title, details: action.details } };
    case "clearToast":
      return action.id !== undefined && state.toast?.id !== action.id ? state : { ...state, toast: null };
    default:
      return null;
  }
}
