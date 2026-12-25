"use client";
import { Plus } from "lucide-react";
import { X } from "lucide-react";
import { SearchSelect } from "./SearchSelect";
import { EmptyState } from "./EmptyState";
import { FormReadiness } from "./FormReadiness";
import { medicineDisplayName, medicineFullDisplayName, prescriptionMedicineDisplayName } from "@/lib/medicine-display";
import { DIAGNOSIS_CATALOG } from "@/lib/clinical-catalog";
import { isLocalDiagnosis } from "@/lib/clinical-catalog-extra";
import { SearchableSelect } from "./SearchableSelect";
import { templateLinesAllowed } from "@/lib/active-medicine-policy";
import { useMedicineFile } from "@/lib/use-medicine-file";
import { Modal } from "./Modal";


/* Les modèles de prescription in My profile: an ordonnance a doctor writes whole — the medicines,
   the dose each is taken at and how much is handed over — kept under their own name, offered on the
   prescription pad of every visit they run, and edited here rather than inside a patient's visit.
   Eight open the practice, three doctor's own each; every one of them can be rewritten, copied or
   thrown away, and the pad follows on the next visit. */

import { useState } from "react";

import { useDashboard } from "@/lib/dashboard-context";
import { padSupply } from "@/lib/format";
import {
  DIAGNOSES,
  PRESCRIPTION_TEMPLATES,
  SEED_MEDICINES,
  type PrescriptionTemplate,
} from "@/lib/mock-data";

const CARD = "rounded-[10px] bg-[#f7f9fb] px-[13px] py-[11px]";
const INPUT =
  "h-[40px] rounded-[7px] border border-[#e1e6ee] bg-white px-[8px] font-text text-[16px] sm:text-[13px] leading-none text-[#0b1020] outline-none transition-colors focus:border-[#232c44] focus:ring-1 focus:ring-[#232c44]";
const FIELD = `${INPUT} w-full`;
const LABEL =
  "font-text text-[12px] font-semibold uppercase leading-none tracking-[0.05em] text-[#5c6571]";
const PILL =
  "rounded-full bg-white px-[7px] py-[3px] font-text text-[12px] font-semibold leading-none tabular-nums text-[#5c626b] ring-inset ring-1 ring-[#e4e9f0]";
const SMALL_BUTTON =
  "cursor-pointer rounded-full bg-[#f1f4f8] px-[8px] py-[4px] font-text text-[12px] font-semibold leading-none text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]";

const nameOf = (id: string) =>
  SEED_MEDICINES.find((item) => item.id === id)?.name ?? "—";

const diagnosisOf = (code: string) =>
  DIAGNOSES.find((item) => item.code === code);

let draftSeq = 0;

/** A blank modèle: its first line empty, the course the cabinet writes most. */
const blank = (doctorId: string): PrescriptionTemplate => ({
  id: `mt-draft-${++draftSeq}`,
  doctorId,
  name: "",
  diagnosis: "",
  note: "",
  lines: [{ medicineId: "", posology: "", quantity: "3 mois" }],
});

/**
 * The models of one doctor: the list they write on the pad, and the editor that rewrites one in
 * place. Everything is filed against the doctor the profile belongs to — never the app's owner.
 */
