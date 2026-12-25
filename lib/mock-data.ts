import { clinicalStatusOf, isActiveClinicalStatus, type ClinicalStatus } from "./pathology-status";
import clinicalDrive from "@/data/clinical-catalog-drive.json";
import clinicalImport from "@/data/clinical-catalog-import.json";
import { demoPathologiesByPatient } from "./demo-pathologies";
import { DEMO_PRODUCTS } from "./demo-medicine-products";
import { EXTRA_DIAGNOSES } from "./clinical-catalog-extra";
import type { PhotoName } from "./photos";

/** Navigation entry of the header pill. Labels are stable internal identifiers. */
export type NavItem = {
  label: string;
  href: string;
};

export const NAV_LABELS: Record<string, string> = {
  Schedule: "Agenda", Waiting: "Salle d’attente", "My patients": "Mes patients",
  Team: "Équipe", Finances: "Finances", Settings: "Paramètres",
};

export function navLabel(label?: string): string {
  return label && Object.hasOwn(NAV_LABELS, label) ? NAV_LABELS[label] : "";
}

/** An entry of the notification popover. */
export type Notification = {
  id: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
};

/** Where a patient sits in the panel: just registered, needs a check-in, or simply watched. */
/** Relation administrative au cabinet, distincte des anciens indicateurs de suivi. */
export type PracticeRelationship = "new" | "known";

/** A patient of the practice, as the "My patients" screen lists them. */
export type Patient = {
  id: string;
  name: string;
  /** Archivage réversible dans la session, sans suppression du dossier. */
  archived?: boolean;
  /** Composants confirmés par l’utilisateur ; les anciens dossiers ne les ont pas forcément. */
  firstName?: string;
  lastName?: string;
  /** Demo asset or session-only uploaded portrait; not identity verification. */
  photo?: string;
  /** primary condition or reason for follow-up */
  condition: string;
  /** Libellés de suivi, distincts des diagnostics ; absent sur les anciens dossiers. */
  followUps?: string[];
  /** Free-text registration context, not a confirmed diagnosis. */
  age: number;
  /** free text: "24 Oct" or "Not scheduled" */
  nextVisit: string;
  /** Ancien indicateur conservé tel quel ; absent des nouveaux dossiers. */
  practiceRelationship?: PracticeRelationship;
  /** Optional session-only contact preference, not proof of legal consent. */
  contactPreference?: {
    status: "agreed" | "declined";
    purpose: "care coordination";
    channels: ("phone" | "sms" | "email")[];
    recordedAt: string;
    recordedById: string;
  };
  /** medical record number, assigned when the record is created */
  mrn: string;
  /* Optional: the desk types these into the record when a patient is registered. */
  /** ISO day of birth */
  born?: string;
  sex?: string;
  phone?: string;
  email?: string;
  blood?: string;
  doctorId?: string;
  /** what the patient reacts to — allergies and intolerances, the record adds to it */
  allergies?: Allergen[];
  allergyAssessment?: { status: "unassessed" | "unable" | "none-known"; at: string; actorId: string };
  allergyAssessmentHistory?: { status: "unassessed" | "unable" | "none-known"; at: string; actorId: string }[];
  /** what the patient has been through — active, or cured */
  pathologies?: Pathology[];
};

/**
 * What a patient reacts to. An allergy and an intolerance are different things — one is the immune
 * system, the other a body that will not take it — so the record says which is which, what the
 * reaction was, the day it was taken down and who wrote it down.
 */
export type ClinicalAuditEntry = { at: string; actorId: string; action: "correction" | "entered-in-error" | "follow-up"; reason: string; before: string; after?: string };
export type Allergen = {
  id: string;
  /** "Penicillin", "Wool" */
  name: string;
  /** Identifiant interne facultatif ; absent des entrées historiques ou libres. */
  catalogId?: string;
  kind: "allergy" | "intolerance" | "unknown";
  /** what happens: "rash and swelling", "nausea" */
  reaction: string;
  /** when it was taken down, "Mar 2021" */
  since: string;
  /** Date de réaction rapportée, distincte de la date de saisie. */
  reactionDate?: string;
  reactionSeverity?: "unknown" | "mild" | "moderate" | "severe";
  enteredInError?: boolean;
  audit?: ClinicalAuditEntry[];
  doctorId: string;
};

/** The list the record shows: what is still on it, newest first — a later list may carry the ones
    taken off, and they do not come back on the screen. */
export const allergiesOf = (list: Allergen[] = []) =>
  list.filter(item => !item.enteredInError).sort((a, b) => b.since.localeCompare(a.since));

/** One thing the patient went through, and what happened to it. A pathology is active until the
    last action on it says it is cured, and it can come back: that is an action too. */
export type PathologyEventKind =
  "diagnosed" | "treated" | "cured" | "reactivated" | "status-changed";

export type PathologyEvent = {
  id: string;
  /** ISO day */
  date: string;
  /** "09:20" */
  time: string;
  kind: PathologyEventKind;
  /** Explicit user-selected clinical status for a status change. */
  clinicalStatus?: ClinicalStatus;
  /** La date est celle de saisie lorsque la date clinique est inconnue. */
  clinicalDateUnknown?: boolean;
  /** what was done or said, in the doctor's words */
  note: string;
  doctorId: string;
};

export type Pathology = {
  id: string;
  /** Identifiant du diagnostic du catalogue, absent des anciennes entrées libres. */
  diagnosisId?: string;
  /** Inclusion explicite dans les suivis, distincte du statut clinique. */
  careFollowUp?: boolean;
  audit?: ClinicalAuditEntry[];
  /** "Hypertension", "Appendicitis" */
  name: string;
  /** every action on it, oldest first */
  events: PathologyEvent[];
};

/** Legacy binary grouping for existing screens: all non-active statuses are grouped separately.
    Use clinicalStatusOf when the precise clinical meaning matters. */
export const statusOf = (pathology: Pathology): "active" | "cured" =>
  isActiveClinicalStatus(clinicalStatusOf(pathology)) ? "active" : "cured";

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

