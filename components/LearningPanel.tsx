"use client";
import { medicineDisplayName } from "@/lib/medicine-display";

/* Statistiques calculées depuis des consultations fictives et les données de session. */

import { useMemo, useState } from "react";

import { useDashboard } from "@/lib/dashboard-context";
import {
  casesFromExpressResults,
  consultBook,
  diagnosisLabel,
  learningSummary,
  plural,
} from "@/lib/learning";
import { dashboard, fileOf } from "@/lib/mock-data";
import { rankedLabOrders } from "@/lib/lab-frequency";
import { DEMO_STAT_VISITS } from "@/lib/demo-statistics";
import { MedicineManagement } from "./MedicineManagement";
import { frequentReasons } from "@/lib/frequent-reasons";

const CARD = "rounded-card bg-[#f7f9fb] px-[12px] py-[11px]";
const HEADING =
  "font-text text-meta font-semibold uppercase leading-none tracking-[0.06em] text-muted-foreground";
const ROW =
  "flex items-baseline gap-[7px] font-text text-meta leading-none tracking-[-0.01em]";
const NUM =
  "w-[16px] shrink-0 text-right text-meta tabular-nums text-[#b3b9c2]";

/** "12 Feb 2024" — the day the first prescription of the book was written */
function dayLong(iso: string) {
  if (!iso) return "";
  return new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** The share of the book a row stands for, as the bar under it. */
function Bar({ share }: { share: number }) {
  return (
    <span
      aria-hidden="true"
      className="mt-[3px] block h-[3px] w-full overflow-hidden rounded-full bg-[#e8edf4]"
    >
      <span
        className="block h-full rounded-full bg-primary"
        style={{ width: `${Math.max(4, Math.round(share * 100))}%` }}
      />
    </span>
  );
}

export function LearningPanel({
  doctorId,
  doctorName,
}: {
  doctorId: string;
  doctorName: string;
}) {
  const { state } = useDashboard();
  /* how deep the profile reads: the top ten, or the top twenty */
  const [limit, setLimit] = useState(10);

  const demoVisits = useMemo(() => DEMO_STAT_VISITS.filter(visit => visit.doctorId === doctorId), [doctorId]);
  const completed = useMemo(() => state.consults.filter(consult => consult.doctorId === doctorId && !!consult.finishedAt), [state.consults, doctorId]);
  const sessionResults = useMemo(() => {
    const seedIds = new Set(dashboard.results.map(result => result.id));
    return state.results.filter(result => !seedIds.has(result.id));
  }, [state.results]);
  const cases = useMemo(() => {
    const person = (patientId: string) => {
      const record = state.patients.find(
        (candidate) => candidate.id === patientId,
      );
      return {
        age: record?.age ?? 0,
        sex: record ? (fileOf(record).sex ?? "") : "",
      };
    };
    return [
      ...consultBook(demoVisits, () => ({ age: 0, sex: "" }), false),
      ...consultBook(completed, person, false),
      ...casesFromExpressResults(sessionResults, person),
    ];
  }, [completed, demoVisits, state.patients, sessionResults]);

  const summary = useMemo(
    () => learningSummary(cases, doctorId, 20),
    [cases, doctorId],
  );

  const distinctLines = useMemo(() => [...new Map(cases.filter(item => item.doctorId === doctorId).map(item => [item.prescriptionId ?? item.id, item])).values()], [cases, doctorId]);
  const medicineSummary = useMemo(() => learningSummary(distinctLines, doctorId, 20), [distinctLines, doctorId]);
  const visits = [...demoVisits, ...completed];
  const visitCounts = (values: string[][]) => {
    const counts = new Map<string, number>();
    values.forEach(items => new Set(items.map(item => item.trim()).filter(Boolean)).forEach(item => counts.set(item, (counts.get(item) ?? 0) + 1)));
    return [...counts].map(([name, count]) => ({name, count, share: visits.length ? count / visits.length : 0})).sort((a, b) => b.count - a.count);
  };
  const reasons = frequentReasons(doctorId, completed, demoVisits);
  const diagnoses = visitCounts(visits.map(item => item.diagnoses));

  return (
    <div className="flex flex-col gap-[9px]">
      <p className="text-label leading-[1.5] text-ink-soft">Démonstration : statistiques calculées à partir de consultations fictives et des consultations terminées, ordonnances express ou demandes de bilan de cette session. Les exemples sont simulés, pas des données médicales réelles ; les données de session disparaissent au rechargement.</p>
      <div className={`${CARD} flex flex-wrap items-baseline gap-[6px]`}>
        <h3 className="font-text text-meta font-semibold leading-none tracking-[-0.02em] text-[#050515]">
          Activité enregistrée pour ce médecin
        </h3>
        <span className="rounded-full bg-white px-[7px] py-[3px] font-text text-meta font-semibold leading-none tabular-nums text-[#5c626b] ring-inset ring-1 ring-[#e4e9f0]">
          {plural(visits.length, "consultation terminée", "consultations terminées")} · {plural(distinctLines.filter(item => item.doctorId === doctorId).length, "ligne avec posologie", "lignes avec posologie")}
        </span>
        <span className="text-meta text-ink-soft">{demoVisits.length} fictive{demoVisits.length === 1 ? "" : "s"} · {completed.length} en session</span>
        <span className="font-text text-meta leading-none tracking-[-0.01em] text-muted-foreground">
          {plural(medicineSummary.medicines, "médicament", "médicaments")} · {plural(diagnoses.length, "diagnostic", "diagnostics")}{medicineSummary.since ? ` · depuis le ${dayLong(medicineSummary.since)}` : ""}
        </span>
        <span
          role="group"
          aria-label="Nombre de résultats à afficher"
          className="ml-auto flex min-h-[44px] items-center gap-[2px] rounded-full bg-white p-[2px] ring-inset ring-1 ring-[#e4e9f0]"
        >
          {[10, 20].map((depth) => (
            <button
              key={depth}
              type="button"
              aria-pressed={limit === depth}
              onClick={() => setLimit(depth)}
              className={`min-h-[40px] cursor-pointer rounded-full px-[8px] font-text text-meta font-semibold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                limit === depth
                  ? "bg-primary text-white"
                  : "text-ink-soft hover:bg-secondary"
              }`}
            >
              Les {depth} premiers
            </button>
          ))}
        </span>
      </div>

      <MedicineManagement doctorId={doctorId} />

      <div className="grid grid-cols-1 gap-[9px]">
        {/* the diagnoses and the reasons: what the practice is made of */}
        <div className="grid grid-cols-1 gap-[9px] lg:grid-cols-2">
          <div className={`${CARD} flex flex-col`}>
            <div className="flex flex-wrap items-baseline gap-[6px]">
              <p className={HEADING}>Diagnostics des consultations terminées</p>
              <span className="ml-auto font-text text-meta leading-none tabular-nums text-muted-foreground">
                {Math.min(limit, diagnoses.length)} sur {diagnoses.length}
              </span>
            </div>
            {diagnoses.length === 0 ? <p className="mt-2 text-meta text-muted-foreground">Aucun diagnostic dans les consultations terminées.</p> : <ol className="mt-[8px] flex flex-col gap-[7px]">{diagnoses.slice(0, limit).map((row, index) => <li key={row.name}><div className={ROW}><span className={NUM}>{index + 1}</span><span className="min-w-0 flex-1 break-words font-semibold text-[#050515]">{diagnosisLabel(row.name)}</span><span className="shrink-0 tabular-nums text-[#5c626b]">{row.count}×</span></div><Bar share={row.share} /></li>)}</ol>}
          </div>

          <div className={`${CARD} flex flex-col`}>
            <div className="flex flex-wrap items-baseline gap-[6px]">
              <p className={HEADING}>Motifs des consultations terminées</p>
              <span className="ml-auto font-text text-meta leading-none tabular-nums text-muted-foreground">
                {Math.min(limit, reasons.length)} sur {reasons.length}
              </span>
            </div>
            {reasons.length === 0 && <p className="mt-2 text-meta text-muted-foreground">Aucun motif dans les consultations terminées.</p>}
            <ol className="mt-[8px] flex flex-col gap-[6px]">
              {reasons.slice(0, limit).map((row, index) => (
                <li key={row.name}>
                  <div className={ROW}>
                    <span className={NUM}>{index + 1}</span>
                    <span className="min-w-0 flex-1 break-words text-navy">
                      {row.name}
                    </span>
                    <span className="shrink-0 tabular-nums text-[#5c626b]">
                      {row.count}× <span className="font-normal">· {row.demo} fictif{row.demo === 1 ? "" : "s"} · {row.session} session</span>
                    </span>
                  </div>
                  <Bar share={row.share} />
                </li>
              ))}
            </ol>
          </div>
          {(() => {
            const ranked = rankedLabOrders(doctorId, state.consults, sessionResults, DEMO_STAT_VISITS);
            const total = ranked.reduce((sum, row) => sum + row.count, 0) || 1;
            const topLabs = ranked.slice(0, 20);
            if (topLabs.length === 0) return null;
            return (
              <div className={`${CARD} flex flex-col`}>
                <div className="flex flex-wrap items-baseline gap-[6px]">
                  <p className={HEADING}>Examens biologiques prescrits</p>
                  <span className="ml-auto font-text text-meta leading-none tabular-nums text-muted-foreground">
                    {topLabs.length} examens les plus fréquents
                  </span>
                </div>
                <ol className="mt-[8px] flex flex-col gap-[6px]">
                  {topLabs.map(({name, count}, index) => (
                    <li key={name}>
                      <div className={ROW}>
                        <span className={NUM}>{index + 1}</span>
                        <span className="min-w-0 flex-1 break-words text-navy">
                          {name}
                        </span>
                        <span className="shrink-0 tabular-nums text-[#5c626b]">
                          {count}×
                        </span>
                      </div>
                      <Bar share={count / total} />
                    </li>
                  ))}
                </ol>
              </div>
            );
          })()}
        </div>
      </div>

      <div className={`${CARD} flex flex-col`}>
        <div className="flex flex-wrap items-baseline gap-[6px]">
          <p className={HEADING}>Protocoles les plus prescrits</p>
          <span className="ml-auto font-text text-meta leading-none tabular-nums text-muted-foreground">
            Classement selon le nombre d’ordonnances
          </span>
        </div>
        {summary.topProtocols.length === 0 ? (
          <p className="mt-[8px] font-text text-meta text-muted-foreground">
            Les protocoles apparaîtront ici lorsque des ordonnances complètes auront été enregistrées.
          </p>
        ) : (
          <div role="region" aria-label="Protocoles les plus prescrits" tabIndex={0} className="scroll-thin mt-[8px] max-h-[190px] overflow-y-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <table className="w-full min-w-[650px] border-collapse text-left">
              <thead>
                <tr className="font-text text-meta font-semibold uppercase leading-none tracking-[0.05em] text-muted-foreground">
                  <th className="pb-[5px] font-semibold">Médicament et protocole</th>
                  <th className="pb-[5px] pr-[8px] text-right font-semibold">Nombre</th>
                  <th className="pb-[5px] text-right font-semibold">Dernière utilisation</th>
                </tr>
              </thead>
              <tbody>
                {summary.topProtocols.map((protocol) => (
                  <tr
                    key={`${protocol.medicineId}-${protocol.posology}-${protocol.mode}-${protocol.amount}-${protocol.unit}`}
                    className="border-t border-[#e8edf4] font-text text-meta leading-[1.35] tracking-[-0.01em] text-[#3f4652]"
                  >
                    <td className="py-[5px] pr-[8px]">
                      <span className="font-semibold text-[#050515]">
                        {medicineDisplayName(protocol.name, protocol.medicineId)}
                      </span>
                      <span className="block text-ink-soft">
                        {protocol.posology}
                        {protocol.supply &&
                          ` · ${protocol.mode === "duration" ? "Qsp " : ""}${protocol.supply}`}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-[5px] pr-[8px] text-right tabular-nums">
                      {protocol.support}×
                    </td>
                    <td className="whitespace-nowrap py-[5px] text-right tabular-nums text-muted-foreground">
                      {dayLong(protocol.lastDate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* the doses: one row per medicine and diagnosis, with the cohort it was read from */}
      <div className={`${CARD} flex flex-col`}>
        <div className="flex flex-wrap items-baseline gap-[6px]">
          <p className={HEADING}>Posologies habituelles</p>
          <span className="ml-auto font-text text-meta leading-none tabular-nums text-muted-foreground">
            {plural(
              summary.doses.length,
              "association médicament–diagnostic",
              "associations médicament–diagnostic",
            )}{" "}
            · à partir des consultations terminées
          </span>
        </div>
        {summary.doses.length === 0 ? <p className="mt-2 text-meta text-muted-foreground">Aucune association médicament–diagnostic disponible pour cette session.</p> : <div role="region" aria-label="Posologies habituelles" tabIndex={0} className="scroll-thin mt-[8px] max-h-[230px] overflow-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          <table className="w-full min-w-[650px] border-collapse text-left">
            <thead>
              <tr className="font-text text-meta font-semibold uppercase leading-none tracking-[0.05em] text-muted-foreground">
                <th className="pb-[5px] font-semibold">Médicament</th>
                <th className="pb-[5px] font-semibold">Diagnostic</th>
                <th className="pb-[5px] font-semibold">Posologie</th>
                <th className="pb-[5px] font-semibold">Profil observé</th>
                <th className="pb-[5px] text-right font-semibold">Cas</th>
              </tr>
            </thead>
            <tbody>
              {summary.doses.map((row) => (
                <tr
                  key={`${row.medicineId}-${row.diagnosis}`}
                  className="border-t border-[#e8edf4] font-text text-meta leading-none tracking-[-0.01em] text-[#3f4652]"
                >
                  <td className="max-w-[130px] break-words py-[5px] pr-[8px] font-semibold text-[#050515]">
                    {medicineDisplayName(row.name, row.medicineId)}
                  </td>
                  <td className="max-w-[150px] break-words py-[5px] pr-[8px]">
                    {diagnosisLabel(row.diagnosis)}
                  </td>
                  <td className="max-w-[170px] break-words py-[5px] pr-[8px]">
                    {row.posology}
                    {row.supply && (
                      <span className="text-muted-foreground"> · {row.supply}</span>
                    )}
                  </td>
                  <td className="py-[5px] pr-[8px] whitespace-nowrap tabular-nums text-muted-foreground">
                    {row.ageMin > 0 && row.ageMax > 0 ? `${row.ageMin}–${row.ageMax} ans` : "Âge non renseigné"} · {row.weightMin > 0 && row.weightMax > 0 ? `${row.weightMin}–${row.weightMax} kg` : "Poids non renseigné"}
                  </td>
                  <td className="py-[5px] text-right tabular-nums text-[#5c626b]">
                    {row.support}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>}
      </div>

      {/* how the reading is made, in the doctor's own words */}
      <div className={`${CARD} flex flex-col gap-[5px]`}>
        <p className={HEADING}>À propos de ces statistiques</p>
        <p className="font-text text-meta leading-[1.5] tracking-[-0.01em] text-ink-soft">
          Les tableaux additionnent les consultations fictives de démonstration et les données de cette session pour {doctorName}. L’activité, les protocoles et les posologies tiennent compte des lignes avec posologie ; le classement des médicaments inclut aussi les lignes sans posologie. Chaque ligne est comptée une fois ; chaque diagnostic ou examen est compté une fois par consultation. Les associations ne prouvent pas l’indication et ne constituent pas une recommandation médicale. Ces exemples ne sont pas ajoutés aux dossiers patients ; ils sont identifiés comme fictifs dans les suggestions de médicaments et ne préremplissent pas la posologie.
        </p>

      </div>
    </div>
  );
}
