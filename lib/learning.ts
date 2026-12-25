/**
 * What a doctor's own prescribing teaches the app.
 *
 * Every prescription a doctor has written is a case: the diagnosis it was written for, the medicine,
 * the dose and the supply, and the patient it was measured against — the sex on the record, the age
 * that day, the weight in the vitals. Nothing here is a rule somebody typed: the habits, the ranking
 * and the dose are read off the cases and only ever say what this doctor did before.
 *
 * Three questions, three readings of the same corpus:
 *
 *   habitsFor    — which medicines this doctor reaches for when the visit carries these diagnoses,
 *                  commonest first. This is what the prescription's picker leads with.
 *   suggestDose  — for one medicine and one patient, the dose this doctor wrote for the patients
 *                  nearest to them (age, weight, sex), and the cohort it came from, so the field is
 *                  never filled with a guess that cannot be argued.
 *   learningSummary — what the profile can show: the practice's own counts, by medicine, diagnosis
 *                  and reason, and the doses it has settled into.
 *
 * The corpus is seeded, and the live consultations are folded into it as they happen, so a
 * prescription written this morning already counts by the afternoon.
 */

import type { SupplyMode, SupplyUnit } from "./mock-data";
import {
  DIAGNOSES,
  SEED_MEDICINES,
  supplyLabel,
  type Result,
} from "./mock-data";

/** One prescription, kept as what the model learns from. */
export type LearningCase = {
  id: string;
  /** Same source prescription for cases expanded across multiple diagnoses. */
  prescriptionId?: string;
  doctorId: string;
  /** ISO day it was written */
  date: string;
  /** the diagnosis code on the visit, "" when the visit carried none */
  diagnosis: string;
  /** what the visit was booked for */
  reason: string;
  medicineId: string;
  /** Exact display name for a medicine outside the seed catalogue. */
  medicineName?: string;
  /** Original supply text preserves custom package units. */
  supplyText?: string;
  posology: string;
  mode: SupplyMode;
  amount: string;
  unit: SupplyUnit;
  /** the patient the dose was measured against */
  sex: string;
  age: number;
  weight: number;
};

/** A habit as the corpus is seeded with it: one regimen, the kind of patient it was written for,
    and how many visits it stands for. */
type Habit = {
  doctorId: string;
  diagnosis: string;
  /** the words the visit was booked with */
  reason: string;
  medicineId: string;
  posology: string;
  mode: SupplyMode;
  amount: string;
  unit: SupplyUnit;
  /** the band the patients fell inside — the model never sees the band, only the cases */
  sex?: "Female" | "Male";
  age: [number, number];
  weight: [number, number];
  times: number;
};

/**
 * The three doctors' habits, as if every prescription of the last two and a half years had been
 * read out of the cabinet's book. A dose that is not in here was never written: the model has no
 * opinion about it.
 */
