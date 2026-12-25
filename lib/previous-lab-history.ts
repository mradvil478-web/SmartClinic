import type { Consult } from "./dashboard-context";
import { isExpressLabOrder, type Result } from "./mock-data";

/** N'infère aucun lien ni ordre dans le temps pour un document dont l'heure est inconnue. */
export function isLabDocumentBeforeVisit(result: Result, current: Consult): boolean {
  const validDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00.000Z`)) && new Date(`${day}T00:00:00.000Z`).toISOString().slice(0, 10) === day;
  const validTime = (time: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  return validDay(result.date) && validDay(current.date) && (result.date < current.date || (result.date === current.date && validTime(result.time) && validTime(current.time) && result.time < current.time));
}
export function previousLabDocuments(results: Result[], current: Consult, canView: boolean, canViewConfidential: boolean): Result[] {
  if (!canView) return [];
  return results.filter(r => r.patientId === current.patientId && isExpressLabOrder(r) && (r.access !== "confidential" || canViewConfidential) && isLabDocumentBeforeVisit(r, current));
}
export function previousConsultLabSelections(consults: Consult[], current: Consult): Consult[] {
  const index = consults.findIndex(item => item.id === current.id);
  return consults.slice(0, Math.max(index, 0)).filter(item => item.patientId === current.patientId && !!item.finishedAt && item.tests.length > 0);
}

/** La reprise ne déduit ni équivalence ni contenu d'un ancien résumé approximatif. */
export function renewalCheck(tests: string[], reliable: boolean, catalogNames: ReadonlySet<string>) {
  const missing = [...new Set(tests.filter(name => !catalogNames.has(name)))];
  return { missing, allowed: reliable && tests.length > 0 && missing.length === 0 };
}