/** Preserve an accessible selection; otherwise use the first section this member can open. */
export function availableNavIndex(index: number, member?: Member): number {
  return navItemAllowed(dashboard.nav[index], member) ? index : dashboard.nav.findIndex(item => navItemAllowed(item, member));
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

/** The app's "today": every date on screen is relative to it. */
export const APP_TODAY = "2026-10-19";

/** The mock's clock: a visit, a note or an action on a treatment happens at this minute. */
export const APP_NOW = "09:12";

export type ResultKind = "lab" | "imaging" | "report" | "prescription";

export type ResultStatus = "ready" | "pending" | "abnormal" | "reviewed";

/* ------------------------------------------------------------------------------------------
   Chronic treatments. A long-running ordonnance is not one sheet but a history: the day a
   medicine started, the day its dose changed, the day it was renewed, the day it was stopped —
   one action after another, in the order they happened, each stamped with the day and the minute
   and the doctor who took it. The treatment is what those actions add up to.
------------------------------------------------------------------------------------------- */

/** What a doctor did to one medicine of a chronic treatment. */
export type ChronicEventKind =
  | "started"
  | "renewed"
  | "changed"
  | "extended"
  | "paused"
  | "stopped"
  | "reactivated"
  | "entered-in-error";

/** Explicitly entered instructions; historical free-text directions remain unchanged. */
export type MedicationDirections = {
  dose: string;
  route: string;
  frequency: string;
  additionalInstructions?: string;
};

export type ChronicEvent = {
  id: string;
  /** Stable treatment-line identity. Legacy entries fall back to the catalogue ID. */
  lineId?: string;
  /** Optional patient follow-up chosen at initiation, stored as a historical label snapshot. */
  followUp?: string;
  /** Identifiant de la pathologie associée pour les nouvelles lignes ; le nom reste un instantané. */
  pathologyId?: string;
  /** Optional reason documented when stopping. */
  reason?: string;
  /** ISO day the action was taken */
  date: string;
  /** clock time it was taken, "09:12" */
  time: string;
  kind: ChronicEventKind;
  /** the medicine as the box reads it */
  name: string;
  /** the stock line it came from */
  medicineId: string;
  /** the dose as the patient reads it, at that moment */
  posology: string;
  /** Structured instructions when explicitly entered, never inferred from legacy text. */
  directions?: MedicationDirections;
  /** Optional quantity recorded as entered; unit is not specified in this demo. */
  quantity?: number;
  /** Structured supply choice when recorded in the duration-or-quantity control. */
  supply?: { mode: "duration" | "quantity"; amount: number; unit: string };
  /** Display snapshot for legacy consumers; may describe duration or quantity. */
  duration: string;
  doctorId: string;
  /** Nom historique conservé lorsque le professionnel ne fait plus partie de l’équipe. */
  doctorNameSnapshot?: string;
};

export type ChronicTreatment = {
  id: string;
  patientId: string;
  /** ISO day its first medicine started */
  date: string;
  /** the minute it was opened */
  time: string;
  /** every action, in the order it was taken */
  events: ChronicEvent[];
};

/** The last thing that happened to a treatment: it is what the record's row is dated by. */
export function latestOf(treatment: ChronicTreatment): ChronicEvent {
  return treatment.events[treatment.events.length - 1];
}

/** Stable line identity for new events, with a catalogue-based fallback for legacy records. */
export function chronicLineKey(event: ChronicEvent): string {
  return event.lineId ?? `legacy:${event.medicineId}`;
}

/** The medicines still running: the last action taken on each one was not a stop. */
export function runningOf(treatment: ChronicTreatment): ChronicEvent[] {
  const last = new Map<string, ChronicEvent>();
  treatment.events.forEach((event) => last.set(chronicLineKey(event), event));
  return [...last.values()].filter(
    (event) => event.kind !== "stopped" && event.kind !== "paused" && event.kind !== "entered-in-error",
  );
}

/** One analyte of a biology result. */
export type ResultValue = {
  label: string;
  value: string;
  range?: string;
  flag?: "high" | "low";
};

/** One line of a prescription: what to take, how, and for how long. */
export type Medication = {
  drug: string;
  /** "1000 mg" */
  strength: string;
  /** Stable catalogue identity; custom medicines use a namespaced id. */
  medicineId?: string;
  /** Full display name when the medicine is not in the seed catalogue. */
  medicineName?: string;
  /** "1 tablet twice a day, with meals" */
  directions: string;
  /** "90 days" */
  duration: string;
};

/** A lab analysis, an imaging study, a compte rendu (visit report) or a prescription of a patient. */
/** Who a document is for. A clinical result is read by the doctor who signs it and by the nurse who
    acts on it; an administrative paper is the desk's (insurance card, referral letter, consent); a
    confidential result never leaves the doctor's hands. */
export type DocumentAccess = "administrative" | "clinical" | "confidential";

export function isExpressLabOrder(result: Result): boolean {
  return result.kind === "lab" && Boolean(result.labOrder || result.title.startsWith("Bilan express ·"));
}

export function labResultsAwaited(result: Result): boolean {
  return isExpressLabOrder(result) && !result.values?.length;
}

export type Result = {
  id: string;
  patientId: string;
  patient: string;
  kind: ResultKind;
  title: string;
  /** who the document is for; clinical unless the record says otherwise */
  access?: DocumentAccess;
  /** Date ISO locale : démonstration initiale ou date locale des nouveaux documents. */
  date: string;
  time: string;
  status: ResultStatus;
  /** Dernière consultation ou validation clinique explicite, conservée en session. */
  reviewedBy?: string;
  reviewedAt?: string;
  /** who signed or performed it */
  author: string;
  /** Prescribing doctor for session-created prescriptions, where known. */
  prescriberId?: string;
  values?: ResultValue[];
  /** radiology conclusion */
  impression?: string;
  /** compte rendu body */
  excerpt?: string;
  /** prescription lines, in the order the pharmacy should read them */
  medications?: Medication[];
  /** Snapshot of a lab prescription; distinct from received laboratory results. */
  labOrder?: {
    tests: { name: string }[];
    doctorId: string;
    urgency: "routine" | "urgent";
    fasting: boolean;
    indication: string;
    status: "prescribed";
  };
};

/** Where a patient booked into today's clinic sits in their visit. */
export type VisitState = "done" | "in-consult" | "waiting" | "upcoming";

/** How long one appointment is booked for, unless the practice says otherwise. */
export const SLOT_MINUTES = 15;

/** The lengths a practice can set an appointment to, in minutes. */
export const SLOT_CHOICES = [10, 15, 20, 30, 45, 60] as const;

/** Attribution initiale des salles aux médecins. */
export const DOCTOR_ROOMS: Record<string, string> = {
  "m-1": "Salle 1",
  "m-2": "Salle 2",
};

/** One slot of today's list: who is booked, with whom, and how far the visit got. */
export type Visit = {
  id: string;
  /** 24 h clock, "09:30" */
  time: string;
  patient: string;
  /** what the visit is for, in the words of the specialty */
  reason: string;
  /** id of the doctor who holds the slot */
  doctorId: string;
  state: VisitState;
};

/** The two lists one doctor keeps to hand: what they book, and what they write. */
export type LabTemplate = {
  id: string;
  title: string;
  tests: string[];
  doctorId?: string;
  /** Exemple préchargé, à adapter et vérifier avant prescription. */
  example?: boolean;
};

export const LAB_TEMPLATES: LabTemplate[] = [
  {
    id: "lt-1",
    title: "HTA et métabolisme · exemple à adapter",
    doctorId: "m-1",
    example: true,
    tests: [
      "Numération formule sanguine",
      "Glycémie à jeun",
      "Cholestérol total",
      "Cholestérol HDL",
      "Cholestérol LDL",
      "Triglycérides",
      "Créatinine",
      "Sodium sanguin",
      "Potassium sanguin",
    ],
  },
  {
    id: "lt-2",
    title: "Suivi du diabète · exemple à adapter",
    doctorId: "m-1",
    example: true,
    tests: ["HbA1c", "Glycémie à jeun", "Créatinine", "Microalbuminurie"],
  },
];

export type DoctorLists = {
  reasons: string[];
  diagnoses: string[];
  glossary?: string[];
};

export type DoctorListKind = keyof DoctorLists;

/**
 * Every doctor personalises their own two lists: the reasons the consultation sheet offers when they
 * are the one seeing the patient, and the diagnoses they reach for. The practice's list of reasons
 * is the fallback for anyone who has not kept one.
 */
export const DOCTOR_LISTS: Record<string, DoctorLists> = {
  "m-1": {
    reasons: [
      "Contrôle de la tension artérielle",
      "Suivi de l’hypertension",
      "Suivi de l’arythmie",
      "Douleur thoracique",
      "Palpitations",
      "Contrôle de l’ECG",
      "Contrôle du stimulateur cardiaque",
    ],
    diagnoses: [
      "Hypertension",
      "Fibrillation auriculaire",
      "Insuffisance cardiaque",
      "Angor stable",
      "Palpitations inexpliquées",
    ],
    glossary: [
      "Bruits du cœur réguliers, sans souffle",
      "Auscultation pulmonaire libre, pas de râles",
      "Pas d'œdème des membres inférieurs",
      "Pouls périphériques perçus et symétriques",
      "Rythme sinusal régulier à l'ECG",
    ],
  },
  "m-2": {
    reasons: [
      "Poussée d’eczéma",
      "Suivi de l’eczéma",
      "Suivi du psoriasis",
      "Acné",
      "Contrôle d’un grain de beauté",
      "Traitement d’une verrue",
    ],
    diagnoses: [
      "Dermatite atopique",
      "Psoriasis",
      "Acné vulgaire",
      "Dermatite de contact",
    ],
  },
  "m-3": {
    reasons: [
      "Suivi de l’asthme",
      "Suivi de la BPCO",
      "Spirométrie",
      "Toux persistante",
      "Essoufflement",
    ],
    diagnoses: ["Asthme", "BPCO", "Pneumonie", "Bronchite"],
  },
};

/** Les motifs proposés proviennent uniquement du catalogue clinique importé. */
export const CONSULT_REASONS: { reason: string; group: string }[] = clinicalImport.rows.filter(item => item.type === "Motif").map(item => ({ reason: item.libellé, group: item.groupe }));

/** What the doctor writes down while the patient is in: the four the desk takes first, and
    the four more that decide how a patient is doing — saturation, breathing, build and sugar. */
export type Vitals = {
  bp: string;
  pulse: string;
  temp: string;
  weight: string;
  spo2: string;
  resp: string;
  height: string;
  glucose: string;
  pain?: string;
  waist?: string;
  headCircumference?: string;
  peakFlow?: string;
  oxygenFlow?: string;
};

/** A visit already in the book: what it was for, who saw the patient, what was measured and found,
    and what came of it. The history panel of a consultation reads these, newest first. */
export type PastConsult = {
  /** Identifiant stable de cet exemple fictif, pas une preuve historique. */
  id: string;
  /** as the record prints it, "12 Jun 2026" */
  date: string;
  /** Heure fictive explicitement définie pour les exemples initiaux. */
  time: string;
  reason: string;
  doctorId: string;
  /** Nom fictif conservé lorsque le membre n’existe plus. */
  authorSnapshot?: string;
  /** what the desk took and the doctor wrote down, in the visit's own eight */
  vitals: Vitals;
  /** the clinical examination, as the doctor wrote it */
  exam: string;
  /** diagnosis codes, as DIAGNOSES lists them */
  diagnoses: string[];
};

/** The visits on file before today, by patient. */
export const PAST_CONSULTS: Record<string, PastConsult[]> = {
  "p-1": [
    {
      id: "demo-consult-p1-20260612",
      date: "12 juin 2026",
      time: "09:10",
      reason: "Suivi du diabète",
      vitals: {
        bp: "138/84",
        pulse: "78",
        temp: "36.6",
        weight: "71",
        spo2: "98",
        resp: "16",
        height: "164",
        glucose: "1.32",
      },
      exam: "Vigil et en bon état général. Rythme cardiaque régulier, sans souffle ; poumons libres ; absence d’œdème ; pouls pédieux présents.",
      doctorId: "m-1",
      diagnoses: ["E11", "I10"],
    },
    {
      id: "demo-consult-p1-20260403",
      date: "03 avr. 2026",
      time: "11:00",
      reason: "Contrôle de la tension artérielle",
      vitals: {
        bp: "128/78",
        pulse: "74",
        temp: "36.7",
        weight: "72",
        spo2: "98",
        resp: "16",
        height: "164",
        glucose: "",
      },
      exam: "Rythme cardiaque régulier, sans souffle. Absence d’œdème et de turgescence jugulaire.",
      doctorId: "m-1",
      diagnoses: ["I10"],
    },
    {
      id: "demo-consult-p1-20260218",
      date: "18 févr. 2026",
      time: "10:15",
      reason: "Revue des résultats biologiques",
      vitals: {
        bp: "132/80",
        pulse: "76",
        temp: "36.5",
        weight: "73",
        spo2: "99",
        resp: "15",
        height: "164",
        glucose: "1.48",
      },
      exam: "Bon état général. Abdomen souple, sans hépatomégalie ni xanthélasma.",
      doctorId: "m-1",
      diagnoses: ["E78.5"],
    },
    {
      id: "demo-consult-p1-20251107",
      date: "07 nov. 2025",
      time: "09:20",
      reason: "Suivi du diabète",
      vitals: {
        bp: "136/82",
        pulse: "80",
        temp: "36.6",
        weight: "74",
        spo2: "98",
        resp: "16",
        height: "164",
        glucose: "1.62",
      },
      exam: "Absence de neuropathie ; examen des pieds normal ; rythme cardiaque régulier.",
      doctorId: "m-1",
      diagnoses: ["E11"],
    },
  ],
  "p-2": [
    {
      id: "demo-consult-p2-20260724",
      date: "24 juil. 2026",
      time: "10:00",
      reason: "Suivi de l’hypertension",
      vitals: {
        bp: "142/88",
        pulse: "72",
        temp: "36.5",
        weight: "82",
        spo2: "97",
        resp: "17",
        height: "172",
        glucose: "",
      },
      exam: "Rythme cardiaque régulier ; auscultation pulmonaire normale ; absence de douleur à la percussion des fosses lombaires.",
      doctorId: "m-1",
      diagnoses: ["I10"],
    },
    {
      id: "demo-consult-p2-20260311",
      date: "11 mars 2026",
      time: "09:15",
      reason: "Contrôle de la tension artérielle",
      vitals: {
        bp: "150/94",
        pulse: "76",
        temp: "36.6",
        weight: "83",
        spo2: "98",
        resp: "16",
        height: "172",
        glucose: "1.02",
      },
      exam: "Fond d’œil et bruits du cœur normaux ; absence d’œdème.",
      doctorId: "m-1",
      diagnoses: ["I10"],
    },
  ],
  "p-3": [
    {
      id: "demo-consult-p3-20260816",
      date: "16 août 2026",
      time: "09:30",
      reason: "Suivi de l’asthme",
      vitals: {
        bp: "118/74",
        pulse: "84",
        temp: "36.9",
        weight: "64",
        spo2: "96",
        resp: "20",
        height: "168",
        glucose: "",
      },
      exam: "Sibilants expiratoires diffus, sans crépitants. Débit expiratoire de pointe à 470 L/min.",
      doctorId: "m-3",
      authorSnapshot: "Dr. Sophie Bennett · ancien membre fictif",
      diagnoses: ["J45", "J30.4"],
    },
    {
      id: "demo-consult-p3-20260522",
      date: "22 mai 2026",
      time: "10:45",
      reason: "Spirométrie",
      vitals: {
        bp: "120/76",
        pulse: "80",
        temp: "36.7",
        weight: "64",
        spo2: "97",
        resp: "18",
        height: "168",
        glucose: "",
      },
      exam: "Auscultation pulmonaire normale après bronchodilatateur ; absence de tirage.",
      doctorId: "m-3",
      authorSnapshot: "Dr. Sophie Bennett · ancien membre fictif",
      diagnoses: ["J45"],
    },
  ],
  "p-5": [
    {
      id: "demo-consult-p5-20260930",
      date: "30 sept. 2026",
      time: "14:00",
      reason: "Pansement",
      vitals: {
        bp: "126/78",
        pulse: "82",
        temp: "37.1",
        weight: "70",
        spo2: "98",
        resp: "16",
        height: "170",
        glucose: "",
      },
      exam: "Plaie du genou propre, berges rapprochées, sans écoulement ni rougeur périphérique.",
      doctorId: "m-5",
      authorSnapshot: "Dr. Michael Hale · ancien membre fictif",
      diagnoses: [],
    },
  ],
};

/** A prescription already handed over: the day, the doctor, and the lines as they were printed. */
export type PastPrescription = {
  consultId: string;
  date: string;
  doctorId: string;
  lines: { name: string; medicineId?: string; posology: string; quantity: string }[];
};

/** The prescriptions on file, by patient, newest first. */
export const PAST_PRESCRIPTIONS: Record<string, PastPrescription[]> = {
  "p-1": [
    {
      consultId: "demo-consult-p1-20260612",
      date: "12 juin 2026",
      doctorId: "m-1",
      lines: [
        {
          name: DEMO_PRODUCTS.amlodipine.name,
          medicineId: DEMO_PRODUCTS.amlodipine.id,
          posology: "1 gél le soir",
          quantity: "1 mois",
        },
        {
          name: DEMO_PRODUCTS.metformin.name,
          medicineId: DEMO_PRODUCTS.metformin.id,
          posology: "1 tabl matin et soir",
          quantity: "3 boîtes",
        },
      ],
    },
    {
      consultId: "demo-consult-p1-20260218",
      date: "18 févr. 2026",
      doctorId: "m-1",
      lines: [
        {
          name: DEMO_PRODUCTS.amlodipine.name,
          medicineId: DEMO_PRODUCTS.amlodipine.id,
          posology: "1 gél le soir",
          quantity: "3 boîtes",
        },
      ],
    },
    {
      consultId: "demo-consult-p1-20251107",
      date: "07 nov. 2025",
      doctorId: "m-1",
      lines: [
        {
          name: DEMO_PRODUCTS.metformin.name,
          medicineId: DEMO_PRODUCTS.metformin.id,
          posology: "1 tabl matin et soir",
          quantity: "30 jours",
        },
      ],
    },
  ],
  "p-2": [
    {
      consultId: "demo-consult-p2-20260724",
      date: "24 juil. 2026",
      doctorId: "m-1",
      lines: [
        {
          name: DEMO_PRODUCTS.perindopril4.name,
          medicineId: DEMO_PRODUCTS.perindopril4.id,
          posology: "1 cp le matin",
          quantity: "3 boîtes",
        },
      ],
    },
  ],
  "p-3": [
    {
      consultId: "demo-consult-p3-20260816",
      date: "16 août 2026",
      doctorId: "m-3",
      lines: [
        {
          name: DEMO_PRODUCTS.salbutamol.name,
          medicineId: DEMO_PRODUCTS.salbutamol.id,
          posology: "2 bouffées si besoin",
          quantity: "1 flacon",
        },
        {
          name: DEMO_PRODUCTS.budesonide.name,
          medicineId: DEMO_PRODUCTS.budesonide.id,
          posology: "2 bouffées matin et soir",
          quantity: "1 flacon",
        },
      ],
    },
  ],
};

/** What a medicine comes in — the container the quantity counts. */
export const CONTAINERS = {
  BOX: { label: "Boîte", one: "boîte", many: "boîtes" },
  BOTTLE: { label: "Flacon", one: "flacon", many: "flacons" },
  TUBE: { label: "Tube", one: "tube", many: "tubes" },
  VIAL: { label: "Ampoule", one: "ampoule", many: "ampoules" },
} as const;

export type Container = keyof typeof CONTAINERS;

/**
 * The cabinet as the printed ordonnance carries it — the pad's own letterhead: the name over the
 * doctor's block, the registration number in the pill, the specialities under the name, and the foot
 * of the pad. The pad is French — that is what the practice hands the patient — while the app itself
 * stays English, so these words live in the data and are edited in Settings, not written in the UI.
 */
export type Practice = {
  /** the cabinet's name, printed opposite the doctor's own name */
  name: string;
  /** the city the ordonnance is dated from: "Alger, le 19 octobre 2026" */
  city: string;
  /** what the cabinet is known for, printed under the name — the pad sets them as two lines */
  specialities: string[];
  /** where the cabinet is */
  address: string;
  /** how to reach it, in the foot of the pad */
  mobile: string;
  email: string;
};

/** The letterhead the practice starts with; Settings -> Données du cabinet edits it. */
export const CABINET: Practice = {
  name: "CABINET DE CARDIOLOGIE",
  city: "Alger",
  specialities: ["Cardiologie"],
  address: "12 Boulevard de la Soummam, 16000 Alger",
  mobile: "+213 550 12 34 56",
  email: "contact@cabinet-cardio.dz",
};

/**
 * The three copies a psychotropic ordonnance leaves in: the same pad, printed three times, each on
 * its own paper — white as the practice has always printed it, then yellow, then pink — so a desk
 * knows which copy it is holding at a glance, the way a triplicate pad's sheets are tinted.
 */
export type Souche = {
  id: string;
  /** who keeps it, in the words the button's tooltip and the toast use */
  role: string;
  /** the name of the paper, for the report */
  tone: string;
  /** the sheet's own paper — the first copy is the white pad */
  paper: string;
  /** the copy that is the pad itself, exactly what Print sends today */
  plain?: boolean;
};

export const SOUCHES: Souche[] = [
  {
    id: "pharmacie",
    role: "pharmacie",
    tone: "Blanc",
    paper: "#ffffff",
    plain: true,
  },
  {
    id: "prescripteur",
    role: "prescripteur",
    tone: "Jaune",
    paper: "#fdf6dc",
  },
  {
    id: "inspection",
    role: "inspection",
    tone: "Rose",
    paper: "#fcedf1",
  },
];

/** Titre professionnel affiché sous le nom du membre de l’équipe. */
export const DOCTOR_TITLES: Record<string, string> = {
  "m-1": "Cardiologue",
  "m-2": "Dermatologue",
  "m-3": "Pneumologue",
  "m-4": "Infirmier",
  "m-5": "Infirmier",
};

/** The stock list a prescription picks from: the pharmacy's id, the medicine as the box reads,
    and the container it comes in. */
export type SeedMedicine = { id: string; name: string; container?: Container };

/** Produits fictifs alignés sur les lignes actives du catalogue fourni. */
export const SEED_MEDICINES: SeedMedicine[] = Object.values(DEMO_PRODUCTS).map(product => ({ id: product.id, name: product.name }));

/**
 * A modèle de prescription: an ordonnance the practice already knows how to write, kept whole —
 * its medicines, the dose each one is taken at, and how much is handed over. Pressing one on the
 * prescription tab puts its lines on the pad, and everything on it stays editable afterwards: a
 * modèle is a starting point, not a lock.
 */
export type PrescriptionTemplate = {
  id: string;
  /** the doctor whose model it is — every doctor writes and keeps their own */
  doctorId: string;
  /** the name the row carries, as the practice calls it */
  name: string;
  /** the diagnosis it is written for, as DIAGNOSES codes it */
  diagnosis: string;
  /** what it is for, in one line */
  note: string;
  lines: {
    medicineId: string;
    medicineName?: string;
    posology: string;
    quantity: string;
  }[];
};

/** The models the three doctors open with: three ordonnances each of their own, kept whole. */
export const PRESCRIPTION_TEMPLATES: PrescriptionTemplate[] = [
  { id: "mt-1", doctorId: "m-1", name: "HTA · exemple à adapter", diagnosis: "I10", note: "Exemple fictif à vérifier et adapter.", lines: [
    { medicineId: DEMO_PRODUCTS.amlodipine.id, medicineName: DEMO_PRODUCTS.amlodipine.name, posology: "1 gélule le matin", quantity: "3 mois" },
  ] },
  { id: "mt-2", doctorId: "m-1", name: "Diabète · exemple à adapter", diagnosis: "E11", note: "Exemple fictif à vérifier et adapter.", lines: [
    { medicineId: DEMO_PRODUCTS.metformin.id, medicineName: DEMO_PRODUCTS.metformin.name, posology: "1 comprimé matin et soir", quantity: "3 mois" },
    { medicineId: DEMO_PRODUCTS.glargine.id, medicineName: DEMO_PRODUCTS.glargine.name, posology: "10 UI le soir", quantity: "3 mois" },
  ] },
  { id: "mt-4", doctorId: "m-3", name: "Asthme · exemple à adapter", diagnosis: "J45", note: "Exemple fictif à vérifier et adapter.", lines: [
    { medicineId: DEMO_PRODUCTS.salbutamol.id, medicineName: DEMO_PRODUCTS.salbutamol.name, posology: "2 bouffées si besoin", quantity: "1 flacon" },
  ] },
];

/** Résolution des diagnostics importés et historiques déjà enregistrés ; les sélecteurs utilisent uniquement le catalogue importé. */
export const DIAGNOSES: { code: string; label: string; group: string }[] = [
  // Les anciens codes ne servent qu’à relire les données et modèles existants.
  ...clinicalImport.rows.filter(item => item.type === "Diagnostic").map(item => ({ code: item.identifiant, label: item.libellé, group: item.groupe })),
  { code: "I10", label: "Hypertension essentielle", group: "Cardiologie" },
  { code: "I20.9", label: "Angine de poitrine", group: "Cardiologie" },
  { code: "I48", label: "Fibrillation auriculaire", group: "Cardiologie" },
  { code: "I50.9", label: "Insuffisance cardiaque", group: "Cardiologie" },
  { code: "E11", label: "Diabète de type 2", group: "Endocrinologie" },
  { code: "E03.9", label: "Hypothyroïdie", group: "Endocrinologie" },
  { code: "E66", label: "Obésité", group: "Endocrinologie" },
  { code: "E78.5", label: "Hyperlipidémie", group: "Métabolisme" },
  { code: "J45", label: "Asthme", group: "Pneumologie" },
  {
    code: "J44",
    label: "Bronchopneumopathie chronique obstructive",
    group: "Pneumologie",
  },
  { code: "J02.9", label: "Pharyngite aiguë", group: "Pneumologie" },
  { code: "J30.4", label: "Rhinite allergique", group: "Pneumologie" },
  { code: "G43.9", label: "Migraine", group: "Neurologie" },
  { code: "G47.3", label: "Apnée du sommeil", group: "Neurologie" },
  {
    code: "F41.1",
    label: "Trouble anxieux généralisé",
    group: "Santé mentale",
  },
  { code: "F32.9", label: "Épisode dépressif", group: "Santé mentale" },
  { code: "M19.9", label: "Arthrose", group: "Rhumatologie" },
  { code: "M54.5", label: "Lombalgie", group: "Rhumatologie" },
  { code: "M79.1", label: "Myalgie", group: "Rhumatologie" },
  { code: "N18.3", label: "Maladie rénale chronique, stade 3", group: "Néphrologie" },
  { code: "N39.0", label: "Infection urinaire", group: "Néphrologie" },
  { code: "K21.0", label: "Reflux gastro-œsophagien", group: "Gastroentérologie" },
  { code: "K29.7", label: "Gastrite", group: "Gastroentérologie" },
  { code: "D50.9", label: "Anémie ferriprive", group: "Hématologie" },
  { code: "L20.9", label: "Dermatite atopique", group: "Dermatologie" },
  { code: "L40.9", label: "Psoriasis", group: "Dermatologie" },
  { code: "H10.9", label: "Conjonctivite", group: "Ophtalmologie" },
  { code: "I49.9", label: "Trouble du rythme cardiaque, non précisé", group: "Cardiologie" },
  { code: "J18.9", label: "Pneumonie, sans précision", group: "Pneumologie" },
  { code: "J20.9", label: "Bronchite aiguë, sans précision", group: "Pneumologie" },
  { code: "L70.0", label: "Acné vulgaire", group: "Dermatologie" },
  { code: "L25.9", label: "Dermatite de contact, sans précision", group: "Dermatologie" },
  { code: "L50.9", label: "Urticaire, sans précision", group: "Dermatologie" },
  { code: "M06.9", label: "Polyarthrite rhumatoïde, sans précision", group: "Rhumatologie" },
  { code: "M10.9", label: "Goutte, sans précision", group: "Rhumatologie" },
  { code: "J01.9", label: "Sinusite aiguë, sans précision", group: "Pneumologie" },
  { code: "J03.9", label: "Amygdalite aiguë, sans précision", group: "Pneumologie" },
  { code: "J06.9", label: "Infection aiguë des voies respiratoires supérieures, sans précision", group: "Pneumologie" },
  { code: "L30.9", label: "Dermatite, sans précision", group: "Dermatologie" },
  { code: "M54.2", label: "Cervicalgie", group: "Rhumatologie" },
  { code: "M54.3", label: "Sciatique", group: "Rhumatologie" },
  { code: "N20.0", label: "Calcul du rein", group: "Néphrologie" },
  { code: "H52.1", label: "Myopie", group: "Ophtalmologie" },
  { code: "H52.2", label: "Astigmatisme", group: "Ophtalmologie" },
  { code: "H52.4", label: "Presbytie", group: "Ophtalmologie" },
  { code: "F41.9", label: "Trouble anxieux, sans précision", group: "Santé mentale" },
  { code: "K21.9", label: "Reflux gastro-œsophagien sans œsophagite", group: "Gastroentérologie" },
  { code: "K59.0", label: "Constipation", group: "Gastroentérologie" },
  { code: "B35.3", label: "Dermatophytose du pied", group: "Dermatologie" },
  { code: "B35.6", label: "Dermatophytose inguinale", group: "Dermatologie" },
  { code: "I83.9", label: "Varices des membres inférieurs sans ulcère ni inflammation", group: "Cardiologie" },
  { code: "H52.0", label: "Hypermétropie", group: "Ophtalmologie" },
  { code: "H50.9", label: "Strabisme, sans précision", group: "Ophtalmologie" },
  { code: "F41.0", label: "Trouble panique", group: "Santé mentale" },
  { code: "F42.9", label: "Trouble obsessionnel compulsif, sans précision", group: "Santé mentale" },
  { code: "Z00.0", label: "Examen médical général", group: "Prévention" },
  ...EXTRA_DIAGNOSES.map(([id, label, group]) => ({ code: `local-dx:${id}`, label, group })),
  ...clinicalDrive.rows.filter(item => item.source === "enrichissement" && item.type === "Diagnostic" && item.actif === "Oui").map(item => ({ code: `local-dx:drive:${item.identifiant_interne!.slice("demo-diagnosis:".length)}`, label: item.libellé!, group: item.groupe! })),
];

/** How much is handed over: a number of days or months, or a count of the medicine's containers. */
export type SupplyMode = "duration" | "quantity";

export type SupplyUnit = "days" | "months";

/** "30 days", "1 mois", "3 boxes" — the number and what it counts, as the prescription prints
    it. A quantity is counted in the medicine's own box. */
export function supplyLabel(
  mode: SupplyMode,
  amount: string,
  unit: SupplyUnit,
  container?: Container,
): string {
  const text = amount.trim();
  if (!text) return "";
  const counted = (one: string, many: string) =>
    `${text} ${text === "1" ? one : many}`;
  if (mode === "duration")
    return unit === "days" ? counted("jour", "jours") : counted("mois", "mois");
  return container
    ? counted(CONTAINERS[container].one, CONTAINERS[container].many)
    : text;
}

/** A patient checked in at the desk and sitting in the waiting room. */
export type WaitingEntry = {
  id: string;
  number?: number;
  patientId?: string;
  patient: string;
  doctorId: string;
  /** when the desk checked them in */
  arrived: string;
  /** minutes since check-in */
  waited: number;
  walkIn?: boolean;
  reason?: string;
  appointmentSlotId?: string;
};

/** The constants a nurse takes in the waiting room, before the doctor calls the patient in: what was
    measured, who took it, when, and the line they left for the doctor. It is filed under the
    patient's name — the board, the record and the consultation all read the same sheet. */
export type PreConsultation = {
  patient: string;
  patientId?: string;
  recordedAt?: string;
  /** Motif lié uniquement au passage ou rendez-vous courant. */
  reason?: string;
  reasonPassageId?: string;
  reasonSlotId?: string;
  reasonDoctorId?: string;
  reasonDate?: string;
  /** the member who took the readings */
  byId: string;
  /** 24 h clock, "09:18" */
  at: string;
  vitals: Vitals;
  /** a word for the doctor — "à jeun", "says the pain moved", "" */
  note: string;
};

/** The constants the practice already has this morning: one quiet, one the nurse flagged. The third
    patient of the room is still to be taken — that is the nurse's next job. */
export const PRECONSULTATIONS: Record<string, PreConsultation> = {
  "Sofia Rossi": {
    patient: "Sofia Rossi",
    byId: "m-4",
    at: "09:28",
    vitals: {
      bp: "148/94",
      pulse: "112",
      temp: "37.1",
      weight: "64",
      spo2: "95",
      resp: "22",
      height: "163",
      glucose: "1.18",
    },
    note: "Oppression thoracique, phrases courtes. La nébulisation réalisée dans la salle a légèrement amélioré les symptômes. Le Dr S. Bennett est informé.",
  },
  "Noah Bernard": {
    patient: "Noah Bernard",
    byId: "m-4",
    at: "09:24",
    vitals: {
      bp: "118/74",
      pulse: "72",
      temp: "36.6",
      weight: "81",
      spo2: "99",
      resp: "15",
      height: "179",
      glucose: "0.92",
    },
    note: "",
  },
};

/** The room a doctor runs today. Names and specialties come from the team roster. */
export type DoctorRoom = { doctorId: string; room: string };

/** A day of the clinic's week, for the schedule. */
export type ScheduleDay = {
  /** ISO day */
  date: string;
  /** "Mon" */
  weekday: string;
  /** "19" */
  day: string;
};

/** One day of the clinic's week: whether it opens, and between which two hours. */
export type ClinicDay = {
  on: boolean;
  /** 24 h clock, "08:00" */
  open: string;
  /** 24 h clock, "17:00" */
  close: string;
};

/** The clinic's week, Monday first — each day with its own span, so Saturday can be a morning.
    Set in Settings, drawn by the agenda: a shut day is hatched in the week view, and the hours
    outside a day's own span are pale inside its column. */
export type ClinicHours = {
  days: ClinicDay[];
};

/** The clinic's week in the order the settings and the agenda both read it. */
export const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export const DAY_NAMES = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
];

