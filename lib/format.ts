/** "Amira Haddad" -> "AH", "Dr. Alexander Vance" -> "AV" */
export function initials(name: string): string {
  return name
    .replace(/^Dr\.\s*/, "")
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/** 4500 -> "4 500 DA": the ledger's money, grouped the way the desk writes it */
export function money(value: number) {
  const rounded = Math.round(value);
  return `${rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} DA`;
}

/** "2026-10-19" -> "19 Oct" */
export function shortDay(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
}

/** [true,true,true,true,true,true,false] -> "Mon–Sat": the clinic's week, the way a sign says it */
export function weekOf(days: boolean[], names: string[]) {
  const open = days.map((on, index) => (on ? index : -1)).filter((i) => i >= 0);
  if (open.length === 0) return "Aucun jour ouvré";
  if (open.length === 7) return "Tous les jours";
  const run = open.every((value, i) => i === 0 || value === open[i - 1] + 1);
  if (run && open.length > 2)
    return `${names[open[0]]}–${names[open[open.length - 1]]}`;
  return open.map((i) => names[i]).join(", ");
}

/** 1 -> "N°0000001": the number a prescription carries, padded the way the pads are printed */
export function prescriptionNumber(value: number) {
  return `N°${String(Math.max(0, Math.round(value))).padStart(7, "0")}`;
}

/* ---------------------------------------------------------------------------------------------
   The printed ordonnance. The pad is written in French even though the app speaks English: these
   four helpers are the only place the two meet.
---------------------------------------------------------------------------------------------- */

/** "2026-10-19" -> "19 octobre 2026": the day a pad is dated, in the pad's own words */
export function padDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** "Amira Haddad" -> "HADDAD Amira": a pad leads with the surname, in capitals */
export function familyFirst(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return name.trim().toUpperCase();
  const family = parts[parts.length - 1].toUpperCase();
  return `${family} ${parts.slice(0, -1).join(" ")}`;
}

/** "1968-03-14" on "2026-10-19" -> "58 ans 7 mois": the age a pad states, months and all */
export function padAge(born: string | undefined, day: string) {
  if (!born) return "";
  const from = new Date(`${born}T00:00:00`);
  const to = new Date(`${day}T00:00:00`);
  let months =
    (to.getFullYear() - from.getFullYear()) * 12 +
    (to.getMonth() - from.getMonth());
  if (to.getDate() < from.getDate()) months -= 1;
  if (months < 0) return "";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${rest} mois`;
  return rest === 0 ? `${years} ans` : `${years} ans ${rest} mois`;
}

/** "Female" -> "Féminin", "Male" -> "Masculin" */
export function padSex(sex: string | undefined) {
  if (!sex) return "";
  const word = sex.trim().toLowerCase();
  if (word.startsWith("f")) return "Féminin";
  if (word.startsWith("m") || word === "homme") return "Masculin";
  return sex;
}

/** the units a prescription counts in time — the ones a Qsp belongs to, where a box is not */
const PAD_DURATIONS = new Set(["day", "days", "month", "months", "jour", "jours", "mois"]);

/** "3 months" -> "Qsp 3 months", "3 boxes" -> "3 boîtes": the pad puts Qsp on a duration, never on a
    count of boxes — a supply is stated, a course is taken as long as */
export function padSupply(quantity: string) {
  const stated = padQuantity(quantity);
  const unit = quantity.trim().split(/\s+/).slice(1).join(" ").toLowerCase();
  return PAD_DURATIONS.has(unit) ? `Qsp ${stated}` : stated;
}

/** "3 boxes" -> "3 boîtes", "1 month" -> "1 mois": the quantity as the pad states it */
export function padQuantity(quantity: string) {
  const [amount, ...rest] = quantity.trim().split(/\s+/);
  const unit = rest.join(" ").toLowerCase();
  const words: Record<string, string> = {
    day: "jour",
    days: "jours",
    month: "mois",
    months: "mois",
    box: "boîte",
    boxes: "boîtes",
    bottle: "flacon",
    bottles: "flacons",
    tube: "tube",
    tubes: "tubes",
    vial: "flacon",
    vials: "flacons",
  };
  return `${amount} ${words[unit] ?? unit}`.trim();
}
