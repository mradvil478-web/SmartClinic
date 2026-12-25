"use client";
import { useMemo } from "react";
import { useDashboard } from "./dashboard-context";
import { dashboard, fileOf } from "./mock-data";
import { DEMO_STAT_VISITS } from "./demo-statistics";
import { casesFromExpressResults, consultBook, protocolsForDoctor } from "./learning";

/** Same doctor-scoped sources in management and both prescribing workflows. */
export function useDoctorProtocols(doctorId?: string) {
  const { state } = useDashboard();
  return useMemo(() => {
    if (!doctorId || state.signedInId !== doctorId) return [];
    const person = (id: string) => { const patient = state.patients.find(item => item.id === id); return {age: patient?.age ?? 0, sex: patient ? fileOf(patient).sex ?? "" : ""}; };
    const seedIds = new Set(dashboard.results.map(result => result.id));
    const demo = consultBook(DEMO_STAT_VISITS.filter(item => item.doctorId === doctorId), () => ({age:0,sex:""}), false, true);
    const session = [...consultBook(state.consults.filter(item => item.doctorId === doctorId && !!item.finishedAt), person, false, true), ...casesFromExpressResults(state.results.filter(item => !seedIds.has(item.id)), person, true)];
    return [...protocolsForDoctor(session,doctorId,Number.MAX_SAFE_INTEGER).map(item => ({...item, source:"session" as const})), ...protocolsForDoctor(demo,doctorId,Number.MAX_SAFE_INTEGER).map(item => ({...item, source:"demo" as const}))].sort((a,b) => b.support-a.support || b.lastDate.localeCompare(a.lastDate));
  }, [doctorId, state.signedInId, state.consults, state.patients, state.results]);
}

/** Convert only explicitly recognised positive integer supplies; never guess a unit. */
export function protocolSupply(text: string) {
  const match = text.trim().match(/^(?:qsp\s+)?([1-9]\d*)\s+(jours?|days?|mois|months?|boîtes?|boites?|box(?:es)?|flacons?|bottles?|tubes?|ampoules?|vials?)$/i);
  if (!match || !Number.isSafeInteger(Number(match[1]))) return undefined;
  const amount = Number(match[1]), unit = match[2].toLocaleLowerCase("fr");
  if (/^(jour|day)/.test(unit)) return {mode:"duration" as const,amount,unit:"days" as const};
  if (/^(mois|month)/.test(unit)) return {mode:"duration" as const,amount,unit:"months" as const};
  const container = /^(boîte|boite|box)/.test(unit) ? "BOX" : /^(flacon|bottle)/.test(unit) ? "BOTTLE" : /^tube/.test(unit) ? "TUBE" : "VIAL";
  return {mode:"quantity" as const,amount,unit:container as "BOX"|"BOTTLE"|"TUBE"|"VIAL"};
}
