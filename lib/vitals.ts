/* Références adultes de démonstration, non validées. La comparaison n'est activée que
 * lorsque l'appelant a vérifié l'âge à la date de la mesure ; aucune plage pédiatrique
 * ni interprétation clinique ne sont déduites ici. */

import type { Vitals } from "./mock-data";

export type VitalKey = keyof Vitals;

/** Nothing taken yet: every field empty, nothing to judge. */
export const NO_VITALS: Vitals = {
  bp: "",
  pulse: "",
  temp: "",
  weight: "",
  spo2: "",
  resp: "",
  height: "",
  glucose: "",
  pain: "",
  waist: "",
  headCircumference: "",
  peakFlow: "",
  oxygenFlow: "",
};

/** `none` signifie qu'aucune interprétation n'est disponible, pas que la valeur est normale. */
export type VitalLevel = "normal" | "warning" | "danger" | "none";

export type VitalReading = {
  level: VitalLevel;
  /** "high", "low", or "" when the reading is in range or absent */
  word: string;
  /** the band in words, for the tooltip — "90–139 over 60–89 mmHg" */
  range: string;
};

/**
 * One band: inside `low…high` is normal, inside `watchLow…watchHigh` is a warning, past either end
 * of that is a danger. `range` is the same thing written for a person.
 */
type Band = {
  low: number;
  high: number;
  watchLow: number;
  watchHigh: number;
  range: string;
};

const BANDS: Partial<Record<VitalKey, Band>> = {
  pulse: {
    low: 60,
    high: 100,
    watchLow: 50,
    watchHigh: 120,
    range: "60–100 bpm",
  },
  temp: {
    low: 36,
    high: 37.5,
    watchLow: 35,
    watchHigh: 38.4,
    range: "36.0–37.5 °C",
  },
  spo2: { low: 95, high: 100, watchLow: 90, watchHigh: 100, range: "95–100 %" },
  resp: { low: 12, high: 20, watchLow: 9, watchHigh: 24, range: "12–20 /min" },
  glucose: {
    low: 0.7,
    high: 1.1,
    watchLow: 0.6,
    watchHigh: 1.4,
    range: "0.70–1.10 g/L",
  },
};

/** the two numbers of a pressure, and the band each one is read against */
const PRESSURE = {
  systolic: {
    low: 90,
    high: 139,
    watchLow: 85,
    watchHigh: 159,
    range: "90–139",
  },
  diastolic: { low: 60, high: 89, watchLow: 55, watchHigh: 99, range: "60–89" },
};

/** the BMI is computed, not typed, so its band is read the same way as the rest */
export const BMI_BAND: Band = {
  low: 18.5,
  high: 24.9,
  watchLow: 17,
  watchHigh: 29.9,
  range: "18.5–24.9 kg/m²",
};

/** a number the field may hold: "37,2" is what a French keyboard types for 37.2 */
export const numberOf = (raw: string) => {
  const text = raw.trim().replace(",", ".");
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
};

/** the level of one number in one band, and which way it left */
function judge(value: number, band: Band): { level: VitalLevel; word: string } {
  if (value < band.watchLow || value > band.watchHigh) {
    return { level: "danger", word: value < band.watchLow ? "faible" : "élevée" };
  }
  if (value < band.low) return { level: "warning", word: "faible" };
  if (value > band.high) return { level: "warning", word: "élevée" };
  return { level: "normal", word: "" };
}

const worse = (a: VitalLevel, b: VitalLevel): VitalLevel => {
  const rank = { none: 0, normal: 1, warning: 2, danger: 3 } as const;
  return rank[a] >= rank[b] ? a : b;
};

/** "128/82" — the two numbers of a pressure, in either order of halves */
export function pressureOf(raw: string) {
  const [systolic, diastolic] = raw
    .split("/")
    .map((half) => numberOf(half))
    .filter((value): value is number => value !== null);
  return { systolic: systolic ?? null, diastolic: diastolic ?? null };
}

/** The reading of any one vital, as the window paints it. */
export function reading(key: VitalKey, raw: string, adultReference = false): VitalReading {
  if (!adultReference) return { level: "none", word: "", range: "" };
  if (key === "bp") {
    const { systolic, diastolic } = pressureOf(raw);
    if (systolic === null && diastolic === null) {
      return { level: "none", word: "", range: "90–139 over 60–89 mmHg" };
    }
    let level: VitalLevel = "none";
    let word = "";
    if (systolic !== null) {
      const one = judge(systolic, PRESSURE.systolic);
      level = one.level;
      word = one.word;
    }
    if (diastolic !== null) {
      const two = judge(diastolic, PRESSURE.diastolic);
      level = worse(level, two.level);
      if (two.level !== "normal") word = two.word;
    }
    return { level, word, range: "90–139 over 60–89 mmHg" };
  }

  const band = BANDS[key];
  if (!band) return { level: "none", word: "", range: "" };
  const value = numberOf(raw);
  /* nothing typed yet still knows what it should be: the range stays in the tooltip */
  if (value === null) return { level: "none", word: "", range: band.range };
  const one = judge(value, band);
  return { ...one, range: band.range };
}

/** Syntactic validation only; does not assess clinical plausibility. */
export function validateVitals(vitals: Vitals): string | null {
  for (const field of VITAL_FIELDS) {
    const text = (vitals[field.key] ?? "").trim();
    if (!text) continue;
    if (field.key === "bp") {
      const match = /^(\d{1,3})\s*\/\s*(\d{1,3})$/.exec(text);
      if (!match || Number(match[1]) <= 0 || Number(match[2]) <= 0)
        return "La tension artérielle doit comporter deux nombres positifs séparés par une barre oblique, par exemple 120/80.";
    } else if (field.key === "pain") {
      if (!/^(?:10|[0-9])$/.test(text))
        return "L’intensité de la douleur doit être un nombre entier compris entre 0 et 10.";
    } else if (!/^\d+(?:[.,]\d+)?$/.test(text) || (numberOf(text) ?? 0) <= 0) {
      return `${field.label} doit être un nombre positif.`;
    }
  }
  if (!VITAL_FIELDS.some((field) => (vitals[field.key] ?? "").trim()))
    return "Saisissez au moins une mesure valide.";
  return null;
}

