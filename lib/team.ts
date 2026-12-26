import { NAV_LABELS, type NavItem } from "./nav";

/** Profils de l’équipe clinique disponibles dans l’application. */
export type MemberRole = "doctor" | "nurse";

export type MemberStatus = "on-shift" | "off" | "leave";

/** Libellés des profils, affichés en français. */
export const ROLE_LABEL: Record<MemberRole, string> = {
  doctor: "Médecin",
  nurse: "Infirmier",
};

/** Libellés des statuts du jour, affichés en français partout dans l’app. */
export const MEMBER_STATUS_LABEL: Record<MemberStatus, string> = {
  "on-shift": "En service",
  off: "Absent aujourd’hui",
  leave: "En congé",
};

export type Member = {
  id: string;
  name: string;
  role: MemberRole;
  /** Numéro d’inscription à l’ordre du médecin, lorsqu’il est renseigné. */
  ordre?: string;
  /** specialty for doctors, unit or desk for everyone else */
  unit: string;
  email: string;
  phone: string;
  status: MemberStatus;
  /** Les membres archivés restent disponibles pour l’attribution historique. */
  archived?: boolean;
  /** year they joined the clinic */
  since: string;
  /** what this member may do; falls back to what their role allows */
  permissions?: PermissionId[];
  /** the portrait: the capture the cabinet ships with, or the one the clinic uploaded from its own
      machine as a data URL — none until one is set */
  photo?: string;
  /** Existing doctor whose practice this physician is assigned to replace; never changes ownership IDs. */
  replacementForDoctorId?: string;
  /** the principal doctor of the cabinet: the one who runs it — no one hands that out by ticking
      permissions, so it is a fact about the member, not a permission */
  principal?: boolean;
};

/** One thing a member of staff is allowed to do in the app. */
export type PermissionId =
  | "records.view"
  | "records.edit"
  | "patients.register"
  | "schedule.view"
  | "schedule.book"
  | "waiting.call"
  | "results.view"
  | "results.sign"
  | "prescriptions.issue"
  | "preconsult.view"
  | "preconsult.take"
  | "team.view"
  | "team.manage"
  | "billing.view"
  | "billing.manage"
  | "billing.collect"
  | "billing.expenses.view"
  | "billing.expenses.create"
  | "settings.manage";

export type PermissionGroup =
  | "Patients"
  | "Préconsultation"
  | "Agenda"
  | "Résultats"
  | "Équipe"
  | "Cabinet";

export type Permission = {
  id: PermissionId;
  group: PermissionGroup;
  label: string;
  /** what it lets the member do, in one line */
  hint: string;
};

/** Every permission the app knows, in the order the permissions screen lists them. */
export const PERMISSIONS: Permission[] = [
  {
    id: "records.view",
    group: "Patients",
    label: "Consulter les dossiers patients",
    hint: "Consulter les dossiers partagés du cabinet selon les autorisations",
  },
  {
    id: "records.edit",
    group: "Patients",
    label: "Modifier les dossiers patients",
    hint: "Modifier les informations d’un dossier ; nécessite sa consultation",
  },
  {
    id: "patients.register",
    group: "Patients",
    label: "Inscrire des patients",
    hint: "Créer un dossier patient et renseigner son identité",
  },
  {
    id: "schedule.view",
    group: "Agenda",
    label: "Consulter l’agenda",
    hint: "Afficher l’agenda des salles de consultation à la journée ou à la semaine",
  },
  {
    id: "schedule.book",
    group: "Agenda",
    label: "Gérer les rendez-vous",
    hint: "Réserver un créneau, déplacer ou annuler un rendez-vous",
  },
  {
    id: "waiting.call",
    group: "Agenda",
    label: "Appeler les patients",
    hint: "Gérer la salle d’attente et annoncer le numéro de passage du patient",
  },
  {
    id: "results.view",
    group: "Résultats",
    label: "Consulter les résultats",
    hint: "Consulter les analyses biologiques, l’imagerie, les comptes rendus et les ordonnances",
  },
  {
    id: "results.sign",
    group: "Résultats",
    label: "Valider les résultats",
    hint: "Vérifier un résultat et signaler une valeur anormale",
  },
  {
    id: "preconsult.view",
    group: "Préconsultation",
    label: "Consulter les préconsultations",
    hint: "Voir les allergies, constantes et notes de préconsultation enregistrées",
  },
  {
    id: "preconsult.take",
    group: "Préconsultation",
    label: "Saisir les préconsultations",
    hint: "Créer et mettre à jour une préconsultation ; requiert aussi l’autorisation de consultation",
  },
  {
    id: "prescriptions.issue",
    group: "Résultats",
    label: "Rédiger des ordonnances",
    hint: "Rédiger et signer une ordonnance",
  },
  {
    id: "team.view",
    group: "Équipe",
    label: "Consulter l’équipe",
    hint: "Consulter les membres, leurs rôles et leurs disponibilités",
  },
  {
    id: "team.manage",
    group: "Équipe",
    label: "Gérer l’équipe",
    hint: "Ajouter un membre et définir son rôle et ses autorisations",
  },
  {
    id: "billing.view",
    group: "Cabinet",
    label: "Consulter la facturation",
    hint: "Consulter les factures et les offres de bilan de santé",
  },
  {
    id: "billing.manage",
    group: "Cabinet",
    label: "Créer des factures",
    hint: "Établir les factures de consultation, sans encaissement automatique",
  },
  {
    id: "billing.collect",
    group: "Cabinet",
    label: "Encaisser les paiements patients",
    hint: "Enregistrer un règlement sur une facture existante ou à créer",
  },
  {
    id: "billing.expenses.view",
    group: "Cabinet",
    label: "Consulter les dépenses du cabinet",
    hint: "Voir le journal, les montants et les répartitions des dépenses partagées",
  },
  {
    id: "billing.expenses.create",
    group: "Cabinet",
    label: "Créer des dépenses du cabinet",
    hint: "Enregistrer une dépense et la répartir entre les médecins ; requiert aussi l’autorisation de consultation",
  },
  {
    id: "settings.manage",
    group: "Cabinet",
    label: "Modifier les paramètres",
    hint: "Modifier les informations du cabinet, les salles de consultation et les horaires",
  },
];