const HABITS: Habit[] = [
  /* Alexander Vance — cardiology. Diabetes and blood pressure, mostly, and the doses move with age */
  {
    doctorId: "m-1",
    diagnosis: "E11",
    reason: "Suivi du diabète",
    medicineId: "2",
    posology: "1 cp 2 fois par jour",
    mode: "duration",
    amount: "3",
    unit: "months",
    age: [46, 78],
    weight: [62, 96],
    times: 16,
  },
  {
    doctorId: "m-1",
    diagnosis: "E11",
    reason: "Suivi du diabète",
    medicineId: "2",
    posology: "1 cp le matin",
    mode: "duration",
    amount: "1",
    unit: "months",
    age: [76, 89],
    weight: [48, 66],
    times: 6,
  },
  {
    doctorId: "m-1",
    diagnosis: "E11",
    reason: "Suivi du diabète",
    medicineId: "9",
    posology: "12 UI le soir",
    mode: "duration",
    amount: "3",
    unit: "months",
    age: [52, 80],
    weight: [70, 98],
    times: 7,
  },
  {
    doctorId: "m-1",
    diagnosis: "I10",
    reason: "Contrôle de la tension artérielle",
    medicineId: "1",
    posology: "1 gél le matin",
    mode: "duration",
    amount: "3",
    unit: "months",
    age: [44, 74],
    weight: [58, 90],
    times: 18,
  },
  {
    doctorId: "m-1",
    diagnosis: "I10",
    reason: "Contrôle de la tension artérielle",
    medicineId: "1",
    posology: "1 gél le soir",
    mode: "duration",
    amount: "1",
    unit: "months",
    age: [75, 91],
    weight: [50, 72],
    times: 6,
  },
  {
    doctorId: "m-1",
    diagnosis: "I10",
    reason: "Contrôle de la tension artérielle",
    medicineId: "3",
    posology: "1 sachet le matin",
    mode: "duration",
    amount: "3",
    unit: "months",
    age: [55, 84],
    weight: [60, 92],
    times: 11,
  },
  {
    doctorId: "m-1",
    diagnosis: "E78.5",
    reason: "Résultats du bilan lipidique",
    medicineId: "3",
    posology: "1 sachet le matin",
    mode: "duration",
    amount: "3",
    unit: "months",
    age: [48, 79],
    weight: [62, 94],
    times: 9,
  },
  {
    doctorId: "m-1",
    diagnosis: "E78.5",
    reason: "Résultats du bilan lipidique",
    medicineId: "3",
    posology: "1 sachet le soir",
    mode: "quantity",
    amount: "2",
    unit: "days",
    age: [70, 86],
    weight: [55, 74],
    times: 4,
  },
  {
    doctorId: "m-1",
    diagnosis: "I20.9",
    reason: "Douleur thoracique",
    medicineId: "3",
    posology: "1 sachet le matin",
    mode: "duration",
    amount: "3",
    unit: "months",
    age: [58, 82],
    weight: [64, 90],
    times: 8,
  },
  {
    doctorId: "m-1",
    diagnosis: "I20.9",
    reason: "Douleur thoracique",
    medicineId: "1",
    posology: "1 gél le matin",
    mode: "duration",
    amount: "3",
    unit: "months",
    age: [58, 82],
    weight: [64, 90],
    times: 5,
  },
  {
    doctorId: "m-1",
    diagnosis: "I48",
    reason: "Palpitations",
    medicineId: "3",
    posology: "1 sachet le matin",
    mode: "duration",
    amount: "3",
    unit: "months",
    age: [62, 88],
    weight: [58, 88],
    times: 6,
  },
  {
    doctorId: "m-1",
    diagnosis: "J02.9",
    reason: "Mal de gorge",
    medicineId: "11",
    posology: "1 gél 3 fois par jour",
    mode: "duration",
    amount: "7",
    unit: "days",
    age: [18, 62],
    weight: [52, 88],
    times: 10,
  },
  {
    doctorId: "m-1",
    diagnosis: "J02.9",
    reason: "Mal de gorge",
    medicineId: "6",
    posology: "1 cp 2 fois par jour",
    mode: "duration",
    amount: "7",
    unit: "days",
    age: [16, 70],
    weight: [46, 92],
    times: 5,
  },
  {
    doctorId: "m-1",
    diagnosis: "G43.9",
    reason: "Maux de tête",
    medicineId: "4",
    posology: "1 cp jusqu'à 3 fois par jour",
    mode: "duration",
    amount: "5",
    unit: "days",
    age: [20, 58],
    weight: [50, 84],
    times: 7,
  },
  {
    doctorId: "m-1",
    diagnosis: "E03.9",
    reason: "Suivi de la thyroïde",
    medicineId: "7",
    posology: "1 cp le matin à jeun",
    mode: "duration",
    amount: "3",
    unit: "months",
    age: [18, 72],
    weight: [46, 88],
    times: 9,
  },
  {
    doctorId: "m-1",
    diagnosis: "K29.7",
    reason: "Douleur abdominale",
    medicineId: "10",
    posology: "1 sachet 3 fois par jour",
    mode: "duration",
    amount: "5",
    unit: "days",
    age: [18, 66],
    weight: [52, 86],
    times: 6,
  },

  /* Olivia Bennett — dermatology: the cream, and the antibiotic when the skin is infected */
  {
    doctorId: "m-2",
    diagnosis: "L20.9",
    reason: "Poussée d’eczéma",
    medicineId: "8",
    posology: "1 application matin et soir",
    mode: "quantity",
    amount: "2",
    unit: "days",
    age: [2, 64],
    weight: [12, 88],
    times: 20,
  },
  {
    doctorId: "m-2",
    diagnosis: "L20.9",
    reason: "Poussée d’eczéma",
    medicineId: "8",
    posology: "1 application le soir",
    mode: "quantity",
    amount: "1",
    unit: "days",
    age: [2, 18],
    weight: [12, 55],
    times: 6,
  },
  {
    doctorId: "m-2",
    diagnosis: "L20.9",
    reason: "Poussée d’eczéma",
    medicineId: "11",
    posology: "1 gél 3 fois par jour",
    mode: "duration",
    amount: "7",
    unit: "days",
    age: [16, 68],
    weight: [48, 92],
    times: 7,
  },
  {
    doctorId: "m-2",
    diagnosis: "L40.9",
    reason: "Suivi du psoriasis",
    medicineId: "8",
    posology: "1 application matin et soir",
    mode: "quantity",
    amount: "3",
    unit: "days",
    age: [24, 72],
    weight: [54, 96],
    times: 8,
  },
  {
    doctorId: "m-2",
    diagnosis: "L40.9",
    reason: "Suivi du psoriasis",
    medicineId: "4",
    posology: "1 cp le soir",
    mode: "duration",
    amount: "10",
    unit: "days",
    age: [24, 72],
    weight: [54, 96],
    times: 3,
  },
  {
    doctorId: "m-2",
    diagnosis: "H10.9",
    reason: "Œil rouge",
    medicineId: "12",
    posology: "1 lavage matin et soir",
    mode: "quantity",
    amount: "1",
    unit: "days",
    age: [3, 58],
    weight: [14, 86],
    times: 9,
  },

  /* Sophie Bennett — pulmonology: the reliever, the spacer's spray, and the exacerbations */
  {
    doctorId: "m-3",
    diagnosis: "J45",
    reason: "Suivi de l’asthme",
    medicineId: "5",
    posology: "2 bouffées si besoin",
    mode: "quantity",
    amount: "1",
    unit: "days",
    age: [6, 74],
    weight: [20, 92],
    times: 18,
  },
  {
    doctorId: "m-3",
    diagnosis: "J45",
    reason: "Suivi de l’asthme",
    medicineId: "5",
    posology: "2 bouffées matin et soir",
    mode: "quantity",
    amount: "2",
    unit: "days",
    age: [14, 70],
    weight: [40, 88],
    times: 8,
  },
  {
    doctorId: "m-3",
    diagnosis: "J44",
    reason: "Suivi de la BPCO",
    medicineId: "5",
    posology: "2 bouffées 4 fois par jour",
    mode: "quantity",
    amount: "2",
    unit: "days",
    age: [54, 88],
    weight: [52, 90],
    times: 10,
  },
  {
    doctorId: "m-3",
    diagnosis: "J44",
    reason: "Suivi de la BPCO",
    medicineId: "6",
    posology: "1 cp 2 fois par jour",
    mode: "duration",
    amount: "7",
    unit: "days",
    age: [54, 88],
    weight: [52, 90],
    times: 6,
  },
  {
    doctorId: "m-3",
    diagnosis: "J30.4",
    reason: "Suivi d’allergie",
    medicineId: "12",
    posology: "1 lavage matin et soir",
    mode: "quantity",
    amount: "1",
    unit: "days",
    age: [8, 62],
    weight: [26, 84],
    times: 12,
  },
  {
    doctorId: "m-3",
    diagnosis: "J30.4",
    reason: "Suivi d’allergie",
    medicineId: "4",
    posology: "1 cp le soir",
    mode: "duration",
    amount: "10",
    unit: "days",
    age: [12, 64],
    weight: [34, 86],
    times: 4,
  },
  {
    doctorId: "m-3",
    diagnosis: "J02.9",
    reason: "Mal de gorge",
    medicineId: "11",
    posology: "1 gél 3 fois par jour",
    mode: "duration",
    amount: "6",
    unit: "days",
    age: [10, 58],
    weight: [28, 82],
    times: 8,
  },
  {
    doctorId: "m-3",
    diagnosis: "G47.3",
    reason: "Ronflement et somnolence diurne",
    medicineId: "12",
    posology: "1 lavage le soir",
    mode: "quantity",
    amount: "1",
    unit: "days",
    age: [38, 72],
    weight: [70, 108],
    times: 5,
  },
];

