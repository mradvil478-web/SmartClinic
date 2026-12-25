import { localCalendarDay } from "./patient-age";

export type FinancePeriod = "today" | "month" | "year" | "all";

export const FINANCE_PERIODS: { id: FinancePeriod; label: string }[] = [
  { id: "today", label: "Aujourd’hui" },
  { id: "month", label: "Ce mois-ci" },
  { id: "year", label: "Cette année" },
  { id: "all", label: "Toutes les dates" },
];

/** Les filtres financiers suivent la date locale, pas le fuseau horaire UTC. */
export function inFinancePeriod(date: string, period: FinancePeriod, today = localCalendarDay()): boolean {
  if (period === "all") return true;
  if (period === "today") return date === today;
  const [year, month] = date.split("-").map(Number);
  const [todayYear, todayMonth] = today.split("-").map(Number);
  return period === "year" ? year === todayYear : year === todayYear && month === todayMonth;
}