/** What each role gets the day it is hired; anything else is granted by hand. */
export const ROLE_PERMISSIONS: Record<MemberRole, PermissionId[]> = {
  doctor: [
    "records.view",
    "records.edit",
    "patients.register",
    "schedule.view",
    "schedule.book",
    "waiting.call",
    "results.view",
    "results.sign",
    "prescriptions.issue",
    "preconsult.view",
    "preconsult.take",
    "team.view",
    "billing.view",
    "billing.expenses.view",
    "billing.expenses.create",
  ],
  nurse: [
    "schedule.view",
    "waiting.call",
    "results.view",
    "preconsult.view",
    "preconsult.take",
    "team.view",
  ],
};

/** The permissions of a member: the principal holds every one of them, and the rest hold what was
    granted to them, or what their role allows. */
export function permissionsOf(member: Member): PermissionId[] {
  if (member.archived) return [];
  const permissions = member.principal
    ? PERMISSIONS.map((permission) => permission.id)
    : member.permissions ?? ROLE_PERMISSIONS[member.role];
  const allowed = permissions.filter((id) =>
    (id !== "records.edit" || (member.role === "doctor" && permissions.includes("records.view"))) &&
    (id !== "results.sign" || (member.role === "doctor" && permissions.includes("results.view"))) &&
    (id !== "prescriptions.issue" || member.role === "doctor") &&
    (id !== "billing.collect" || permissions.includes("billing.view")) &&
    (!id.startsWith("billing.expenses.") || member.role === "doctor") &&
    (id !== "billing.expenses.create" || permissions.includes("billing.expenses.view")) &&
    (id !== "preconsult.take" || permissions.includes("preconsult.view")),
  );
  return [...new Set<PermissionId>(allowed.filter((id) => member.principal || (id !== "team.view" && id !== "team.manage")))];
}

/** Restrictions fixed by role or cabinet policy, rather than an individual permission toggle. */
export function permissionRestriction(member: Member, id: PermissionId): string | undefined {
  if (id.startsWith("billing.expenses.")) return member.role === "doctor" ? undefined : "Les dépenses du cabinet sont réservées aux médecins actifs";
  if (member.role !== "doctor" && (id === "records.edit" || id === "results.sign" || id === "prescriptions.issue")) return id === "records.edit" ? "La modification du dossier reste réservée aux médecins autorisés" : id === "results.sign" ? "La validation des résultats est réservée aux médecins autorisés" : "La rédaction des ordonnances est réservée aux médecins autorisés";
  if (!member.principal && (id === "team.view" || id === "team.manage")) return "L’accès à l’équipe est réservé au médecin responsable";
  return undefined;
}

/** True when the member's role grants this permission anyway. */
export function isRoleDefault(member: Member, id: PermissionId): boolean {
  return ROLE_PERMISSIONS[member.role].includes(id) && !permissionRestriction(member, id);
}

/** What a section of the header asks for before it is drawn. A label that is absent is open to
    everyone who can sign in. */
export const SECTION_PERMISSION: Record<string, PermissionId> = {
  Schedule: "schedule.view",
  Waiting: "waiting.call",
  "My patients": "records.view",
  Lists: "records.view",
  Team: "team.view",
  Finances: "billing.view",
  Settings: "settings.manage",
};

/** One policy for the header, screen routing and reducer navigation. */
export function navItemAllowed(item: NavItem | undefined, member?: Member): boolean {
  if (!item || !member || member.archived || !Object.hasOwn(NAV_LABELS, item.label)) return false;
  if (item.label === "Team") return member.principal === true;
  if (item.label === "Finances" && permissionsOf(member).includes("billing.expenses.view")) return true;
  const permission = SECTION_PERMISSION[item.label];
  return !permission || permissionsOf(member).includes(permission);
}

/** The groups of the permission list, in display order. */
export const PERMISSION_GROUPS: PermissionGroup[] = [
  "Patients",
  "Préconsultation",
  "Agenda",
  "Résultats",
  "Équipe",
  "Cabinet",
];
