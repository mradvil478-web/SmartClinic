"use client";
import { Plus } from "lucide-react";

import { useDashboard, type Consult } from "@/lib/dashboard-context";
import { memberDisplayName } from "@/lib/member-display";
import { PAST_CONSULTS, PAST_PRESCRIPTIONS } from "@/lib/mock-data";
import { VITAL_FIELDS, reading } from "@/lib/vitals";
import { adultReferenceEligible, recordedLocalDay } from "@/lib/patient-age";
import { DEMO_VITAL_MEASUREMENT_DAYS } from "@/lib/demo-consult-history";
import { diagnosisDisplayLabel } from "@/lib/diagnosis-display";
import { PrescriptionHistoryLines } from "./PrescriptionHistoryLines";

// Les dates des seules consultations fictives historiques sont écrites en français.
function demoDay(date: string) {
  const [day, month, year] = date.split(" ");
  const months: Record<string, string> = { "janv.": "01", "févr.": "02", mars: "03", "avr.": "04", mai: "05", juin: "06", "juil.": "07", "août": "08", "sept.": "09", "oct.": "10", "nov.": "11", "déc.": "12" };
  return months[month] && day && year ? `${year}-${months[month]}-${day.padStart(2, "0")}` : "";
}
function sessionDay(day: string) {
  const [year, month, date] = day.split("-");
  return year && month && date ? `${date}/${month}/${year}` : day;
}

/** Liste de consultations propres au patient, sans comparaison automatique ni modification. */
export function ConsultationHistoryPanel({ current }: { current: Consult }) {
  const { state, can } = useDashboard();
  const patient = state.patients.find(item => item.id === current.patientId);
  const doctorName = (id: string) => {
    const member = state.members.find(item => item.id === id);
    return member ? memberDisplayName(member, state.signedInId) : "Médecin non attribué";
  };
  const demo = (PAST_CONSULTS[current.patientId] ?? []).filter(item => {
    const day = demoDay(item.date);
    return day && day <= current.date;
  }).map(item => ({ kind: "demo" as const, item, sort: `${demoDay(item.date)} ${item.time}` }));
  const currentIndex = state.consults.findIndex(item => item.id === current.id);
  const session = state.consults.slice(0, Math.max(0, currentIndex)).filter(item => item.patientId === current.patientId && item.finishedAt)
    .map(item => ({ kind: "session" as const, item, sort: `${item.date} ${item.time}` }));
  const history = [...demo, ...session].sort((a, b) => b.sort.localeCompare(a.sort));
  return <section aria-label="Consultations précédentes" className="min-w-0 rounded-xl border border-[#dce5ee] bg-[#f8fafc] px-[14px] py-3">
    <div className="flex flex-wrap items-baseline gap-2"><h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#5c6571]">Consultations précédentes</h2><span className="ml-auto text-[12px] text-[#59626e]">{history.length} consultation{history.length === 1 ? "" : "s"}</span></div>
    <p className="mt-1 text-[12px] leading-[1.45] text-[#59626e]">Sélectionnez une consultation pour afficher son détail en lecture seule.</p>
    {history.length === 0 ? <p className="mt-3 text-[12px] text-[#59626e]">Aucune consultation précédente disponible pour ce patient.</p> : <ul className="mt-3 space-y-2">{history.map(entry => {
      const { item } = entry;
      const measurementDay = entry.kind === "demo" ? DEMO_VITAL_MEASUREMENT_DAYS[item.id] : recordedLocalDay(entry.item.vitalsRecordedAt);
      const referenceAvailable = adultReferenceEligible(patient, measurementDay);
      const vitals = VITAL_FIELDS.filter(vital => (item.vitals[vital.key] ?? "").trim());
      const prescriptions = entry.kind === "demo" ? (PAST_PRESCRIPTIONS[current.patientId] ?? []).filter(p => p.consultId === item.id) : [];
      return <li key={`${entry.kind}-${item.id}`}><details className="group rounded-lg bg-white ring-1 ring-inset ring-[#dfe6ef]">
        <summary className="clinical-touch cursor-pointer list-none rounded-lg px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] [&::-webkit-details-marker]:hidden">
          <span className="flex items-center justify-between gap-2 text-[12px] font-semibold text-[#40536d]"><span>{entry.kind === "demo" ? item.date : sessionDay(item.date)}{` · ${item.time}`}</span><Plus aria-hidden="true" className="size-[16px] shrink-0 transition-transform group-open:rotate-45" /></span>
          <span className="mt-1 block break-words text-[13px] font-semibold text-[#17233b]">{item.reason || "Motif non renseigné"}</span>
          <span className="mt-1 block text-[12px] text-[#59626e]">{entry.kind === "demo" && !state.members.some(member => member.id === item.doctorId) ? entry.item.authorSnapshot || "Médecin non attribué" : doctorName(item.doctorId)}{entry.kind === "demo" ? " · Données de démonstration" : " · Consultation terminée"}</span>
        </summary>
        <div className="space-y-2 border-t border-[#e8edf3] px-3 py-3 text-[12px] leading-[1.5] text-[#344054]">
          <p className="whitespace-pre-wrap break-words"><strong>Examen clinique :</strong> {item.exam || "Non renseigné"}</p>
          <p className="break-words"><strong>Diagnostics :</strong> {item.diagnoses.map(diagnosisDisplayLabel).join(", ") || "Non renseigné"}</p>
          <div className="break-words"><strong>Constantes enregistrées :</strong> {vitals.length ? <ul className="mt-1 space-y-1">{vitals.map(vital => {
            const value = (item.vitals[vital.key] ?? "").trim();
            const validValue = vital.key === "bp" ? /^\d{1,3}\s*\/\s*\d{1,3}$/.test(value) && value.split("/").every(part => Number(part.trim()) > 0) : /^\d+(?:[.,]\d+)?$/.test(value) && Number(value.replace(",", ".")) > 0;
            const result = reading(vital.key, value, referenceAvailable && validValue);
            const outside = result.level === "warning" || result.level === "danger";
            return <li key={vital.key} className={outside ? "rounded-md bg-[#fdf0ee] px-2 py-1 font-semibold text-[#8d2020]" : "px-2 py-0.5"}>{vital.label} : {item.vitals[vital.key]} {vital.unit}</li>;
          })}</ul> : "Non renseignées"}{vitals.length > 0 && <p className="mt-1 text-[#59626e]">{referenceAvailable ? "Plages adultes de démonstration non validées, sans diagnostic automatique. La glycémie dépend notamment du contexte de prélèvement." : "Date de mesure ou âge fiable indisponible : aucune comparaison aux plages adultes."}</p>}</div>
          {entry.kind === "session" && entry.item.meds.length > 0 && <div><p className="font-semibold">Ordonnance :</p><PrescriptionHistoryLines lines={entry.item.meds} /></div>}
          {prescriptions.map(p => <div key={p.consultId}><p className="font-semibold">Ordonnance fictive associée :</p><PrescriptionHistoryLines lines={p.lines} /></div>)}
          {entry.kind === "session" && <><p className="break-words"><strong>Examens prescrits :</strong> {[...entry.item.tests, ...entry.item.imaging].join(", ") || "Non renseignés"}</p>{can("results.view") && !!entry.item.labComparisons?.length && <p className="break-words"><strong>Résultats saisis manuellement :</strong> {entry.item.labComparisons.map(row => `${row.testName} : ${row.value}${row.unit && row.unit !== "Sans unité" ? ` ${row.unit}` : ""} (${sessionDay(row.performedOn)})`).join(" ; ")}</p>}</>}
        </div>
      </details></li>;
    })}</ul>}
  </section>;
}
