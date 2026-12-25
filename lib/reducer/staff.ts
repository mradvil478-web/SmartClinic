import type { Action, State } from "../dashboard-model";
import type { ReducerContext } from "./context";
import { nextToastId, nextMemberId } from "./sequence";
import { memberDisplayName } from "../member-display";
import { MEMBER_STATUS_LABEL, permissionsOf, Member, PermissionId } from "../mock-data";

/** Tranche « staff » du réducteur : renvoie null quand l’action ne la concerne pas. */
export function staffReducer(ctx: ReducerContext, action: Action): State | null {
  const state = ctx.state;
  const actor = ctx.actor;
  switch (action.type) {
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
            id: nextToastId(),
            text: "Seul le médecin responsable peut ajouter des membres.",
          },
        };
      const email = action.member.email.trim();
      const phoneDigits = action.member.phone.replace(/\D/g, "");
      if (action.member.name.trim().length < 2 || action.member.unit.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || phoneDigits.length < 7 || phoneDigits.length > 15 || state.members.some(member => member.email.trim().toLowerCase() === email.toLowerCase())) return { ...state, toast: { id: nextToastId(), text: "Vérifiez les coordonnées et l’unicité de l’adresse e-mail." } };
      if (action.member.role === "doctor" && !action.member.ordre?.trim()) return { ...state, toast: { id: nextToastId(), text: "Le numéro d’ordre du médecin est obligatoire." } };
      const replacementForDoctorId = action.member.role === "doctor" ? action.member.replacementForDoctorId?.trim() || undefined : undefined;
      if (replacementForDoctorId && !state.members.some(member => member.id === replacementForDoctorId && member.role === "doctor" && !member.archived)) return { ...state, toast: { id: nextToastId(), text: "Le médecin remplacé doit être un médecin actif de l’équipe." } };
      const member: Member = { ...action.member, principal: false, permissions: undefined, replacementForDoctorId, ordre: action.member.role === "doctor" ? action.member.ordre?.trim().slice(0, 60) : undefined, id: `m-${nextMemberId()}` };
      return {
        ...state,
        members: [...state.members, member],
        demoPasswords: action.demoPassword ? { ...state.demoPasswords, [member.id]: action.demoPassword } : state.demoPasswords,
        memberDialogOpen: false,
        memberRole: "all",
        toast: {
          id: nextToastId(),
          text: `${memberDisplayName(member, state.signedInId)} rejoint l’équipe · ${member.unit}`,
        },
      };
    }
    case "demoPasswordUpdate": {
      const member = state.members.find(item => item.id === state.signedInId);
      if (!member || member.archived || member.id !== action.id || state.profileId !== member.id) return state;
      if (!/^[0-9a-f]{32}$/.test(action.demoPassword.salt) || !/^[0-9a-f]{64}$/.test(action.demoPassword.digest)) return state;
      return { ...state, demoPasswords: { ...state.demoPasswords, [member.id]: action.demoPassword }, toast: {id: nextToastId(), text: "Mot de passe fictif modifié pour cette session. Aucune connexion réelle n’est activée."} };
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
          id: nextToastId(),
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
            id: nextToastId(),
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
          id: nextToastId(),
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
            id: nextToastId(),
            text: "Seul le médecin responsable peut retirer des membres.",
          },
        };
      const member = state.members.find((m) => m.id === action.id);
      if (!member) return state;
      if (member.principal)
        return {
          ...state,
          toast: {
            id: nextToastId(),
            text: "Le médecin responsable ne peut pas être retiré du cabinet.",
          },
        };
      if (member.id === state.signedInId)
        return {
          ...state,
          toast: {
            id: nextToastId(),
            text: "Vous ne pouvez pas retirer votre propre compte du cabinet.",
          },
        };
      return {
        ...state,
        members: state.members.map((m) => m.id === member.id ? { ...m, archived: true } : m),
        permissionsId: state.permissionsId === member.id ? null : state.permissionsId,
        profileId: state.profileId === member.id ? null : state.profileId,
        toast: { id: nextToastId(), text: `${memberDisplayName(member, state.signedInId)} a été archivé. Son historique est conservé.` },
      };
    }
    case "restoreMember": {
      const actor = state.members.find((m) => m.id === state.signedInId);
      const member = state.members.find((m) => m.id === action.id);
      if (!actor || !permissionsOf(actor).includes("team.manage") || !member?.archived) return state;
      return { ...state, members: state.members.map((m) => m.id === member.id ? { ...m, archived: false } : m), toast: { id: nextToastId(), text: `${memberDisplayName(member, state.signedInId)} a été réactivé.` } };
    }
    case "editMember": {
      const actor = state.members.find((m) => m.id === state.signedInId);
      const member = state.members.find((m) => m.id === action.id);
      const name = action.name.trim(), unit = action.unit.trim(), email = action.email.trim(), phone = action.phone.trim();
      if (member?.role === "doctor" && !action.ordre?.trim()) return { ...state, toast: { id: nextToastId(), text: "Le numéro d’ordre du médecin est obligatoire." } };
      if (!actor || !permissionsOf(actor).includes("team.manage") || !member || name.length < 2 || unit.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || phone.replace(/\D/g, "").length < 7 || phone.replace(/\D/g, "").length > 15 || state.members.some((m) => m.id !== member.id && m.email.toLowerCase() === email.toLowerCase())) return { ...state, toast: { id: nextToastId(), text: "Vérifiez les coordonnées et l’unicité de l’adresse e-mail." } };
      const replacementForDoctorId = member.role !== "doctor" ? undefined : action.replacementForDoctorId === undefined ? member.replacementForDoctorId : action.replacementForDoctorId.trim() || undefined;
      const replacement = replacementForDoctorId ? state.members.find(item => item.id === replacementForDoctorId) : undefined;
      if (replacementForDoctorId && (!replacement || replacement.role !== "doctor" || replacement.id === member.id || (replacement.archived && replacementForDoctorId !== member.replacementForDoctorId))) return { ...state, toast: { id: nextToastId(), text: "Le médecin remplacé doit être un autre médecin actif de l’équipe." } };
      return { ...state, members: state.members.map((m) => m.id === member.id ? { ...m, name, unit, email, phone, replacementForDoctorId, ordre: m.role === "doctor" ? action.ordre?.trim().slice(0, 60) || undefined : undefined } : m), toast: { id: nextToastId(), text: `Fiche de ${name} mise à jour.` } };
    }
    case "permissionsDialog": {
      /* the list opens for the responsible doctor only — enforced here, not just on the button */
      if (action.id) {
        const actor = state.members.find((m) => m.id === state.signedInId);
        if (!actor || !permissionsOf(actor).includes("team.manage"))
          return {
            ...state,
            toast: {
              id: nextToastId(),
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
            id: nextToastId(),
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
            id: nextToastId(),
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
          id: nextToastId(),
          text: member
            ? `${memberDisplayName(member, state.signedInId)} · ${count} autorisation${count === 1 ? "" : "s"} enregistrée${count === 1 ? "" : "s"}`
            : "Autorisations enregistrées",
        },
      };
    }
    default:
      return null;
  }
}