export function PrescriptionModels({ doctorId }: { doctorId: string }) {
  const { dispatch, state } = useDashboard();
  const medicineFile = useMedicineFile();
  const models = state.templates.filter(
    (template) => template.doctorId === doctorId,
  );
  const [draft, setDraft] = useState<PrescriptionTemplate | null>(null);
  const [problem, setProblem] = useState("");
  const clinic = PRESCRIPTION_TEMPLATES.filter(
    (template) => template.doctorId === doctorId,
  );
  /* the button is live the moment one model differs from the one the clinic opens with — a
     dose rewritten counts, not just a name */
  const untouched =
    models.length === clinic.length &&
    models.every((model, index) => {
      const base = clinic[index];
      return (
        !!base &&
        model.name === base.name &&
        model.diagnosis === base.diagnosis &&
        model.note === base.note &&
        model.lines.length === base.lines.length &&
        model.lines.every((line, at) => {
          const held = base.lines[at];
          return (
            !!held &&
            line.medicineId === held.medicineId &&
            line.posology === held.posology &&
            line.quantity === held.quantity
          );
        })
      );
    });

  const start = (template: PrescriptionTemplate) => {
    setProblem("");
    setDraft({
      ...template,
      lines: template.lines.map((line) => ({ ...line })),
    });
  };

  const patch = (next: Partial<PrescriptionTemplate>) =>
    setDraft((held) => (held ? { ...held, ...next } : held));

  const patchLine = (
    index: number,
    next: Partial<PrescriptionTemplate["lines"][number]>,
  ) =>
    setDraft((held) =>
      held
        ? {
            ...held,
            lines: held.lines.map((line, at) =>
              at === index ? { ...line, ...next } : line,
            ),
          }
        : held,
    );

  const readiness = draft ? [!draft.name.trim() && "Saisissez le nom du modèle.", models.some(model => model.id !== draft.id && model.name.toLowerCase() === draft.name.trim().toLowerCase()) && "Un modèle porte déjà ce nom.", !draft.lines.some(line => line.medicineId && line.posology.trim()) && "Ajoutez un médicament et sa posologie."] : [];
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    const name = draft.name.trim();
    if (!name) {
      setProblem("Saisissez le nom qui apparaîtra sur l’ordonnance.");
      return;
    }
    const held = models.find(
      (model) =>
        model.id !== draft.id &&
        model.name.toLowerCase() === name.toLowerCase(),
    );
    if (held) {
      setProblem(`Un modèle nommé « ${name} » existe déjà.`);
      return;
    }
    if (!draft.diagnosis) { setProblem("Choisissez un diagnostic pour ce modèle."); return; }
    const lines = draft.lines.filter(
      (line) => line.medicineId && line.posology.trim(),
    );
    const previous = models.find(model => model.id === draft.id);
    if (!templateLinesAllowed(previous?.lines ?? [], lines)) { setProblem("Choisissez uniquement des médicaments actifs du référentiel."); return; }
    if (lines.length === 0) {
      setProblem("Ajoutez au moins un médicament et sa posologie au modèle.");
      return;
    }
    dispatch({
      type: "templateSave",
      template: {
        ...draft,
        name,
        note: draft.note.trim(),
        lines: lines.map((line) => ({
          ...line,
          posology: line.posology.trim(),
          quantity: line.quantity.trim() || "3 mois",
        })),
      },
    });
    setDraft(null);
    setProblem("");
  };

  return (
    <div className={`${CARD} md:col-span-2`}>
      <div className="flex flex-wrap items-center gap-[6px]">
        <h3 className="font-text text-[12px] font-semibold leading-none tracking-[-0.02em] text-[#050515]">
          Modèles d’ordonnance
        </h3>
        <span className={PILL}>{models.length}</span>
        <span className="font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
          Modèles personnels proposés sur l’ordonnance de chaque consultation
        </span>
        <button
          type="button"
          disabled={untouched}
          onClick={() => {
            dispatch({ type: "templatesReset", doctorId });
            dispatch({
              type: "toast",
              text: "Les modèles d’ordonnance par défaut ont été rétablis.",
            });
          }}
          className="ml-auto cursor-pointer rounded-full px-[9px] py-[4px] font-text text-[12px] font-semibold leading-none text-[#59626e] transition-colors hover:bg-white hover:text-[#232c44] disabled:cursor-default disabled:text-[#c3cad4] disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
        >
          Rétablir les modèles par défaut
        </button>
      </div>

      <p className="mt-[5px] font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
        Les produits du fichier et les anciens modèles ne sont pas validés. Vérifiez le médicament, le statut, la disponibilité et la posologie lors de chaque utilisation. Une copie est modifiable sans changer l’original ; supprimer un modèle ne modifie pas les consultations déjà saisies.
      </p>

      {models.length === 0 ? (
        <EmptyState compact className="mt-[9px]" title="Aucun modèle enregistré" description="Ajoutez un modèle pour retrouver rapidement les lignes d’ordonnance fréquemment utilisées." />
      ) : (
        <ul className="mt-[9px] flex flex-col gap-[5px]">
          {models.map((model) => {
            const diagnosis = diagnosisOf(model.diagnosis);
            return (
              <li
                key={model.id}
                className="flex flex-wrap items-start gap-[8px] rounded-[8px] bg-white px-[10px] py-[8px] ring-inset ring-1 ring-[#e4e9f0]"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-[6px]">
                    <span className="break-words font-text text-[13px] font-semibold leading-none tracking-[-0.01em] text-[#232c44]">
                      {model.name}
                    </span>
                    <span className="shrink-0 rounded-full bg-[#e3ecff] px-[6px] py-[2px] font-text text-[12px] font-semibold leading-none tabular-nums text-[#1e3d8f]">
                      {isLocalDiagnosis(model.diagnosis) ? "Sans code médical" : model.diagnosis}
                    </span>
                    {diagnosis && (
                      <span className="break-words font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                        {diagnosis.label}
                      </span>
                    )}
                  </span>
                  {model.note && (
                    <span className="mt-[4px] block break-words font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]">
                      {model.note}
                    </span>
                  )}
                  <span className="mt-[5px] flex flex-col gap-[2px]">
                    {model.lines.map((line, index) => (
                      <span
                        key={`${model.id}-${index}`}
                        className="flex items-baseline gap-[5px] break-words font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c626b]"
                      >
                        <span className="text-[#5c6571]" aria-hidden="true">
                          ·
                        </span>
                        <span className="break-words">
                          {prescriptionMedicineDisplayName(line.medicineName ?? nameOf(line.medicineId), line.medicineId)} — {line.posology} ·{" "}
                          {padSupply(line.quantity)}
                        </span>
                      </span>
                    ))}
                  </span>
                </span>

                <span className="flex shrink-0 items-center gap-[4px]">
                  <span className={PILL}>{model.lines.length}</span>
                  <button
                    type="button"
                    onClick={() => start(model)}
                    aria-label={`Modifier le modèle ${model.name}`}
                    className={SMALL_BUTTON}
                  >
                    Modifier
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({ type: "templateDuplicate", id: model.id })
                    }
                    aria-label={`Copier — dupliquer le modèle ${model.name}`}
                    className={SMALL_BUTTON}
                  >
                    Copier
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({ type: "templateRemove", id: model.id })
                    }
                    aria-label={`Supprimer le modèle ${model.name}`}
                    className="grid size-[40px] cursor-pointer place-items-center rounded-full text-[#5c6571] transition-colors hover:bg-[#fde2e1] hover:text-[#9b1c1c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                  >
                    <X aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.8} />
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {!draft && (
        <button
          type="button"
          onClick={() => start(blank(doctorId))}
          className="mt-[10px] flex h-[40px] cursor-pointer items-center gap-[5px] rounded-full bg-navy px-[12px] font-text text-[12px] font-semibold leading-none text-[#f5fdff] transition-[filter] hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020]"
        >
          <Plus aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.8} />
          Nouveau modèle
        </button>
      )}

      <Modal
        open={!!draft}
        onClose={() => { setDraft(null); setProblem(""); }}
        labelledBy="prescription-model-editor-title"
        title={draft?.id.startsWith("mt-draft-") ? "Nouveau modèle d’ordonnance" : "Modifier le modèle d’ordonnance"}
        subtitle="Renseignez le nom, le diagnostic associé et chaque ligne de médicament. Les consultations déjà saisies restent inchangées."
        wide
        fullScreenMobile
        allowPopovers
        onSubmit={save}
        footer={<div className="flex w-full flex-wrap justify-end gap-2"><button type="button" onClick={() => { setDraft(null); setProblem(""); }} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Annuler</button><button type="submit" disabled={readiness.some(Boolean)} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Enregistrer le modèle</button></div>}
      >
        {draft && <div aria-label={`Modèle ${draft.name || "sans nom"}`} className="space-y-3 px-5 py-4">
          <div className="flex flex-wrap items-end gap-[6px]">
            <label className="flex min-w-[190px] flex-1 flex-col gap-[4px]">
              <span className={LABEL}>Nom du modèle</span>
              <input
                data-autofocus
                aria-label="Nom du modèle"
                value={draft.name}
                onChange={(event) => {
                  patch({ name: event.target.value });
                  if (problem) setProblem("");
                }}
                placeholder="HTA — hypertension artérielle"
                className={`${FIELD} font-semibold`}
              />
            </label>
            <label className="flex w-[224px] flex-col gap-[4px]">
              <span className={LABEL}>Diagnostic</span>
              <SearchSelect
                aria-label="diagnostic du modèle"
                value={draft.diagnosis}
                onChange={(event) => patch({ diagnosis: event.target.value })}
                className={`${FIELD} cursor-pointer`}
              >
                <option value="">Choisir un diagnostic</option>
                {draft.diagnosis && !DIAGNOSIS_CATALOG.some(item => item.id === draft.diagnosis) && <option value={draft.diagnosis}>{diagnosisOf(draft.diagnosis)?.label ?? draft.diagnosis} · historique conservé</option>}
                {DIAGNOSIS_CATALOG.map(item => <option key={item.id} value={item.id} data-search={[item.id,...item.synonyms].join(" ")}>{item.label}</option>)}
              </SearchSelect>
            </label>
          </div>

          <label className="mt-[6px] flex flex-col gap-[4px]">
            <span className={LABEL}>Indication</span>
            <input
              aria-label="Indication du modèle"
              value={draft.note}
              onChange={(event) => patch({ note: event.target.value })}
              placeholder="Fond de traitement, un comprimé le matin"
              className={FIELD}
            />
          </label>

          <div className="mt-[9px]">
            <div className="flex flex-wrap items-center gap-[6px]">
              <span className={LABEL}>Lignes de l’ordonnance</span>
              <span className="font-text text-[12px] leading-none text-[#5c6571]">
                Médicament, posologie et quantité
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraft((held) =>
                    held
                      ? {
                          ...held,
                          lines: [
                            ...held.lines,
                            {
                              medicineId: "",
                              posology: "",
                              quantity: "3 mois",
                            },
                          ],
                        }
                      : held,
                  )
                }
                className="ml-auto cursor-pointer rounded-full bg-white px-[8px] py-[4px] font-text text-[12px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0] transition-colors hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
              >
                + Ajouter une ligne
              </button>
            </div>

            <div className="mt-[5px] flex flex-col gap-[4px]">
              {draft.lines.map((line, index) => (
                <div
                  key={index}
                  className="flex flex-wrap items-center gap-[4px] rounded-[8px] bg-white px-[7px] py-[6px] ring-inset ring-1 ring-[#e4e9f0]"
                >
                  <div className="w-full min-w-0 sm:w-[250px]">
                    <SearchableSelect id={`model-medicine-${index}`} label={`Médicament de la ligne ${index + 1}`} placeholder={medicineFile.loading ? "Chargement du fichier…" : medicineFile.error ? "Fichier indisponible" : "Rechercher un médicament…"} options={medicineFile.products.map(item => ({ id: item.id, label: medicineDisplayName(item.name, item.id), meta: `${medicineFullDisplayName(item.name, item.id)} · ${item.meta}`, searchBrand: item.brand, searchFields: item.searchFields }))} selected={line.medicineId ? [line.medicineId] : []} valueLabel={line.medicineId ? medicineDisplayName(line.medicineName ?? nameOf(line.medicineId), line.medicineId) : undefined} searchOnly maxResults={50} disabled={medicineFile.loading || medicineFile.error} onSelect={id => { const medicine = medicineFile.products.find(item => item.id === id); if (medicine) patchLine(index, { medicineId: id, medicineName: medicine.name }); }} />
                  </div>
                  <input
                    aria-label={`Posologie de la ligne ${index + 1}`}
                    value={line.posology}
                    onChange={(event) =>
                      patchLine(index, { posology: event.target.value })
                    }
                    placeholder="1 gél le matin"
                    className={`${INPUT} min-w-0 flex-1`}
                  />
                  <input
                    aria-label={`Quantité de la ligne ${index + 1}`}
                    value={padSupply(line.quantity)}
                    onChange={(event) =>
                      patchLine(index, { quantity: event.target.value })
                    }
                    placeholder="3 mois"
                    className={`${INPUT} w-[96px] shrink-0`}
                  />
                  <button
                    type="button"
                    aria-label={`Retirer la ligne ${index + 1} du modèle`}
                    disabled={draft.lines.length === 1}
                    onClick={() =>
                      setDraft((held) =>
                        held
                          ? {
                              ...held,
                              lines: held.lines.filter((_, at) => at !== index),
                            }
                          : held,
                      )
                    }
                    className="grid size-[40px] shrink-0 cursor-pointer place-items-center rounded-full text-[#5c6571] transition-colors hover:bg-[#fde2e1] hover:text-[#9b1c1c] disabled:cursor-default disabled:text-[#d5dae2] disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                  >
                    <X aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.8} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {problem && <p role="alert" className="font-text text-[12px] font-semibold leading-[1.4] text-[#9b1c1c]">{problem}</p>}
          <FormReadiness messages={readiness} />
        </div>}
      </Modal>
    </div>
  );
}
