"use client";

/* Modèles d’ordonnance réutilisables : chaque modèle regroupe médicaments, posologies et quantités.
   Une sélection ajoute au formulaire les lignes qui n’y figurent pas encore. */

import { useDashboard } from "@/lib/dashboard-context";
import {
  DIAGNOSES,
  SEED_MEDICINES,
  type PrescriptionTemplate,
} from "@/lib/mock-data";

const CARD = "rounded-card bg-[#f7f9fb] px-[14px] py-[12px]";
const HEADING =
  "font-text text-meta font-semibold uppercase leading-none tracking-[0.06em] text-muted-foreground";

const medicineOf = (id: string) =>
  SEED_MEDICINES.find((item) => item.id === id);

const diagnosisOf = (code: string) =>
  DIAGNOSES.find((item) => item.code === code)?.label ?? code;

export function PrescriptionTemplates({
  doctorId,
  taken,
  onAdd,
  expanded = false,
}: {
  /** the doctor whose models are offered — theirs and nobody else's */
  doctorId: string;
  /** Show all model details without a nested scrolling list. */
  expanded?: boolean;
  /** the stock ids already on the pad: the model adds what is missing and says so */
  taken: string[];
  /** put one line on the pad, the way that pad takes them */
  onAdd: (line: PrescriptionTemplate["lines"][number]) => void;
}) {
  const { state, dispatch } = useDashboard();

  /* a modèle belongs to the doctor who wrote it: the pad offers that doctor's own, and nobody
     else's — a doctor who has written none gets the way to write the first */
  const models = state.templates.filter(
    (template) => template.doctorId === doctorId,
  );
  const onIt = new Set(taken);

  const apply = (template: PrescriptionTemplate) => {
    const fresh = template.lines.filter(
      (line) => !onIt.has(line.medicineId) && medicineOf(line.medicineId),
    );
    const held = template.lines.length - fresh.length;
    if (fresh.length === 0) {
      dispatch({
        type: "toast",
        text: expanded
          ? `Tous les médicaments du modèle « ${template.name} » figurent déjà sur l’ordonnance.`
          : `Tous les médicaments du modèle « ${template.name} » figurent déjà sur l’ordonnance.`,
      });
      return;
    }
    fresh.forEach((line) => onAdd(line));
    dispatch({
      type: "toast",
      text: `Modèle « ${template.name} » : ${fresh.length} ligne${fresh.length === 1 ? "" : "s"} ajoutée${fresh.length === 1 ? "" : "s"}${held > 0 ? ` ; ${held} ligne${held === 1 ? "" : "s"} déjà présente${held === 1 ? "" : "s"} sur l’ordonnance` : ""}.`,
    });
  };

  return (
    <div className={`${CARD} flex min-h-0 shrink-0 flex-col`}>
      <div className="flex flex-wrap items-baseline gap-[6px]">
        <p className={HEADING}>Modèles d’ordonnance</p>
        <span className="ml-auto font-text text-meta leading-none tabular-nums text-muted-foreground">
          {models.length}{" "}
          {models.length === 1 ? "prêt à utiliser" : "prêts à utiliser"}
        </span>
      </div>

      {models.length === 0 ? (
        <div className="mt-[8px] rounded-field bg-white px-[10px] py-[10px] ring-inset ring-1 ring-[#e4e9f0]">
          <p className="font-text text-meta leading-[1.45] tracking-[-0.01em] text-muted-foreground">
            {expanded
              ? "Ce médecin n’a pas encore créé de modèle."
              : "Aucun modèle n’a encore été créé pour ce médecin. Les modèles apparaîtront ici et pourront être ajoutés à ses ordonnances."}
          </p>
          <button
            type="button"
            onClick={() =>
              dispatch({ type: "profile", id: doctorId, tab: "models" })
            }
            className="mt-[7px] cursor-pointer rounded-full bg-navy px-[10px] py-[5px] font-text text-meta font-semibold leading-none text-[#f5fdff] transition-[filter] hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020]"
          >
            {expanded ? "Créer un modèle" : "Créer le premier modèle"}
          </button>
        </div>
      ) : (
        <ul
          className={`mt-[8px] flex flex-col gap-[4px] ${expanded ? "" : "scroll-thin max-h-[208px] overflow-y-auto"}`}
        >
          {models.map((template) => (
            <li key={template.id} className="shrink-0">
              <button
                type="button"
                onClick={() => apply(template)}
                aria-label={
                  expanded
                    ? `Utiliser le modèle ${template.name} — ${template.lines.length} ${template.lines.length === 1 ? "médicament" : "médicaments"}`
                    : `Utiliser le modèle ${template.name} — ${template.lines.length} médicament${template.lines.length === 1 ? "" : "s"}`
                }
                className="flex w-full cursor-pointer items-center gap-[8px] rounded-tile bg-white px-[9px] py-[7px] text-left ring-inset ring-1 ring-[#e4e9f0] transition-colors hover:bg-[#fbfcfe] hover:ring-[#c7d3e6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
              >
                <span className="flex size-[16px] shrink-0 items-center justify-center rounded-[4px] bg-[#eef1f5] font-text text-meta font-bold uppercase leading-none tracking-[0.02em] text-[#5c626b]">
                  <span aria-hidden="true">℞</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={`block font-text text-label font-semibold leading-[1.3] tracking-[-0.01em] text-navy ${expanded ? "break-words" : "truncate"}`}
                  >
                    {template.name}
                  </span>
                  <span
                    className={`mt-[4px] block font-text text-meta leading-[1.35] tracking-[-0.01em] text-muted-foreground ${expanded ? "break-words" : "truncate"}`}
                  >
                    {expanded
                      ? ((
                          {
                            I10: "Hypertension artérielle essentielle",
                            E11: "Diabète de type 2",
                            "K29.7": "Gastrite",
                            "G43.9": "Migraine",
                          } as Record<string, string>
                        )[template.diagnosis] ??
                        diagnosisOf(template.diagnosis))
                      : diagnosisOf(template.diagnosis)}{" "}
                    · {template.note}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-[#f1f4f8] px-[6px] py-[2px] font-text text-meta font-semibold leading-none tabular-nums text-[#5c626b]">
                  {template.lines.length}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!expanded && (
        <p className="mt-[7px] font-text text-meta leading-[1.4] tracking-[-0.01em] text-muted-foreground">
          La sélection ajoute les médicaments au formulaire, où chaque ligne reste modifiable. Les modèles sont propres à chaque médecin : Profil → Modèles.
        </p>
      )}
    </div>
  );
}