/** A small deterministic generator: the same corpus on every render, the same corpus on every
    machine — a model whose past changes when it is reloaded is not a model. */
function mulberry32(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The corpus's first day and its last: two and a half years of the cabinet's prescriptions. */
const FIRST_DAY = Date.UTC(2024, 1, 12);
const LAST_DAY = Date.UTC(2026, 9, 9);
const SPAN = LAST_DAY - FIRST_DAY;

function dayAfter(fraction: number): string {
  const day = new Date(FIRST_DAY + Math.round(SPAN * fraction));
  return day.toISOString().slice(0, 10);
}

/** The seeded corpus: every habit, expanded into the visits it stands for. */
export const LEARNING_CASES: LearningCase[] = (() => {
  const cases: LearningCase[] = [];
  HABITS.forEach((habit, habitIndex) => {
    const random = mulberry32(0x9e3779b9 ^ ((habitIndex + 1) * 2654435761));
    for (let index = 0; index < habit.times; index += 1) {
      const [ageMin, ageMax] = habit.age;
      const [weightMin, weightMax] = habit.weight;
      const age = Math.round(ageMin + (ageMax - ageMin) * random());
      const weight = Math.round(weightMin + (weightMax - weightMin) * random());
      const sex = habit.sex ?? (random() < 0.48 ? "Female" : "Male");
      /* the fraction walks the corpus from its first day to its last, jittered so no two habits
         sit in the same order — the last case of a habit is still its most recent */
      const fraction = Math.min(
        0.999,
        Math.max(
          0.001,
          (index + 1) / (habit.times + 1) + (random() - 0.5) * 0.12,
        ),
      );
      cases.push({
        id: `lc-${habitIndex + 1}-${index + 1}`,
        doctorId: habit.doctorId,
        date: dayAfter(fraction),
        diagnosis: habit.diagnosis,
        reason: habit.reason,
        medicineId: habit.medicineId,
        posology: habit.posology,
        mode: habit.mode,
        amount: habit.amount,
        unit: habit.unit,
        sex,
        age,
        weight,
      });
    }
  });
  return cases.sort((a, b) => a.date.localeCompare(b.date));
})();

/* ------------------------------------------------------------------------------------------
   The consultations written in the app itself. A prescription is a case as soon as it is
   filed: same fields, read off the visit — the diagnoses on the tab, the medicine lines with
   their posology and their supply, and the patient as the vitals measured them.
-------------------------------------------------------------------------------------------- */

export type LiveConsult = {
  id?: string;
  doctorId: string;
  date: string;
  reason: string;
  diagnoses: string[];
  meds: {
    medicineId: string;
    name?: string;
    posology: string;
    quantity: string;
  }[];
  /** the patient in front of the doctor, as the record and the vitals have them */
  patient: { sex: string; age: number; weight: number };
};

/** "3 boxes" / "7 days" / "1 month" back into the mode the picker keeps. */
function supplyOf(quantity: string): {
  mode: SupplyMode;
  amount: string;
  unit: SupplyUnit;
} {
  const match = quantity.trim().match(/^(\d+)\s+([\p{L}]+)$/u);
  if (!match) return { mode: "duration", amount: "", unit: "days" };
  const amount = match[1];
  const word = match[2].toLowerCase();
  if (word.startsWith("day") || word.startsWith("jour"))
    return { mode: "duration", amount, unit: "days" };
  if (word.startsWith("month") || word === "mois")
    return { mode: "duration", amount, unit: "months" };
  /* a count of containers is handed over without a duration — the picker keeps it as a quantity */
  return { mode: "quantity", amount, unit: "days" };
}

/** A consultation as the app holds it: enough to make cases out of, nothing more. */
export type ConsultLike = {
  id?: string;
  doctorId: string;
  date: string;
  reason: string;
  diagnoses: string[];
  meds: {
    medicineId: string;
    name?: string;
    posology: string;
    quantity: string;
  }[];
  patientId: string;
  vitals: { weight: string };
};

/**
 * The whole book this session reads: the seeded years of the cabinet's prescribing, then every
 * consultation written in the app since it opened (pass includeSeed=false for session-only statistics). `person` reads the record — the age and the sex
 * the dose is measured against — and the weight comes off the visit's own vitals.
 */
export function consultBook(
  consults: ConsultLike[],
  person: (patientId: string) => { age: number; sex: string },
  includeSeed = true,
  includeWithoutPosology = false,
): LearningCase[] {
  return [
    ...(includeSeed ? LEARNING_CASES : []),
    ...casesFromConsults(
      consults.map((item) => {
        const who = person(item.patientId);
        const weight = Number(item.vitals.weight.trim().replace(",", "."));
        return {
          id: item.id,
          doctorId: item.doctorId,
          date: item.date,
          reason: item.reason,
          diagnoses: item.diagnoses,
          meds: item.meds.map((med) => ({
            medicineId: med.medicineId,
            name: med.name,
            posology: med.posology,
            quantity: med.quantity,
          })),
          patient: {
            sex: who.sex,
            age: who.age,
            weight: Number.isFinite(weight) && weight > 0 ? weight : 0,
          },
        };
      }),
      includeWithoutPosology,
    ),
  ];
}

/** The cases the app has written since it was opened, on top of the seeded corpus. */
export function casesFromConsults(consults: LiveConsult[], includeWithoutPosology = false): LearningCase[] {
  const cases: LearningCase[] = [];
  consults.forEach((consult) => {
    consult.meds.forEach((med, index) => {
      /* a line still being written is not a case yet: it has no dose to read */
      if (!includeWithoutPosology && !med.posology.trim()) return;
      const supply = supplyOf(med.quantity);
      const diagnoses = consult.diagnoses.length ? consult.diagnoses : [""];
      diagnoses.forEach((diagnosis, position) => {
        cases.push({
          id: `lc-live-${consult.date}-${index}-${position}`,
          prescriptionId: `${consult.id ?? `${consult.doctorId}-${consult.date}-${consult.reason}`}-${index}`,
          doctorId: consult.doctorId,
          date: consult.date,
          diagnosis,
          reason: consult.reason,
          medicineId: med.medicineId,
          medicineName: med.name,
          supplyText: med.quantity,
          posology: med.posology,
          ...supply,
          sex: consult.patient.sex,
          age: consult.patient.age,
          weight: consult.patient.weight,
        });
      });
    });
  });
  return cases;
}

/** Express prescriptions are filed as documents rather than consultations, but are still useful
 * prescribing cases. Their line order, dose and supply are read without inventing a diagnosis. */
export function casesFromExpressResults(
  results: Result[],
  person: (patientId: string) => { age: number; sex: string },
  includeWithoutPosology = false,
): LearningCase[] {
  const cases: LearningCase[] = [];
  results.forEach((result) => {
    if (
      result.kind !== "prescription" ||
      result.title !== "Ordonnance express" ||
      !result.prescriberId
    )
      return;
    const patient = person(result.patientId);
    const doctorId = result.prescriberId;
    result.medications?.forEach((medication, index) => {
      if (!includeWithoutPosology && !medication.directions.trim()) return;
      const displayName =
        medication.medicineName?.trim() ||
        `${medication.drug} ${medication.strength}`.trim();
      const needle = `${medication.drug} ${medication.strength}`
        .trim()
        .toLowerCase();
      const medicine =
        SEED_MEDICINES.find((item) => item.id === medication.medicineId) ??
        SEED_MEDICINES.find((item) =>
          item.name.toLowerCase().startsWith(needle),
        );
      const medicineId =
        medication.medicineId ?? medicine?.id ?? customMedicineId(displayName);
      cases.push({
        id: `lc-express-${result.id}-${index}`,
        prescriptionId: `${result.id}-${index}`,
        doctorId,
        date: result.date,
        diagnosis: "",
        reason: "Ordonnance express",
        medicineId,
        medicineName: medicine?.name ?? displayName,
        supplyText: medication.duration,
        posology: medication.directions,
        ...supplyOf(medication.duration),
        sex: patient.sex,
        age: patient.age,
        weight: 0,
      });
    });
  });
  return cases;
}

/* ------------------------------------------------------------------------------------------
   Reading the corpus
-------------------------------------------------------------------------------------------- */

export const customMedicineId = (name: string) => {
  const slug = name
    .trim()
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `custom:${slug || "medicine"}`;
};

export const medicineName = (id: string, cases: LearningCase[] = []) =>
  cases.find((item) => item.medicineId === id && item.medicineName?.trim())
    ?.medicineName ??
  SEED_MEDICINES.find((item) => item.id === id)?.name ??
  "Oneknown medicine";

export const diagnosisLabel = (code: string) =>
  DIAGNOSES.find((item) => item.code === code)?.label ?? code;

/** "152 prescriptions · 9 medicines" reads better than a bare number. */
export const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** An exact regimen a doctor has prescribed before, ranked by distinct prescription lines. */
export type ProtocolStat = {
  medicineId: string;
  name: string;
  posology: string;
  mode: SupplyMode;
  amount: string;
  unit: SupplyUnit;
  supply: string;
  support: number;
  lastDate: string;
};

/** The doctor's exact medication protocols, most frequently prescribed first. Cases expanded
 * across multiple diagnoses share a prescriptionId and only count once here. */
export function protocolsForDoctor(
  cases: LearningCase[],
  doctorId: string,
  limit = 20,
): ProtocolStat[] {
  const groups = new Map<string, LearningCase[]>();
  cases.forEach((item) => {
    if (
      item.doctorId !== doctorId ||
      !item.medicineId ||
      !item.posology.trim() ||
      !item.amount.trim()
    )
      return;
    const catalogueMedicine = SEED_MEDICINES.find(
      (medicine) => medicine.id === item.medicineId,
    );
    const supplyKey =
      item.mode === "quantity" && !catalogueMedicine
        ? item.supplyText?.trim().toLocaleLowerCase() ??
          `${item.amount.trim()} ${item.unit}`
        : `${item.mode}:${item.amount.trim()}:${item.unit}`;
    const key = JSON.stringify([
      item.medicineId,
      item.posology.trim(),
      supplyKey,
    ]);
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  });

  return [...groups.values()]
    .map((group) => {
      const first = group[0];
      const prescriptions = new Set(
        group.map((item) => item.prescriptionId ?? item.id),
      );
      return {
        medicineId: first.medicineId,
        name: medicineName(first.medicineId, group),
        posology: first.posology.trim(),
        mode: first.mode,
        amount: first.amount.trim(),
        unit: first.unit,
        supply:
          first.supplyText?.trim() ||
          supplyLabel(
            first.mode,
            first.amount,
            first.unit,
            SEED_MEDICINES.find((item) => item.id === first.medicineId)
              ?.container,
          ),
        support: prescriptions.size,
        lastDate: group.reduce(
          (latest, item) => (item.date > latest ? item.date : latest),
          "",
        ),
      };
    })
    .sort((a, b) =>
      b.support === a.support
        ? b.lastDate.localeCompare(a.lastDate)
        : b.support - a.support,
    )
    .slice(0, limit);
}

export function protocolsForMedicine(
  cases: LearningCase[],
  doctorId: string,
  medicineId: string,
  limit = 4,
): ProtocolStat[] {
  return protocolsForDoctor(cases, doctorId, Number.MAX_SAFE_INTEGER)
    .filter((item) => item.medicineId === medicineId)
    .slice(0, limit);
}

/** What one medicine's cases settle into: the dose written most often and the day it was last used. */
function settle(cases: LearningCase[]) {
  const byDose = new Map<string, LearningCase[]>();
  cases.forEach((item) => {
    const list = byDose.get(item.posology) ?? [];
    list.push(item);
    byDose.set(item.posology, list);
  });
  const winner = [...byDose.entries()].sort(
    (a, b) => b[1].length - a[1].length,
  )[0];
  if (!winner) return null;
  const [posology, group] = winner;
  return {
    posology,
    mode: group[0].mode,
    amount: group[0].amount,
    unit: group[0].unit,
    support: group.length,
    lastDate: cases.reduce(
      (latest, item) => (item.date > latest ? item.date : latest),
      "",
    ),
  };
}

/** One row of "what you prescribe for these diagnoses": the medicine, how often, its usual dose. */
export type HabitRow = {
  medicineId: string;
  name: string;
  count: number;
  /** share of the cases that carried these diagnoses */
  share: number;
  posology: string;
  supply: string;
  /** the diagnosis most of those cases carried */
  diagnosis: string;
  lastDate: string;
};

/**
 * The medicines this doctor reaches for when the visit carries these diagnoses, commonest first.
 * With no diagnosis on the visit the ranking falls back to the doctor's whole book — still their
 * own habits, just not narrowed to what is on the tab.
 */
export function habitsFor(
  cases: LearningCase[],
  doctorId: string,
  diagnoses: string[],
  limit = 20,
): HabitRow[] {
  const mine = cases.filter(
    (item) => item.doctorId === doctorId && item.diagnosis !== "",
  );
  const scoped = diagnoses.length
    ? mine.filter((item) => diagnoses.includes(item.diagnosis))
    : mine;
  const total = scoped.length;
  const byMedicine = new Map<string, LearningCase[]>();
  scoped.forEach((item) => {
    const list = byMedicine.get(item.medicineId) ?? [];
    list.push(item);
    byMedicine.set(item.medicineId, list);
  });
  return [...byMedicine.entries()]
    .map(([medicineId, list]) => {
      const settled = settle(list)!;
      const byDiagnosis = new Map<string, number>();
      list.forEach((item) =>
        byDiagnosis.set(
          item.diagnosis,
          (byDiagnosis.get(item.diagnosis) ?? 0) + 1,
        ),
      );
      return {
        medicineId,
        name: medicineName(medicineId, list),
        count: list.length,
        share: total ? list.length / total : 0,
        posology: settled.posology,
        supply: supplyLabel(
          settled.mode,
          settled.amount,
          settled.unit,
          SEED_MEDICINES.find((item) => item.id === medicineId)?.container,
        ),
        diagnosis: diagnoses.length
          ? [...byDiagnosis.entries()].sort((a, b) => b[1] - a[1])[0][0]
          : [...byDiagnosis.entries()].sort((a, b) => b[1] - a[1])[0][0],
        lastDate: settled.lastDate,
      };
    })
    .sort((a, b) =>
      b.count === a.count
        ? b.lastDate.localeCompare(a.lastDate)
        : b.count - a.count,
    )
    .slice(0, limit);
}

/** The patient as the dose is measured against. */
export type DoseSubject = {
  age: number | null;
  sex: string;
  weight: number | null;
  diagnoses: string[];
};

/** What the doctor's own cases say to write for this patient, and the cohort it was read from. */
export type DoseSuggestion = {
  posology: string;
  mode: SupplyMode;
  amount: string;
  unit: SupplyUnit;
  supply: string;
  /** how many of the nearest cases wrote that dose */
  support: number;
  /** how many cases the reading had to choose from */
  pool: number;
  /** where the reading came from: this doctor's book, or the cabinet's when theirs is silent */
  source: "doctor" | "clinic";
  /** the patients nearest to this one, as the note under the field describes them */
  cohort: {
    ageMin: number;
    ageMax: number;
    weightMin: number;
    weightMax: number;
    women: number;
    men: number;
  };
  /** mean distance of the cohort, in years-and-kilograms — how close the neighbours really are */
  closeness: number;
};

function cohortOf(cases: LearningCase[]): DoseSuggestion["cohort"] {
  const ages = cases.map((item) => item.age);
  const weights = cases.map((item) => item.weight);
  return {
    ageMin: Math.min(...ages),
    ageMax: Math.max(...ages),
    weightMin: Math.min(...weights),
    weightMax: Math.max(...weights),
    women: cases.filter((item) => item.sex === "Female").length,
    men: cases.filter((item) => item.sex === "Male").length,
  };
}

/**
 * The dose to put in the field for one medicine.
 *
 * The cases are narrowed to the medicine and the diagnosis on the visit — the same medicine is
 * dosed differently for a flare-up and for a follow-up. Then the patients are put in order of how
 * far they are from the one in front of the doctor: ten years or ten kilograms count the same, a
 * patient of the other sex costs more than either. The nearest eight vote, each with the weight of
 * its closeness, and the dose that wins is the one written beside the cohort it was read from.
 *
 * When the doctor has never written the medicine for that diagnosis, the whole book is asked; when
 * they have never written it at all, the cabinet's does the reading, and the note says so.
 */
export function suggestDose(
  cases: LearningCase[],
  query: DoseSubject & { doctorId: string; medicineId: string },
): DoseSuggestion | null {
  const { doctorId, medicineId, diagnoses } = query;

  const read = (
    pool: LearningCase[],
    source: DoseSuggestion["source"],
  ): DoseSuggestion | null => {
    if (pool.length === 0) return null;
    const age = query.age ?? null;
    const weight = query.weight ?? null;
    const sex = query.sex.trim();
    const distance = (item: LearningCase) =>
      (age === null ? 0 : Math.abs(item.age - age) / 10) +
      (weight === null ? 0 : Math.abs(item.weight - weight) / 8) +
      (sex && item.sex && item.sex !== sex ? 1.5 : 0);
    const nearest = [...pool]
      .map((item) => ({ item, away: distance(item) }))
      .sort((a, b) => a.away - b.away)
      .slice(0, 8);
    /* each neighbour votes for its dose with the weight of how close it is */
    const votes = new Map<string, number>();
    nearest.forEach(({ item, away }) =>
      votes.set(
        item.posology,
        (votes.get(item.posology) ?? 0) + 1 / (1 + away),
      ),
    );
    const winner = [...votes.entries()].sort((a, b) => b[1] - a[1])[0];
    if (!winner) return null;
    const support = nearest.filter(({ item }) => item.posology === winner[0]);
    const settled = settle(support.map(({ item }) => item))!;
    return {
      posology: settled.posology,
      mode: settled.mode,
      amount: settled.amount,
      unit: settled.unit,
      supply: supplyLabel(
        settled.mode,
        settled.amount,
        settled.unit,
        SEED_MEDICINES.find((item) => item.id === medicineId)?.container,
      ),
      support: support.length,
      pool: pool.length,
      source,
      cohort: cohortOf(support.map(({ item }) => item)),
      closeness:
        support.reduce((sum, entry) => sum + entry.away, 0) / support.length,
    };
  };

  const forMedicine = cases.filter((item) => item.medicineId === medicineId);
  const mine = forMedicine.filter((item) => item.doctorId === doctorId);
  const narrow = (pool: LearningCase[]) =>
    diagnoses.length
      ? pool.filter(
          (item) => item.diagnosis !== "" && diagnoses.includes(item.diagnosis),
        )
      : pool;

  return (
    read(narrow(mine), "doctor") ??
    (diagnoses.length ? read(mine, "doctor") : null) ??
    read(narrow(forMedicine), "clinic") ??
    read(forMedicine, "clinic") ??
    null
  );
}

/* ------------------------------------------------------------------------------------------
   What the profile shows
-------------------------------------------------------------------------------------------- */

export type MedicineStat = {
  medicineId: string;
  name: string;
  count: number;
  share: number;
  posology: string;
  supply: string;
  /** the diagnosis it is most often written for */
  topDiagnosis: string;
};

export type DiagnosisStat = {
  code: string;
  label: string;
  count: number;
  share: number;
  /** the medicine it most often comes with */
  medicineId: string;
};

export type ReasonStat = { reason: string; count: number; share: number };

export type LearnedDose = {
  medicineId: string;
  name: string;
  diagnosis: string;
  posology: string;
  supply: string;
  support: number;
  ageMin: number;
  ageMax: number;
  weightMin: number;
  weightMax: number;
};

export type LearningSummary = {
  /** the cases read for this doctor */
  cases: number;
  medicines: number;
  diagnoses: number;
  /** the day the first case of the book was written */
  since: string;
  topMedicines: MedicineStat[];
  topDiagnoses: DiagnosisStat[];
  topReasons: ReasonStat[];
  /** exact medication regimens, ordered by how often each was prescribed */
  topProtocols: ProtocolStat[];
  /** the doses the doctor has settled into, one row per medicine and diagnosis */
  doses: LearnedDose[];
};

/** The reasons a visit is booked for, counted off the cases themselves — a reason is a habit too. */
export function reasonCounts(
  cases: LearningCase[],
  doctorId: string,
): ReasonStat[] {
  const mine = cases.filter(
    (item) => item.doctorId === doctorId && item.reason.trim() !== "",
  );
  const byReason = new Map<string, number>();
  mine.forEach((item) => {
    const key = item.reason.trim();
    byReason.set(key, (byReason.get(key) ?? 0) + 1);
  });
  return [...byReason.entries()]
    .map(([reason, count]) => ({
      reason,
      count,
      share: mine.length ? count / mine.length : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

/** Everything the doctor's profile can say about what the app has learned from them. */
export function learningSummary(
  cases: LearningCase[],
  doctorId: string,
  limit = 20,
): LearningSummary {
  const mine = cases.filter((item) => item.doctorId === doctorId);
  const byMedicine = new Map<string, LearningCase[]>();
  const byDiagnosis = new Map<string, LearningCase[]>();
  mine.forEach((item) => {
    const meds = byMedicine.get(item.medicineId) ?? [];
    meds.push(item);
    byMedicine.set(item.medicineId, meds);
    if (item.diagnosis) {
      const diagnoses = byDiagnosis.get(item.diagnosis) ?? [];
      diagnoses.push(item);
      byDiagnosis.set(item.diagnosis, diagnoses);
    }
  });

  const topMedicines: MedicineStat[] = [...byMedicine.entries()]
    .map(([medicineId, list]) => {
      const settled = settle(list)!;
      const byDiagnosis = new Map<string, number>();
      list.forEach((item) => {
        if (!item.diagnosis) return;
        byDiagnosis.set(
          item.diagnosis,
          (byDiagnosis.get(item.diagnosis) ?? 0) + 1,
        );
      });
      const top = [...byDiagnosis.entries()].sort((a, b) => b[1] - a[1])[0];
      return {
        medicineId,
        name: medicineName(medicineId, list),
        count: list.length,
        share: mine.length ? list.length / mine.length : 0,
        posology: settled.posology,
        supply: supplyLabel(
          settled.mode,
          settled.amount,
          settled.unit,
          SEED_MEDICINES.find((item) => item.id === medicineId)?.container,
        ),
        topDiagnosis: top?.[0] ?? "",
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);

  const topDiagnoses: DiagnosisStat[] = [...byDiagnosis.entries()]
    .map(([code, list]) => {
      const byMedicine = new Map<string, number>();
      list.forEach((item) =>
        byMedicine.set(
          item.medicineId,
          (byMedicine.get(item.medicineId) ?? 0) + 1,
        ),
      );
      const top = [...byMedicine.entries()].sort((a, b) => b[1] - a[1])[0];
      return {
        code,
        label: diagnosisLabel(code),
        count: list.length,
        share: mine.length ? list.length / mine.length : 0,
        medicineId: top?.[0] ?? "",
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);

  /* one row per medicine and diagnosis: the modal dose written for it, and the patients it was
     written for — the table the profile shows as "what it would write for you" */
  const doses: LearnedDose[] = [...byMedicine.entries()]
    .flatMap(([medicineId, list]) => {
      const byDiagnosis = new Map<string, LearningCase[]>();
      list.forEach((item) => {
        if (!item.diagnosis) return;
        const group = byDiagnosis.get(item.diagnosis) ?? [];
        group.push(item);
        byDiagnosis.set(item.diagnosis, group);
      });
      return [...byDiagnosis.entries()].map(([diagnosis, group]) => {
        const settled = settle(group)!;
        const cohort = cohortOf(group);
        return {
          medicineId,
          name: medicineName(medicineId, list),
          diagnosis,
          posology: settled.posology,
          supply: supplyLabel(
            settled.mode,
            settled.amount,
            settled.unit,
            SEED_MEDICINES.find((item) => item.id === medicineId)?.container,
          ),
          support: group.length,
          ageMin: cohort.ageMin,
          ageMax: cohort.ageMax,
          weightMin: cohort.weightMin,
          weightMax: cohort.weightMax,
        };
      });
    })
    .sort((a, b) =>
      a.name === b.name
        ? a.diagnosis.localeCompare(b.diagnosis)
        : a.name.localeCompare(b.name),
    );

  return {
    cases: mine.length,
    medicines: byMedicine.size,
    diagnoses: byDiagnosis.size,
    since: mine.reduce(
      (earliest, item) => (item.date < earliest ? item.date : earliest),
      mine[0]?.date ?? "",
    ),
    topMedicines,
    topDiagnoses,
    topReasons: reasonCounts(cases, doctorId).slice(0, limit),
    topProtocols: protocolsForDoctor(cases, doctorId, limit),
    doses,
  };
}
