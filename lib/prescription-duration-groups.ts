import { padSupply } from './format';

type Line = { quantity: string };
export type PrescriptionDurationGroup<T> = { lines: T[]; sharedQsp?: string };

/** Group only an exact three-month duration; other durations and quantities remain separate.
 * First occurrence determines group order; neither input nor prescription records are modified. */
export function groupPrescriptionDurations<T extends Line>(lines: T[], enabled: boolean): PrescriptionDurationGroup<T>[] {
  if (!enabled) return lines.map(line => ({lines: [line]}));
  const groups: PrescriptionDurationGroup<T>[] = [];
  const byDuration = new Map<string, PrescriptionDurationGroup<T>>();
  for (const line of lines) {
    const supply = padSupply(line.quantity);
    if (supply.toLocaleLowerCase('fr') !== 'qsp 3 mois') {groups.push({lines:[line]}); continue;}
    const key = 'Qsp 3 mois';
    let group = byDuration.get(key);
    if (!group) {group = {lines:[], sharedQsp:key}; groups.push(group); byDuration.set(key,group);}
    group.lines.push(line);
  }
  return groups.map(group => group.lines.length > 1 ? group : {lines:group.lines});
}