/** What the clinic works when the app starts: Monday to Friday 08:00–17:00, Saturday a morning
    09:00–12:00, Sunday shut. */
export const CLINIC_HOURS: ClinicHours = {
  days: [
    { on: true, open: "08:00", close: "17:00" },
    { on: true, open: "08:00", close: "17:00" },
    { on: true, open: "08:00", close: "17:00" },
    { on: true, open: "08:00", close: "17:00" },
    { on: true, open: "08:00", close: "17:00" },
    { on: true, open: "09:00", close: "12:00" },
    { on: false, open: "09:00", close: "12:00" },
  ],
};

/** "08:30" -> 510, minutes past midnight: how the agenda measures its day */
export function minutesOf(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/** 510 -> "08:30", the clock the settings print */
export function clockOf(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

/** "2026-10-19" -> 0 for a Monday … 6 for a Sunday: the index into `ClinicHours.days` */
export function weekdayIndex(date: string) {
  return (new Date(`${date}T00:00:00`).getDay() + 6) % 7;
}

/** The week as runs of equal hours: "Mon–Fri 08:00–17:00 · Sat 09:00–12:00" */
export function hoursLabel(days: ClinicDay[]) {
  const runs: { first: number; last: number; open: string; close: string }[] =
    [];
  days.forEach((day, index) => {
    if (!day.on) return;
    const last = runs[runs.length - 1];
    if (
      last &&
      last.last === index - 1 &&
      last.open === day.open &&
      last.close === day.close
    ) {
      last.last = index;
      return;
    }
    runs.push({ first: index, last: index, open: day.open, close: day.close });
  });
  return runs
    .map(({ first, last, open, close }) => {
      const name =
        first === last
          ? WEEKDAYS[first]
          : last - first > 1
            ? `${WEEKDAYS[first]}–${WEEKDAYS[last]}`
            : `${WEEKDAYS[first]}, ${WEEKDAYS[last]}`;
      return `${name} ${open}–${close}`;
    })
    .join(" · ");
}

/** how many hours a week the open days add up to */
export function weeklyHours(days: ClinicDay[]) {
  return days
    .filter((day) => day.on)
    .reduce(
      (total, day) => total + (minutesOf(day.close) - minutesOf(day.open)) / 60,
      0,
    );
}

/** One slot of the week: a consulting room, a day, a time — and who it is for, once booked. */
export type ScheduleSlot = {
  id: string;
  /** ISO day, always inside `schedule.week` */
  date: string;
  /** 24 h clock, "14:30" */
  time: string;
  doctorId: string;
  /** the patient of the appointment; absent while the slot is free */
  patientId?: string;
};

export type DashboardData = {
  brand: string;
  user: { name: string; photo: PhotoName; doctorId: string };
  nav: NavItem[];
  notifications: Notification[];
  patients: Patient[];
  members: Member[];
  waiting: {
    visits: Visit[];
    queue: WaitingEntry[];
    rooms: DoctorRoom[];
  };
  schedule: {
    week: ScheduleDay[];
    slots: ScheduleSlot[];
  };
  results: Result[];
};

/* ------------------------------------------------------------------------------------------
   The ledger. One invoice is one billed visit; its total is the amount owed by the patient.
------------------------------------------------------------------------------------------ */

/** How an invoice payment was collected from the patient. */
export type PaymentMethod = "card" | "cash" | "transfer";
export const REVENUE_MODE = "individual" as const;
export type RevenueMode = typeof REVENUE_MODE;
export type InvoicePaymentAllocation = { doctorId: string; amount: number };
export type InvoicePayment = {
  id: string;
  amount: number;
  method?: PaymentMethod;
  paidOn: string;
  mode: RevenueMode;
  /** Exactly one beneficiary: the doctor recorded on the invoice. */
  allocations: [InvoicePaymentAllocation];
};

/** What the clinic billed for one visit. */
/** Tarif personnel de démonstration, en dinars entiers. */
export type MedicalAct = { id: string; doctorId: string; name: string; price: number };

/** Exemples fictifs pour la session : ils ne constituent pas des tarifs officiels. */
export const DEMO_MEDICAL_ACTS: MedicalAct[] = [
  { id: "demo-act-cardio-consult", doctorId: "m-1", name: "Consultation de cardiologie", price: 4000 },
  { id: "demo-act-cardio-followup", doctorId: "m-1", name: "Consultation de suivi cardiologique", price: 3000 },
  { id: "demo-act-cardio-ecg", doctorId: "m-1", name: "Électrocardiogramme", price: 2500 },
  { id: "demo-act-derm-consult", doctorId: "m-2", name: "Consultation de dermatologie", price: 4000 },
  { id: "demo-act-derm-followup", doctorId: "m-2", name: "Consultation de suivi dermatologique", price: 3000 },
  { id: "demo-act-derm-exam", doctorId: "m-2", name: "Examen dermatoscopique", price: 2500 },
];
/** Copie figée de la ligne au moment de la facturation. */
export type InvoiceActLine = { actId: string; name: string; unitPrice: number; quantity: number };

export type Invoice = {
  id: string;
  /** the number on the paper bill */
  number: string;
  patientId: string;
  patient: string;
  doctorId: string;
  /** Consultation associée, pour les factures créées pendant cette session. */
  consultId?: string;
  /** Titulaire auquel le médecin remplaçant était rattaché lors de l’émission. */
  replacementForDoctorId?: string;
  /** what the visit was for, "Consultation · migraine" */
  act: string;
  lines?: InvoiceActLine[];
  kind: InvoiceKind;
  /** ISO day of the visit */
  date: string;
  time: string;
  /** the full amount due from the patient, in DA */
  total: number;
  /** amount the patient has already paid, in DA */
  paid?: number;
  /** Last recorded payment, retained as a quick summary alongside the payment ledger. */
  method?: PaymentMethod;
  paidOn?: string;
  /** Each payment keeps its amount, date and individual attribution when it was collected. */
  payments?: InvoicePayment[];
};

/** The four kinds of act the ledger groups its revenue by. */
export type InvoiceKind = "consult" | "imaging" | "labs" | "procedure";

/** Where an invoice stands: settled, still inside its day, or past it. */
export type InvoiceStatus = "paid" | "pending" | "overdue";

/** The explicit total wins; old invoices with only a method were fully paid. */
export function paidOf(invoice: Pick<Invoice, "total" | "paid" | "method" | "payments">): number {
  const recorded = invoice.payments?.reduce((sum, payment) => sum + payment.amount, 0) ?? 0;
  const amount = invoice.paid ?? (invoice.payments?.length ? recorded : invoice.method ? invoice.total : 0);
  return Number.isFinite(amount) ? Math.max(0, Math.min(invoice.total, amount)) : 0;
}

/** What the patient still owes: the full invoice amount minus payments already recorded. */
export function owedOf(invoice: Invoice): number {
  return invoice.total - paidOf(invoice);
}

/** Individual payment history, including old summary-only receipts without losing a prior balance. */
export function invoicePayments(invoice: Invoice): InvoicePayment[] {
  const payments: InvoicePayment[] = (invoice.payments ?? []).map(payment => ({
    ...payment,
    mode: REVENUE_MODE,
    allocations: [{ doctorId: invoice.doctorId, amount: payment.amount }],
  }));
  const recorded = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const remaining = paidOf(invoice) - recorded;
  if (remaining > 0) {
    const base = `legacy-${invoice.id}`;
    let id = base, sequence = 1;
    while (payments.some(payment => payment.id === id)) id = `${base}-${++sequence}`;
    payments.unshift({
      id,
      amount: remaining,
      method: payments.length ? undefined : invoice.method,
      paidOn: payments.length ? invoice.date : invoice.paidOn ?? invoice.date,
      mode: REVENUE_MODE,
      allocations: [{ doctorId: invoice.doctorId, amount: remaining }],
    });
  }
  return payments;
}

/** Settled when nothing is left owed; overdue once its day is behind the app's today. */
export function invoiceStatusOf(invoice: Invoice): InvoiceStatus {
  if (owedOf(invoice) <= 0) return "paid";
  // Les nouvelles factures n’ont pas d’échéance : ne pas les déclarer en retard automatiquement.
  if (invoice.consultId) return "pending";
  return invoice.date < APP_TODAY ? "overdue" : "pending";
}

/** Every visit billed this month; the ledger screen filters them by period and status. */
export const invoices: Invoice[] = [
  {
    id: "inv-01",
    number: "INV-2026-0127",
    patientId: "p-1",
    patient: "Amira Haddad",
    doctorId: "m-1",
    kind: "consult",
    act: "Consultation · suivi du diabète",
    date: "2026-10-19",
    time: "08:40",
    total: 4000,
    method: "card",
    paidOn: "2026-10-19",
  },
  {
    id: "inv-02",
    number: "INV-2026-0128",
    patientId: "p-13",
    patient: "Salima Benali",
    doctorId: "m-3",
    kind: "consult",
    act: "Spirométrie et consultation",
    date: "2026-10-19",
    time: "09:05",
    total: 6500,
  },
  {
    id: "inv-03",
    number: "INV-2026-0129",
    patientId: "p-24",
    patient: "Yacine Brahimi",
    doctorId: "m-1",
    kind: "consult",
    act: "Consultation · suivi de la goutte",
    date: "2026-10-19",
    time: "09:20",
    total: 4000,
    method: "cash",
    paidOn: "2026-10-19",
  },
  {
    id: "inv-04",
    number: "INV-2026-0130",
    patientId: "p-10",
    patient: "Julien Marchand",
    doctorId: "m-1",
    kind: "imaging",
    act: "Radiographie · rachis lombaire",
    date: "2026-10-19",
    time: "10:05",
    total: 6000,
    method: "card",
    paidOn: "2026-10-19",
  },
  {
    id: "inv-05",
    number: "INV-2026-0131",
    patientId: "p-6",
    patient: "Noah Bernard",
    doctorId: "m-2",
    kind: "consult",
    act: "Consultation · eczéma",
    date: "2026-10-19",
    time: "10:40",
    total: 3500,
  },
  {
    id: "inv-06",
    number: "INV-2026-0132",
    patientId: "p-19",
    patient: "Leila Amrani",
    doctorId: "m-3",
    kind: "consult",
    act: "Consultation · suivi de l’asthme",
    date: "2026-10-19",
    time: "11:30",
    total: 3500,
    method: "card",
    paidOn: "2026-10-19",
  },
  {
    id: "inv-07",
    number: "INV-2026-0133",
    patientId: "p-8",
    patient: "Clara Petit",
    doctorId: "m-1",
    kind: "labs",
    act: "Bilan sanguin · anémie",
    date: "2026-10-20",
    time: "10:15",
    total: 5500,
  },
  {
    id: "inv-08",
    number: "INV-2026-0134",
    patientId: "p-16",
    patient: "Mehdi Saidi",
    doctorId: "m-1",
    kind: "consult",
    act: "Consultation · hypertension",
    date: "2026-10-20",
    time: "11:30",
    total: 4000,
  },
  {
    id: "inv-09",
    number: "INV-2026-0135",
    patientId: "p-23",
    patient: "Inès Tabet",
    doctorId: "m-2",
    kind: "consult",
    act: "Consultation · psoriasis",
    date: "2026-10-21",
    time: "09:30",
    total: 3500,
  },
  {
    id: "inv-10",
    number: "INV-2026-0136",
    patientId: "p-5",
    patient: "Idris Bensalem",
    doctorId: "m-1",
    kind: "procedure",
    act: "Infiltration du genou",
    date: "2026-10-21",
    time: "13:20",
    total: 7500,
  },
  {
    id: "inv-11",
    number: "INV-2026-0137",
    patientId: "p-11",
    patient: "Nadia Zerrouki",
    doctorId: "m-1",
    kind: "labs",
    act: "Test de tolérance au glucose",
    date: "2026-10-21",
    time: "10:45",
    total: 4500,
  },
  {
    id: "inv-12",
    number: "INV-2026-0138",
    patientId: "p-14",
    patient: "Thomas Girard",
    doctorId: "m-1",
    kind: "consult",
    act: "Consultation · migraine",
    date: "2026-10-22",
    time: "08:45",
    total: 3500,
  },
  {
    id: "inv-13",
    number: "INV-2026-0139",
    patientId: "p-3",
    patient: "Sofia Rossi",
    doctorId: "m-3",
    kind: "consult",
    act: "Consultation · asthme",
    date: "2026-10-22",
    time: "16:00",
    total: 3500,
  },
  {
    id: "inv-14",
    number: "INV-2026-0140",
    patientId: "p-7",
    patient: "Farid Meziane",
    doctorId: "m-1",
    kind: "labs",
    act: "Créatinine et électrolytes",
    date: "2026-10-23",
    time: "09:00",
    total: 4800,
  },
  {
    id: "inv-15",
    number: "INV-2026-0141",
    patientId: "p-4",
    patient: "Yasmine Kaci",
    doctorId: "m-1",
    kind: "consult",
    act: "Consultation · migraine",
    date: "2026-10-23",
    time: "11:00",
    total: 4000,
  },
  {
    id: "inv-16",
    number: "INV-2026-0142",
    patientId: "p-2",
    patient: "Lucas Moreau",
    doctorId: "m-1",
    kind: "consult",
    act: "Consultation · hypertension",
    date: "2026-10-24",
    time: "09:00",
    total: 4000,
  },
  {
    id: "inv-17",
    number: "INV-2026-0143",
    patientId: "p-12",
    patient: "Hugo Lefèvre",
    doctorId: "m-1",
    kind: "consult",
    act: "Consultation · reflux gastro-œsophagien",
    date: "2026-10-16",
    time: "10:20",
    total: 3500,
    method: "card",
    paidOn: "2026-10-16",
  },
  {
    id: "inv-18",
    number: "INV-2026-0144",
    patientId: "p-17",
    patient: "Élodie Roux",
    doctorId: "m-2",
    kind: "consult",
    act: "Consultation · poussée d’eczéma",
    date: "2026-10-16",
    time: "14:30",
    total: 3500,
  },
  {
    id: "inv-19",
    number: "INV-2026-0145",
    patientId: "p-16",
    patient: "Mehdi Saidi",
    doctorId: "m-1",
    kind: "consult",
    act: "Consultation · hypertension",
    date: "2026-10-15",
    time: "09:15",
    total: 4000,
    method: "cash",
    paidOn: "2026-10-15",
  },
  {
    id: "inv-20",
    number: "INV-2026-0146",
    patientId: "p-9",
    patient: "Rania Bouzid",
    doctorId: "m-1",
    kind: "labs",
    act: "Bilan thyroïdien (TSH)",
    date: "2026-10-15",
    time: "11:00",
    total: 4800,
    method: "transfer",
    paidOn: "2026-10-15",
  },
  {
    id: "inv-21",
    number: "INV-2026-0147",
    patientId: "p-20",
    patient: "Victor Adam",
    doctorId: "m-1",
    kind: "procedure",
    act: "Contrôle de la plaie et pansement",
    date: "2026-10-14",
    time: "15:40",
    total: 3000,
  },
  {
    id: "inv-22",
    number: "INV-2026-0148",
    patientId: "p-21",
    patient: "Samira Ould Ali",
    doctorId: "m-3",
    kind: "imaging",
    act: "Radiographie thoracique",
    date: "2026-10-14",
    time: "10:10",
    total: 6000,
    method: "card",
    paidOn: "2026-10-14",
  },
  {
    id: "inv-23",
    number: "INV-2026-0149",
    patientId: "p-22",
    patient: "Paul Mercier",
    doctorId: "m-1",
    kind: "imaging",
    act: "ECG + Holter",
    date: "2026-10-13",
    time: "12:25",
    total: 8000,
  },
  {
    id: "inv-24",
    number: "INV-2026-0150",
    patientId: "p-18",
    patient: "Karim Haddad",
    doctorId: "m-1",
    kind: "consult",
    act: "Consultation · diabète",
    date: "2026-10-12",
    time: "09:50",
    total: 4000,
    method: "card",
    paidOn: "2026-10-12",
  },
  {
    id: "inv-25",
    number: "INV-2026-0151",
    patientId: "p-3",
    patient: "Sofia Rossi",
    doctorId: "m-3",
    kind: "consult",
    act: "Consultation · asthme",
    date: "2026-10-09",
    time: "16:20",
    total: 3500,
    method: "cash",
    paidOn: "2026-10-09",
  },
  {
    id: "inv-26",
    number: "INV-2026-0152",
    patientId: "p-4",
    patient: "Yasmine Kaci",
    doctorId: "m-1",
    kind: "consult",
    act: "Consultation · migraine",
    date: "2026-09-30",
    time: "11:10",
    total: 4000,
  },
  {
    id: "inv-27",
    number: "INV-2026-0153",
    patientId: "p-13",
    patient: "Salima Benali",
    doctorId: "m-1",
    kind: "imaging",
    act: "Ostéodensitométrie",
    date: "2026-09-24",
    time: "09:30",
    total: 7000,
    method: "transfer",
    paidOn: "2026-09-24",
  },
  {
    id: "inv-28",
    number: "INV-2026-0154",
    patientId: "p-1",
    patient: "Amira Haddad",
    doctorId: "m-1",
    kind: "labs",
    act: "Bilan de l’HbA1c",
    date: "2026-09-22",
    time: "08:50",
    total: 5200,
    method: "card",
    paidOn: "2026-09-22",
  },
  {
    id: "inv-29",
    number: "INV-2026-0155",
    patientId: "p-7",
    patient: "Farid Meziane",
    doctorId: "m-1",
    kind: "consult",
    act: "Consultation · suivi rénal",
    date: "2026-09-18",
    time: "14:15",
    total: 4000,
    method: "cash",
    paidOn: "2026-09-18",
  },
];

export const dashboard: DashboardData = {
  brand: "SmartClinic",
  /* the account the app is signed in as, and the doctor it is: the menu in the corner is their own */
  user: { name: "George", photo: "avatar-george", doctorId: "m-1" },
  nav: [
    { label: "Schedule", href: "#" },
    { label: "Waiting", href: "#" },
    { label: "My patients", href: "#" },
    { label: "Team", href: "#" },
    { label: "Finances", href: "#" },
    { label: "Settings", href: "#" },
  ],
  patients: [
    {
      id: "p-1",
      name: "Amira Haddad",
      photo: "/assets/patients/amira.jpg",
      condition: "Diabète de type 2",
      age: 58,
      nextVisit: "21 oct.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0182",
    },
    {
      id: "p-2",
      name: "Lucas Moreau",
      photo: "/assets/patients/lucas.jpg",
      condition: "Hypertension essentielle",
      age: 64,
      nextVisit: "24 oct.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0155",
    },
    {
      id: "p-3",
      name: "Sofia Rossi",
      condition: "Asthme",
      age: 31,
      nextVisit: "23 oct.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0131",
    },
    {
      id: "p-4",
      name: "Yasmine Kaci",
      condition: "Migraine",
      age: 27,
      nextVisit: "05 nov.",
      practiceRelationship: "new",
      mrn: "PAT-2026-0124",
    },
    {
      id: "p-5",
      name: "Idris Bensalem",
      condition: "Non renseigné",
      age: 41,
      nextVisit: "22 oct.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0098",
    },
    {
      id: "p-6",
      name: "Noah Bernard",
      condition: "Dermatite, sans précision",
      age: 8,
      nextVisit: "20 oct.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0071",
    },
    {
      id: "p-7",
      name: "Farid Meziane",
      condition: "Non renseigné",
      age: 71,
      nextVisit: "14 nov.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0064",
    },
    {
      id: "p-8",
      name: "Clara Petit",
      condition: "Anémie, sans précision",
      age: 34,
      nextVisit: "15 nov.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0058",
    },
    {
      id: "p-9",
      name: "Rania Bouzid",
      condition: "Hypothyroïdie",
      age: 45,
      nextVisit: "16 nov.",
      practiceRelationship: "new",
      mrn: "PAT-2026-0051",
    },
    {
      id: "p-10",
      name: "Julien Marchand",
      condition: "Lombalgie",
      age: 52,
      nextVisit: "18 nov.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0047",
    },
    {
      id: "p-11",
      name: "Nadia Zerrouki",
      condition: "Diabète gestationnel",
      age: 29,
      nextVisit: "19 oct.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0043",
    },
    {
      id: "p-12",
      name: "Hugo Lefèvre",
      condition: "Reflux gastro-œsophagien",
      age: 38,
      nextVisit: "20 nov.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0039",
    },
    {
      id: "p-13",
      name: "Salima Benali",
      condition: "Ostéoporose",
      age: 66,
      nextVisit: "21 nov.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0035",
    },
    {
      id: "p-14",
      name: "Thomas Girard",
      condition: "Migraine",
      age: 24,
      nextVisit: "22 nov.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0031",
    },
    {
      id: "p-15",
      name: "Aicha Khemis",
      condition: "Bronchopneumopathie chronique obstructive",
      age: 62,
      nextVisit: "20 oct.",
      practiceRelationship: "new",
      mrn: "PAT-2026-0028",
    },
    {
      id: "p-16",
      name: "Mehdi Saidi",
      condition: "Hypertension essentielle",
      age: 57,
      nextVisit: "24 nov.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0024",
    },
    {
      id: "p-17",
      name: "Élodie Roux",
      condition: "Dermatite, sans précision",
      age: 19,
      nextVisit: "19 oct.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0021",
    },
    {
      id: "p-18",
      name: "Karim Haddad",
      condition: "Diabète de type 2",
      age: 61,
      nextVisit: "26 nov.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0018",
    },
    {
      id: "p-19",
      name: "Leila Amrani",
      condition: "Asthme",
      age: 36,
      nextVisit: "22 oct.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0015",
    },
    {
      id: "p-20",
      name: "Victor Adam",
      condition: "Non renseigné",
      age: 44,
      nextVisit: "28 nov.",
      practiceRelationship: "new",
      mrn: "PAT-2026-0012",
    },
    {
      id: "p-21",
      name: "Samira Ould Ali",
      condition: "Anémie, sans précision",
      age: 48,
      nextVisit: "29 nov.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0009",
    },
    {
      id: "p-22",
      name: "Paul Mercier",
      condition: "Trouble du rythme cardiaque, non précisé",
      age: 70,
      nextVisit: "19 oct.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0007",
    },
    {
      id: "p-23",
      name: "Inès Tabet",
      condition: "Psoriasis",
      age: 33,
      nextVisit: "22 oct.",
      practiceRelationship: "known",
      mrn: "PAT-2026-0005",
    },
    {
      id: "p-24",
      name: "Yacine Brahimi",
      photo: "/assets/patients/yacine.jpg",
      condition: "Goutte, sans précision",
      age: 55,
      nextVisit: "02 déc.",
      practiceRelationship: "new",
      mrn: "PAT-2026-0002",
    },
  ],
  members: [
    {
      id: "m-1",
      name: "Alexander Vance",
      role: "doctor",
      ordre: "16/13638",
      unit: "Cardiologie",
      email: "a.vance@smartclinic.co",
      phone: "+213 660 11 22 33",
      status: "on-shift",
      since: "2019",
      /* the portrait the cabinet ships with for its principal doctor; the Team screen can replace
         it with one off the clinic's own machine, and take it off again */
      photo: "/assets/avatar-alexander.jpg",
      /* the cabinet is his: he hires, grants and changes the clinic */
      principal: true,
    },
    {
      id: "m-2",
      name: "Olivia Bennett",
      role: "doctor",
      unit: "Dermatologie",
      email: "o.bennett@smartclinic.co",
      phone: "+213 660 11 22 44",
      status: "on-shift",
      since: "2021",
    },
    {
      id: "m-4",
      name: "Karim Belkacem",
      role: "nurse",
      unit: "Poste de triage",
      email: "k.belkacem@smartclinic.co",
      phone: "+213 661 44 55 66",
      status: "on-shift",
      since: "2023",
    },
  ],
  waiting: {
    /* The board is the 09:00 snapshot: two slots closed, one patient in with Dr. Bennett,
       three in the room, the rest of the morning still to come. */
    visits: [
      {
        id: "v-1",
        time: "08:30",
        patient: "Paul Mercier",
        reason: "Suivi de l’arythmie",
        doctorId: "m-1",
        state: "done",
      },
      {
        id: "v-2",
        time: "08:50",
        patient: "Élodie Roux",
        reason: "Poussée d’eczéma",
        doctorId: "m-2",
        state: "done",
      },
      {
        id: "v-3",
        time: "09:10",
        patient: "Aicha Khemis",
        reason: "Suivi de la BPCO",
        doctorId: "m-2",
        state: "in-consult",
      },
      {
        id: "v-4",
        time: "09:30",
        patient: "Lucas Moreau",
        reason: "Contrôle de la tension artérielle",
        doctorId: "m-1",
        state: "waiting",
      },
      {
        id: "v-5",
        time: "09:40",
        patient: "Noah Bernard",
        reason: "Suivi de l’eczéma",
        doctorId: "m-2",
        state: "waiting",
      },
      {
        id: "v-6",
        time: "09:50",
        patient: "Sofia Rossi",
        reason: "Suivi de l’asthme",
        doctorId: "m-2",
        state: "waiting",
      },
      {
        id: "v-7",
        time: "10:10",
        patient: "Mehdi Saidi",
        reason: "Suivi de l’hypertension",
        doctorId: "m-1",
        state: "upcoming",
      },
      {
        id: "v-8",
        time: "10:20",
        patient: "Inès Tabet",
        reason: "Suivi du psoriasis",
        doctorId: "m-2",
        state: "upcoming",
      },
      {
        id: "v-9",
        time: "10:40",
        patient: "Leila Amrani",
        reason: "Spirométrie",
        doctorId: "m-2",
        state: "upcoming",
      },
    ],
    queue: [
      {
        id: "w-1",
        patient: "Lucas Moreau",
        doctorId: "m-1",
        arrived: "09:18",
        waited: 12,
      },
      {
        id: "w-2",
        patient: "Noah Bernard",
        doctorId: "m-2",
        arrived: "09:22",
        waited: 8,
      },
      {
        id: "w-3",
        patient: "Sofia Rossi",
        doctorId: "m-2",
        arrived: "09:26",
        waited: 4,
      },
    ],
    rooms: [
      { doctorId: "m-1", room: "Salle 1" },
      { doctorId: "m-2", room: "Salle 2" },
    ],
  },
  schedule: {
    /* The week of Monday 19 Oct: the two doctors take turns, Saturday is a morning clinic and
       Sunday is shut in CLINIC_HOURS. Eleven slots hold an appointment (the day the patient's
       `nextVisit` promises) and five are still free; each appointment sits with the doctor who
       follows the patient in their dossier. */
    week: [
      { date: "2026-10-19", weekday: "Mon", day: "19" },
      { date: "2026-10-20", weekday: "Tue", day: "20" },
      { date: "2026-10-21", weekday: "Wed", day: "21" },
      { date: "2026-10-22", weekday: "Thu", day: "22" },
      { date: "2026-10-23", weekday: "Fri", day: "23" },
      { date: "2026-10-24", weekday: "Sat", day: "24" },
      { date: "2026-10-25", weekday: "Sun", day: "25" },
    ],
    slots: [
      /* Today, patient by patient: the Day tab is this list. Two of them are the patients the
         waiting board already has in the building at 08:30 and 08:50. */
      {
        id: "sl-14",
        date: "2026-10-19",
        time: "08:30",
        doctorId: "m-1",
        patientId: "p-22",
      },
      {
        id: "sl-15",
        date: "2026-10-19",
        time: "08:50",
        doctorId: "m-2",
        patientId: "p-17",
      },
      {
        id: "sl-16",
        date: "2026-10-19",
        time: "10:20",
        doctorId: "m-2",
        patientId: "p-11",
      },
      { id: "sl-01", date: "2026-10-19", time: "14:30", doctorId: "m-1" },
      { id: "sl-02", date: "2026-10-19", time: "15:10", doctorId: "m-2" },
      {
        id: "sl-03",
        date: "2026-10-20",
        time: "09:00",
        doctorId: "m-2",
        patientId: "p-6",
      },
      { id: "sl-04", date: "2026-10-20", time: "11:30", doctorId: "m-1" },
      {
        id: "sl-05",
        date: "2026-10-20",
        time: "14:00",
        doctorId: "m-2",
        patientId: "p-15",
      },
      {
        id: "sl-06",
        date: "2026-10-21",
        time: "09:30",
        doctorId: "m-1",
        patientId: "p-1",
      },
      { id: "sl-07", date: "2026-10-21", time: "10:15", doctorId: "m-2" },
      {
        id: "sl-08",
        date: "2026-10-22",
        time: "08:45",
        doctorId: "m-2",
        patientId: "p-23",
      },
      {
        id: "sl-09",
        date: "2026-10-22",
        time: "13:20",
        doctorId: "m-1",
        patientId: "p-5",
      },
      {
        id: "sl-10",
        date: "2026-10-22",
        time: "16:00",
        doctorId: "m-2",
        patientId: "p-19",
      },
      {
        id: "sl-11",
        date: "2026-10-23",
        time: "09:00",
        doctorId: "m-2",
        patientId: "p-3",
      },
      { id: "sl-12", date: "2026-10-23", time: "11:00", doctorId: "m-2" },
      {
        id: "sl-13",
        date: "2026-10-24",
        time: "09:00",
        doctorId: "m-1",
        patientId: "p-2",
      },
    ],
  },
  // Aucun document initial : les pièces du dossier sont créées uniquement pendant la session.
  results: [],
  notifications: [
    {
      id: "reminder",
      title: "Rendez-vous demain à 10 h 30",
      body: "Dr Alexander Vance · Cardiologie",
      time: "1 h",
      unread: true,
    },
    {
      id: "package",
      title: "Forfait bilan de santé renouvelé",
      body: "Valable jusqu’au 19 oct. 2027",
      time: "Hier",
      unread: false,
    },
  ],
};

/**
 * The rest of a patient's dossier — what the record shows beyond the row in "My patients". Filed
 * separately so the panel stays a light list; a record added during the session simply has no
 * entry here and falls back to what the desk typed.
 */
export type PatientFile = {
  /** ISO day of birth */
  born?: string;
  sex?: string;
  /** where the patient lives, as the ordonnance prints it */
  address?: string;
  phone?: string;
  email?: string;
  /** blood group, "A+" … */
  blood?: string;
  allergies?: Allergen[];
  /** what the patient went through — active, or cured */
  pathologies?: Pathology[];
  /** the doctor who follows the patient */
  doctorId?: string;
  /** "Mar 2021" */
  since?: string;
  notes?: string;
};

/** An allergen gets its id as the record creates it, so a list can be edited by id, not by name. */
let allergenSeq = 0;
export const allergen = (
  name: string,
  kind: Allergen["kind"],
  reaction: string,
  since: string,
  doctorId = "m-1",
): Allergen => ({
  id: `al-${++allergenSeq}`,
  name,
  kind,
  reaction,
  since,
  doctorId,
});

export const patientFiles: Record<string, PatientFile> = {
  "p-1": {
    born: "1968-03-14",
    sex: "Femme",
    address: "22 Rue Larhi Ben M'hidi, Constantine",
    phone: "+213 550 12 34 56",
    email: "amira.haddad@gmail.com",
    blood: "A+",
    allergies: [
      allergen("Pénicilline", "allergy", "Éruption cutanée et gonflement", "2021-03-15"),
      allergen(
        "Gluten",
        "intolerance",
        "Réaction non précisée",
        "2026-12-09",
        "m-1",
      ),
    ],
    doctorId: "m-1",
    since: "mars 2021",
    notes: "Metformine 1 000 mg deux fois par jour ; HbA1c à 7,1 %.",
    /* three things she went through: two still running, one cured a long time ago */
    pathologies: [
      {
        id: "pa-1",
        diagnosisId: "DIA-0005",
        name: "Diabète de type 2",
        events: [
          {
            id: "pe-1",
            date: "2019-06-02",
            time: "10:15",
            kind: "diagnosed",
            note: "Glycémie à jeun à 9,4 mmol/L, HbA1c à 8,2 %.",
            doctorId: "m-1",
          },
          {
            id: "pe-2",
            date: "2026-10-19",
            time: "08:40",
            kind: "treated",
            note: "Metformine à 1 000 mg deux fois par jour ; HbA1c ramenée à 7,1 %.",
            doctorId: "m-1",
          },
          { id: "pe-status-1", date: "2026-10-19", time: "08:40", kind: "status-changed", clinicalStatus: "active", note: "Pathologie en cours de suivi.", doctorId: "m-1" },
        ],
      },
      {
        id: "pa-2",
        diagnosisId: "DIA-0001",
        name: "Hypertension essentielle",
        events: [
          {
            id: "pe-3",
            date: "2021-03-14",
            time: "09:05",
            kind: "diagnosed",
            note: "Tension à 148/94 sur trois mesures ; traitement par périndopril instauré.",
            doctorId: "m-1",
          },
          { id: "pe-status-2", date: "2021-03-14", time: "09:05", kind: "status-changed", clinicalStatus: "active", note: "Pathologie en cours de suivi.", doctorId: "m-1" },
        ],
      },
      {
        id: "pa-3",
        diagnosisId: "DIA-0692",
        name: "Appendicite aiguë",
        events: [
          {
            id: "pe-4",
            date: "1998-04-11",
            time: "02:30",
            kind: "diagnosed",
            note: "Hospitalisation durant la nuit, intervention à 06 h 00.",
            doctorId: "m-2",
          },
          {
            id: "pe-5",
            date: "1998-05-02",
            time: "09:00",
            kind: "status-changed",
            clinicalStatus: "resolved",
            note: "Plaie cicatrisée, suivi postopératoire terminé.",
            doctorId: "m-2",
          },
        ],
      },
    ],
  },
  "p-2": {
    born: "1962-07-02",
    sex: "Homme",
    address: "5 Cité des Jardins, Bloc B, Sétif",
    phone: "+213 550 22 45 10",
    email: "lucas.moreau@gmail.com",
    blood: "O+",
    allergies: [],
    doctorId: "m-1",
    since: "janv. 2021",
    notes: "Tension moyenne de 128/82 sous périndopril.",
  },
  "p-3": {
    born: "1995-01-27",
    sex: "Femme",
    address: "14 Rue de la Liberté, Alger",
    phone: "+213 551 33 21 08",
    email: "sofia.rossi@gmail.com",
    blood: "B+",
    allergies: [
      allergen(
        "Acariens",
        "allergy",
        "Rhinite, éternuements le matin",
        "2022-09-15",
      ),
    ],
    doctorId: "m-3",
    since: "sept. 2022",
    notes: "Asthme bien contrôlé ; salbutamol si besoin, débit expiratoire de pointe à 480 L/min.",
    pathologies: [
      {
        id: "pa-4",
        diagnosisId: "DIA-0009",
        name: "Asthme",
        events: [
          {
            id: "pe-6",
            date: "2016-11-03",
            time: "16:40",
            kind: "diagnosed",
            note: "Déclenché par l’effort ; débit expiratoire de pointe à 440 L/min.",
            doctorId: "m-3",
          },
          {
            id: "pe-7",
            date: "2026-09-15",
            time: "09:40",
            kind: "treated",
            note: "Contrôlé par Ventoline seule.",
            doctorId: "m-3",
          },
          { id: "pe-status-4", date: "2026-09-15", time: "09:40", kind: "status-changed", clinicalStatus: "active", note: "Pathologie en cours de suivi.", doctorId: "m-3" },
        ],
      },
    ],
  },
  "p-4": {
    born: "1999-05-09",
    sex: "Femme",
    address: "8 Rue des Oliviers, Béjaïa",
    phone: "+213 551 90 44 12",
    email: "y.kaci@gmail.com",
    blood: "A-",
    allergies: [
      allergen(
        "Ibuprofène",
        "allergy",
        "Respiration sifflante et oppression thoracique",
        "2019-07-15",
      ),
      allergen("Nickel", "intolerance", "Démangeaisons sous une montre", "2023-01-15"),
    ],
    doctorId: "m-1",
    since: "févr. 2023",
    notes: "Deux crises par mois ; sumatriptan dès l’apparition des symptômes.",
  },
  "p-5": {
    born: "1985-08-18",
    sex: "Homme",
    address: "31 Boulevard du 1er Novembre, Sétif",
    phone: "+213 552 66 30 21",
    email: "idris.bensalem@gmail.com",
    blood: "AB+",
    allergies: [],
    doctorId: "m-1",
    since: "juin 2025",
    notes: "Ligament croisé antérieur gauche opéré le 12 juin ; kinésithérapie deux fois par semaine.",
  },
  "p-6": {
    born: "2018-04-03",
    sex: "Homme",
    phone: "+213 553 12 77 64",
    email: "bernard.family@gmail.com",
    blood: "O-",
    allergies: [
      allergen("Laine", "intolerance", "Démangeaisons au contact", "2018-11-15"),
      allergen("Savon parfumé", "intolerance", "Peau rouge et sèche", "2020-03-15"),
    ],
    doctorId: "m-2",
    since: "oct. 2024",
    notes: "Émollient deux fois par jour ; conduite à tenir en cas de poussée communiquée aux parents.",
  },
  "p-7": {
    born: "1955-02-21",
    sex: "Homme",
    phone: "+213 553 48 09 33",
    email: "f.meziane@gmail.com",
    blood: "B-",
    allergies: [
      allergen(
        "Produit de contraste",
        "allergy",
        "Urticaire ; sensation de gorge serrée une fois",
        "2017-02-15",
      ),
    ],
    doctorId: "m-1",
    since: "avr. 2020",
    notes: "Stade 3b ; créatinine à 168 µmol/L, suivi tous les trois mois.",
  },
  "p-8": {
    born: "1992-08-12",
    sex: "Femme",
    phone: "+213 554 21 65 87",
    email: "clara.petit@gmail.com",
    blood: "O+",
    allergies: [
      allergen("Sels de fer", "intolerance", "Nausées et crampes abdominales", "2022-04-15"),
    ],
    doctorId: "m-1",
    since: "nov. 2025",
    notes: "Ferritine à 9 µg/L ; supplémentation en fer par voie orale instaurée, contrôle dans six semaines.",
  },
  "p-9": {
    born: "1981-06-30",
    sex: "Femme",
    phone: "+213 554 77 12 40",
    email: "rania.bouzid@gmail.com",
    blood: "A+",
    allergies: [],
    doctorId: "m-1",
    since: "juil. 2019",
    notes: "Lévothyroxine 75 µg ; TSH à 2,4 mUI/L.",
  },
  "p-10": {
    born: "1974-03-08",
    sex: "Homme",
    phone: "+213 555 09 88 26",
    email: "j.marchand@gmail.com",
    blood: "A-",
    allergies: [],
    doctorId: "m-1",
    since: "mai 2024",
    notes: "Douleur mécanique ; kinésithérapie, réévaluation dans six semaines.",
  },
  "p-11": {
    born: "1997-09-24",
    sex: "Femme",
    phone: "+213 555 61 43 19",
    email: "nadia.zerrouki@gmail.com",
    blood: "B+",
    allergies: [],
    doctorId: "m-1",
    since: "août 2026",
    notes: "Grossesse de 28 semaines ; carnet glycémique à chaque consultation.",
  },
  "p-12": {
    born: "1988-10-05",
    sex: "Homme",
    phone: "+213 556 34 27 90",
    email: "hugo.lefevre@gmail.com",
    blood: "O+",
    allergies: [],
    doctorId: "m-1",
    since: "mars 2023",
    notes: "Oméprazole 20 mg ; disparition des symptômes nocturnes.",
  },
  "p-13": {
    born: "1960-01-16",
    sex: "Femme",
    phone: "+213 556 88 55 02",
    email: "salima.benali@gmail.com",
    blood: "AB-",
    allergies: [],
    doctorId: "m-1",
    since: "oct. 2021",
    notes: "Ostéodensitométrie : T-score −2,6 ; calcium et vitamine D chaque jour.",
  },
  "p-14": {
    born: "2002-07-19",
    sex: "Homme",
    phone: "+213 557 40 11 73",
    email: "t.girard@gmail.com",
    blood: "A+",
    allergies: [allergen("Codéine", "intolerance", "Vomissements", "2021-05-15")],
    doctorId: "m-1",
    since: "janv. 2026",
    notes: "Symptômes épisodiques ; tenue d’un journal des facteurs déclenchants commencée.",
  },
  "p-15": {
    born: "1964-04-27",
    sex: "Femme",
    phone: "+213 557 93 62 15",
    email: "aicha.khemis@gmail.com",
    blood: "O+",
    allergies: [],
    doctorId: "m-3",
    since: "févr. 2020",
    notes: "BPCO de stade GOLD 2 ; technique d’inhalation vérifiée à chaque consultation.",
  },
  "p-16": {
    born: "1969-10-11",
    sex: "Homme",
    phone: "+213 558 17 04 88",
    email: "mehdi.saidi@gmail.com",
    blood: "B+",
    allergies: [],
    doctorId: "m-1",
    since: "déc. 2021",
    notes: "Amlodipine 5 mg ; mesures à domicile autour de 130 mmHg.",
  },
  "p-17": {
    born: "2007-03-02",
    sex: "Femme",
    phone: "+213 558 55 91 30",
    email: "elodie.roux@gmail.com",
    blood: "A+",
    allergies: [
      allergen("Latex", "allergy", "Urticaire et démangeaisons", "2024-06-12"),
    ],
    doctorId: "m-2",
    since: "juin 2024",
    notes: "Eczéma des mains ; dermocorticoïde lors des poussées.",
  },
  "p-18": {
    born: "1965-08-14",
    sex: "Homme",
    phone: "+213 559 22 36 47",
    email: "karim.haddad@gmail.com",
    blood: "O-",
    allergies: [],
    doctorId: "m-1",
    since: "mars 2018",
    notes: "Metformine 850 mg ; dépistage ophtalmologique à prévoir.",
  },
  "p-19": {
    born: "1990-02-09",
    sex: "Femme",
    phone: "+213 559 74 20 58",
    email: "leila.amrani@gmail.com",
    blood: "B+",
    allergies: [
      allergen(
        "Pollen",
        "allergy",
        "Éternuements et démangeaisons oculaires chaque printemps",
        "2019-04-03",
      ),
    ],
    doctorId: "m-3",
    since: "avr. 2022",
    notes: "Symptômes saisonniers ; dose de budésonide augmentée au printemps.",
  },
  "p-20": {
    born: "1982-06-23",
    sex: "Homme",
    phone: "+213 560 11 74 92",
    email: "victor.adam@gmail.com",
    blood: "A-",
    allergies: [],
    doctorId: "m-1",
    since: "août 2025",
    notes: "Ménisque droit opéré ; amplitude articulaire complète retrouvée.",
  },
  "p-21": {
    born: "1978-09-06",
    sex: "Femme",
    phone: "+213 560 63 25 84",
    email: "samira.ouldali@gmail.com",
    blood: "O+",
    allergies: [],
    doctorId: "m-1",
    since: "sept. 2024",
    notes: "Carence en vitamine B12 ; injection trimestrielle.",
  },
  "p-22": {
    born: "1956-05-15",
    sex: "Homme",
    phone: "+213 661 20 47 33",
    email: "paul.mercier@gmail.com",
    blood: "B-",
    allergies: [
      allergen("Sulfamides", "allergy", "Éruption cutanée généralisée", "2015-08-19"),
    ],
    doctorId: "m-1",
    since: "févr. 2019",
    notes: "Fibrillation auriculaire paroxystique ; fréquence cardiaque contrôlée sous apixaban.",
  },
  "p-23": {
    born: "1993-09-28",
    sex: "Femme",
    phone: "+213 661 78 12 06",
    email: "ines.tabet@gmail.com",
    blood: "A+",
    allergies: [],
    doctorId: "m-2",
    since: "juil. 2025",
    notes: "Psoriasis en plaques ; calcipotriol et émollient.",
  },
  "p-24": {
    born: "1971-07-31",
    sex: "Homme",
    phone: "+213 662 45 90 17",
    email: "yacine.brahimi@gmail.com",
    blood: "O+",
    allergies: [
      allergen("Aspirine", "intolerance", "Saignement gastrique constaté une fois", "2016-10-24"),
    ],
    doctorId: "m-1",
    since: "mars 2023",
    notes: "Uricémie à 420 µmol/L ; dose d’allopurinol ajustée.",
  },
};

// Append only to the initial demo files; changes made during a session are never migrated.
for (const [patientId, examples] of Object.entries(demoPathologiesByPatient())) {
  const file = patientFiles[patientId];
  if (file) file.pathologies = [...(file.pathologies ?? []), ...examples];
}

/** The dossier of a patient: the filed record, overlaid with anything the desk typed later. */
export function fileOf(patient: Patient): PatientFile {
  const filed = patientFiles[patient.id] ?? {};
  return {
    ...filed,
    born: patient.born ?? filed.born,
    sex: patient.sex ?? filed.sex,
    phone: patient.phone ?? filed.phone,
    email: patient.email ?? filed.email,
    blood: patient.blood ?? filed.blood,
    doctorId: patient.doctorId ?? filed.doctorId,
    allergies: patient.allergies ?? filed.allergies,
    pathologies: patient.pathologies ?? filed.pathologies,
    since: filed.since ?? "Ce mois-ci",
  };
}

/* ------------------------------------------------------------------------------------------
   The chronic treatments already on file. Amira Haddad runs two medicines for her diabetes and
   her blood pressure: a start, a dose that went up, a renewal and the renewal that brought the
   treatment up to today — the timeline the window draws.
------------------------------------------------------------------------------------------- */

export const CHRONIC_TREATMENTS: ChronicTreatment[] = [
  {
    id: "ct-1",
    patientId: "p-1",
    date: "2026-02-18",
    time: "09:20",
    events: [
      {
        id: "ce-1",
        date: "2026-02-18",
        time: "09:20",
        kind: "started",
        name: DEMO_PRODUCTS.amlodipine.name,
        medicineId: DEMO_PRODUCTS.amlodipine.id,
        posology: "1 gélule le matin",
        duration: "3 mois",
        doctorId: "m-1",
      },
      {
        id: "ce-2",
        date: "2026-02-18",
        time: "09:22",
        kind: "started",
        name: DEMO_PRODUCTS.metformin.name,
        medicineId: DEMO_PRODUCTS.metformin.id,
        posology: "1 cp le matin",
        duration: "3 mois",
        doctorId: "m-1",
      },
      {
        id: "ce-3",
        date: "2026-05-20",
        time: "10:05",
        kind: "renewed",
        name: DEMO_PRODUCTS.amlodipine.name,
        medicineId: DEMO_PRODUCTS.amlodipine.id,
        posology: "1 gélule le matin",
        duration: "3 mois",
        doctorId: "m-1",
      },
      {
        /* another doctor of the cabinet saw her that morning and raised the dose: the treatment is
           the cabinet's, not one doctor's, and the line carries who wrote it */
        id: "ce-4",
        date: "2026-07-03",
        time: "08:55",
        kind: "changed",
        name: DEMO_PRODUCTS.metformin.name,
        medicineId: DEMO_PRODUCTS.metformin.id,
        posology: "1 cp matin et soir",
        duration: "3 mois",
        doctorId: "m-2",
      },
      {
        id: "ce-5",
        date: "2026-10-19",
        time: "09:05",
        kind: "renewed",
        name: DEMO_PRODUCTS.amlodipine.name,
        medicineId: DEMO_PRODUCTS.amlodipine.id,
        posology: "1 gélule le matin",
        duration: "3 mois",
        doctorId: "m-1",
      },
      /* Illustrative mock entries to bring Amira’s active treatment to five medicines. */
      {
        id: "ce-8",
        date: "2026-10-19",
        time: "09:08",
        kind: "started",
        name: DEMO_PRODUCTS.aspirin.name,
        medicineId: DEMO_PRODUCTS.aspirin.id,
        posology: "1 sachet le matin",
        duration: "3 mois",
        doctorId: "m-1",
      },
      {
        id: "ce-9",
        date: "2026-10-19",
        time: "09:10",
        kind: "started",
        name: DEMO_PRODUCTS.glargine.name,
        medicineId: DEMO_PRODUCTS.glargine.id,
        posology: "10 UI le soir",
        duration: "3 mois",
        doctorId: "m-1",
      },
      {
        id: "ce-10",
        date: "2026-10-19",
        time: "09:12",
        kind: "started",
        name: DEMO_PRODUCTS.levothyroxine.name,
        medicineId: DEMO_PRODUCTS.levothyroxine.id,
        posology: "1 cp le matin à jeun",
        duration: "3 mois",
        doctorId: "m-1",
      },
    ],
  },
  {
    /* a second one, on a patient who is not the signed-in doctor's: Dr. Sophie Bennett runs it,
       and any doctor of the cabinet may take the next action on it */
    id: "ct-2",
    patientId: "p-3",
    date: "2026-04-02",
    time: "10:20",
    events: [
      {
        id: "ce-6",
        date: "2026-04-02",
        time: "10:20",
        kind: "started",
        name: DEMO_PRODUCTS.salbutamol.name,
        medicineId: DEMO_PRODUCTS.salbutamol.id,
        posology: "2 bouffées si besoin",
        duration: "6 mois",
        doctorId: "m-3",
        doctorNameSnapshot: "Dr. Sophie Bennett",
      },
      {
        id: "ce-7",
        date: "2026-09-15",
        time: "09:40",
        kind: "renewed",
        name: DEMO_PRODUCTS.salbutamol.name,
        medicineId: DEMO_PRODUCTS.salbutamol.id,
        posology: "2 bouffées si besoin",
        duration: "6 mois",
        doctorId: "m-3",
        doctorNameSnapshot: "Dr. Sophie Bennett",
      },
    ],
  },
];
