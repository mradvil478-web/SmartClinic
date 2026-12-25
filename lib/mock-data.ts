import { clinicalStatusOf, isActiveClinicalStatus, type ClinicalStatus } from "./pathology-status";
import clinicalDrive from "@/data/clinical-catalog-drive.json";
import clinicalImport from "@/data/clinical-catalog-import.json";
import { DEMO_PRODUCTS } from "./demo-medicine-products";
import { EXTRA_DIAGNOSES } from "./clinical-catalog-extra";
import type { PhotoName } from "./photos";
import { CLINIC_HOURS } from "./clinic-hours";
import type { DoctorRoom, ScheduleDay } from "./clinic-hours";
import type { Invoice } from "./invoicing";
import { dashboard } from "./seed-dashboard";
import { invoices } from "./seed-invoices";
import { allergen, patientFiles, type PatientFile } from "./seed-patients";
import { navItemAllowed, type Member } from "./team";
import type { NavItem } from "./nav";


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


/** Every visit billed this month; the ledger screen filters them by period and status. */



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

export type { NavItem } from "./nav";
export { NAV_LABELS, navLabel } from "./nav";
export type { MemberRole, MemberStatus, Member, PermissionId, PermissionGroup, Permission } from "./team";
export {
  ROLE_LABEL,
  MEMBER_STATUS_LABEL,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  permissionsOf,
  permissionRestriction,
  isRoleDefault,
  SECTION_PERMISSION,
  navItemAllowed,
  PERMISSION_GROUPS,
} from "./team";

/** Preserve an accessible selection; otherwise use the first section this member can open. */
export function availableNavIndex(index: number, member?: Member): number {
  return navItemAllowed(dashboard.nav[index], member) ? index : dashboard.nav.findIndex(item => navItemAllowed(item, member));
}

export { APP_TODAY, APP_NOW } from "./app-clock";
export type { DoctorRoom, ScheduleDay, ClinicDay, ClinicHours } from "./clinic-hours";
export { WEEKDAYS, DAY_NAMES, CLINIC_HOURS, minutesOf, clockOf, weekdayIndex, hoursLabel, weeklyHours } from "./clinic-hours";
export type { PaymentMethod, RevenueMode, InvoicePaymentAllocation, InvoicePayment, InvoiceActLine, Invoice, InvoiceKind, InvoiceStatus } from "./invoicing";
export { REVENUE_MODE, paidOf, owedOf, invoicePayments, invoiceStatusOf } from "./invoicing";

export { dashboard } from "./seed-dashboard";
export { invoices } from "./seed-invoices";
export { allergen, patientFiles } from "./seed-patients";
export type { PatientFile } from "./seed-patients";