/** Every reading of a visit at once, in the order the window shows them. */
export function readings(vitals: Vitals, adultReference = false): Record<VitalKey, VitalReading> {
  return Object.fromEntries(
    VITAL_FIELDS.map(({ key }) => [key, reading(key, vitals[key] ?? "", adultReference)]),
  ) as Record<VitalKey, VitalReading>;
}

/** How many readings left their range, and the worst of them. */
export function tally(vitals: Vitals, adultReference = false) {
  const all = readings(vitals, adultReference);
  const out = (Object.keys(all) as VitalKey[]).filter((key) => {
    const level = all[key].level;
    return level === "warning" || level === "danger";
  });
  return {
    readings: all,
    out,
    referenceAvailable: adultReference,
    worst: out.reduce<VitalLevel>(
      (level, key) => worse(level, all[key].level),
      adultReference ? "normal" : "none",
    ),
  };
}

/** How a reading is painted, wherever it is shown: the field's ring and ink, the word beside it,
    and the dot of the summary strip. One table, so a warning looks the same on every screen. */
export const LEVEL_CLASS: Record<
  VitalLevel,
  { field: string; word: string; dot: string }
> = {
  none: {
    field: "bg-white border-input text-navy",
    word: "text-muted-foreground",
    dot: "bg-[#c9ced6]",
  },
  normal: {
    field: "bg-white border-input text-navy",
    word: "text-[#4f7c1f]",
    dot: "bg-success-ink",
  },
  warning: {
    field: "bg-[#fff2d4] border-[#dda03f] text-[#7a4d06]",
    word: "text-[#a15c0b]",
    dot: "bg-[#d9a13a]",
  },
  danger: {
    field: "bg-[#fdf0ee] border-[#d98a83] text-destructive",
    word: "text-destructive",
    dot: "bg-[#b4433c]",
  },
};

/** The eight fields of a sheet, in the order the desk, the window and the record show them — one
    list, so a new constant is added once. */
export const VITAL_FIELDS: {
  key: VitalKey;
  label: string;
  unit: string;
  /** how a one-line history names it */
  short: string;
  /** what the field asks for, under it */
  placeholder: string;
}[] = [
  {
    key: "bp",
    label: "Tension artérielle",
    unit: "mmHg",
    short: "TA",
    placeholder: "120/80",
  },
  {
    key: "pulse",
    label: "Pouls",
    unit: "bpm",
    short: "Pouls",
    placeholder: "72",
  },
  {
    key: "temp",
    label: "Température",
    unit: "°C",
    short: "Temp.",
    placeholder: "36.8",
  },
  {
    key: "weight",
    label: "Poids",
    unit: "kg",
    short: "Poids",
    placeholder: "70",
  },
  { key: "spo2", label: "SpO₂", unit: "%", short: "SpO₂", placeholder: "98" },
  {
    key: "resp",
    label: "Fréquence respiratoire",
    unit: "/min",
    short: "FR",
    placeholder: "16",
  },
  {
    key: "height",
    label: "Taille",
    unit: "cm",
    short: "Taille",
    placeholder: "172",
  },
  {
    key: "glucose",
    label: "Glycémie",
    unit: "g/L",
    short: "Glycémie",
    placeholder: "0.95",
  },
  {
    key: "pain",
    label: "Intensité de la douleur",
    unit: "/10",
    short: "Douleur",
    placeholder: "0–10",
  },
  {
    key: "waist",
    label: "Tour de taille",
    unit: "cm",
    short: "Tour de taille",
    placeholder: "90",
  },
  {
    key: "headCircumference",
    label: "Périmètre crânien",
    unit: "cm",
    short: "Périmètre crânien",
    placeholder: "45",
  },
  {
    key: "peakFlow",
    label: "Débit expiratoire de pointe",
    unit: "L/min",
    short: "Débit expiratoire",
    placeholder: "400",
  },
  {
    key: "oxygenFlow",
    label: "Débit d’oxygène supplémentaire",
    unit: "L/min",
    short: "Débit d’oxygène",
    placeholder: "2",
  },
];

export const DEFAULT_VITAL_KEYS: VitalKey[] = [
  "bp",
  "pulse",
  "temp",
  "weight",
  "spo2",
  "resp",
  "height",
  "glucose",
];

/** `BP 128/82 mmHg · Pouls 76 bpm · …` — only what was taken, in the sheet's own order. */
export const vitalsLine = (vitals: Vitals) =>
  VITAL_FIELDS.filter((vital) => (vitals[vital.key] ?? "").trim())
    .map(
      (vital) =>
        `${vital.short} ${(vitals[vital.key] ?? "").trim()} ${vital.unit}`,
    )
    .join(" · ");

/** How many of the eight were taken at all. */
export const takenCount = (vitals: Vitals) =>
  VITAL_FIELDS.filter((vital) => (vitals[vital.key] ?? "").trim()).length;

/** The band that a computed BMI is read against. */
export const judgeBmi = (bmi: string, adultReference = false) => {
  if (!adultReference) return { level: "none" as VitalLevel, word: "" };
  const value = numberOf(bmi);
  if (value === null) return { level: "none" as VitalLevel, word: "" };
  const one = judge(value, BMI_BAND);
  return { ...one };
};
