/** Horaires du cabinet, semaine type et conversions d’heure partagées par l’agenda. */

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
