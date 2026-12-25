"use client";
import { SearchSelect } from "./SearchSelect";

import { useState } from "react";
import { extractLabResults } from "@/lib/lab-result-extraction";

import { useDashboard } from "@/lib/dashboard-context";
import type { Patient, Result } from "@/lib/mock-data";
import { Modal } from "./Modal";
import { Skeleton } from "./Skeleton";

const FIELD =
  "clinical-touch min-h-[40px] min-w-0 w-full rounded-lg border border-[#75808f] bg-white px-2.5 font-text text-[16px] text-[#17243a] focus:outline-none focus:ring-2 focus:ring-[#6988b7] sm:text-[13px]";

type ReviewTarget = { result: Result; patient?: never; entryId?: never } | { result?: never; patient: Patient; entryId: string };

export function LabResultReviewDialog({
  result,
  patient,
  entryId,
  onClose,
}: ReviewTarget & { onClose: () => void }) {
  const { dispatch, can } = useDashboard();
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [rows, setRows] = useState<NonNullable<Result["values"]>>(
    result?.values ?? [],
  );

  const handleScan = async (files: File[]) => {
    setFile(files[0] ?? null);
    setScanning(true);
    const detected: NonNullable<Result["values"]> = [];
    const notices: string[] = [];
    for (const picked of files) {
      try {
        const extracted = await extractLabResults(picked);
        detected.push(...extracted);
        notices.push(
          `${picked.name} : ${extracted.length} ligne(s) détectée(s).`,
        );
      } catch (error) {
        notices.push(
          `${picked.name} : ${error instanceof Error ? error.message : "Impossible de lire le document."}`,
        );
      }
    }
    setRows((prev) => [...prev, ...detected]);
    setMessage(
      `${notices.join(" ")} Vérifiez chaque ligne et l’identité du patient à partir du document original. Seules les lignes numériques compatibles sont détectées ; les autres lignes ainsi que les images ou PDF sans texte nécessitent une saisie manuelle. Les nouvelles lignes sont ajoutées aux valeurs déjà présentes.`,
    );
    setScanning(false);
  };

  const updateRow = (
    idx: number,
    patch: Partial<NonNullable<Result["values"]>[number]>,
  ) => {
    setRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    );
  };

  const incomplete = rows.some(row => Boolean(row.label.trim()) !== Boolean(row.value.trim()));
  const approve = () => {
    if (incomplete || scanning || !can("results.sign")) return;
    const clean = rows.filter((r) => r.label.trim() && r.value.trim());
    if (!clean.length) return;
    if (result) dispatch({ type: "resultReview", id: result.id, analytes: clean });
    else if (patient && entryId) dispatch({ type: "labResultRecord", id: entryId, patientId: patient.id, analytes: clean });
    else return;
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      labelledBy="lab-result-review-title"
      title="Vérifier les résultats biologiques"
      wide
      fullScreenMobile
      containedScroll
      subtitle={`${result?.patient ?? patient?.name} · ${result?.title ?? "Résultats biologiques"} · Vérifiez le document original avant validation.`}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="clinical-touch ml-auto min-h-[40px] cursor-pointer rounded-full px-4 py-2.5 font-text text-[12px] font-semibold text-[#5c626b] hover:bg-[#f1f4f8] focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={
              !rows.some((row) => row.label.trim() && row.value.trim()) ||
              incomplete ||
              scanning ||
              !can("results.sign")
            }
            onClick={approve}
            className={`clinical-touch min-h-[40px] rounded-full px-5 py-2.5 font-text text-[12px] font-semibold leading-none focus-visible:outline-2 focus-visible:outline-offset-2 ${
              rows.some((row) => row.label.trim() && row.value.trim()) &&
              !incomplete &&
              !scanning &&
              can("results.sign")
                ? "cursor-pointer bg-navy text-[#f5fdff] hover:brightness-125"
                : "cursor-not-allowed bg-[#eef1f5] text-[#5c6571]"
            }`}
          >
            Valider et enregistrer
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-5 px-4 py-4 sm:px-5 sm:py-5">
        {/* Lecture clinique locale ; aucun fichier n’est conservé dans le dossier. */}
        <div className="flex flex-col gap-[6px]">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#b9c9da] bg-[#f7faff] px-4 py-4 text-center hover:bg-[#eef4fb] focus-within:ring-2 focus-within:ring-[#6988b7]">
            <span className="max-w-full break-all font-text text-[12px] font-semibold text-[#232c44]">
              {scanning
                ? "Analyse du document en cours…"
                : file
                  ? `Document : ${file.name}`
                  : "Choisir un document de résultats"}
            </span>
            <span className="font-text text-[12px] text-[#5c6571]">
              PDF avec texte : détection automatique · Cliquer pour ajouter un
              document
            </span>
            <input
              type="file"
              disabled={scanning}
              accept="image/*,application/pdf"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleScan([f]);
              }}
            />
          </label>
          <button
            type="button"
            disabled={scanning}
            onClick={async () => {
              try {
                const response = await fetch(
                  "/bilan-biologique-diabete-test.pdf",
                );
                if (!response.ok) throw new Error("Exemple indisponible");
                const blob = await response.blob();
                await handleScan([
                  new File([blob], "bilan-biologique-diabete-test.pdf", {
                    type: "application/pdf",
                  }),
                ]);
              } catch {
                setMessage("Impossible de charger le PDF exemple.");
              }
            }}
            className="clinical-touch min-h-[40px] self-end font-text text-[12px] font-semibold text-[#232c44] hover:underline disabled:opacity-50"
          >
            Tester avec le PDF exemple (patient fictif)
          </button>
          {message && (
            <p
              role="status"
              className="break-words rounded-lg border border-[#f1ddaf] bg-[#fffbf1] px-3 py-2.5 font-text text-[12px] leading-relaxed text-[#77500a]"
            >
              {message}
            </p>
          )}
          {!can("results.sign") && (
            <p className="rounded-lg bg-[#fffbf1] px-3 py-2.5 font-text text-[12px] leading-relaxed text-[#77500a]">
              Seul un utilisateur autorisé peut valider et enregistrer les
              résultats. Les valeurs non validées ne sont pas conservées.
            </p>
          )}
        </div>

        {scanning && (
          <div
            role="status"
            aria-label="Analyse des résultats en cours"
            aria-busy="true"
            className="flex flex-col gap-2.5"
          >
            <Skeleton className="h-4 w-40" />
            <Skeleton variant="panel" className="h-20 w-full" />
            <Skeleton variant="line" className="h-8 w-full" />
          </div>
        )}

        {/* Editable analytes table */}
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-text text-[12px] font-semibold text-[#17243a]">
              Résultats à vérifier ({rows.length})
            </span>
            <button
              type="button"
              onClick={() =>
                setRows((prev) => [
                  ...prev,
                  { label: "", value: "", range: "" },
                ])
              }
              className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-[#eef3f9] px-3 py-2 font-text text-[12px] font-semibold text-[#284362] hover:bg-[#e3ebf5] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
+ Ajouter une ligne
            </button>
          </div>

          {incomplete && <p role="alert" className="rounded-lg bg-[#fff0ef] px-3 py-2 text-[12px] font-semibold text-[#8f1d18]">Complétez le paramètre et le résultat de chaque ligne saisie, ou supprimez les lignes incomplètes.</p>}
          {rows.length === 0 ? (
            <p className="rounded-[8px] bg-[#f7f9fb] px-[11px] py-[10px] font-text text-[13px] text-[#5c6571]">
              Ajoutez un PDF contenant du texte pour détecter les résultats, ou
              cliquez sur <strong>+ Ajouter une ligne</strong> pour les saisir
              manuellement.
            </p>
          ) : (
            <div className="space-y-2">
              <div
                aria-hidden="true"
                className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.05fr)_minmax(0,0.95fr)_32px] gap-2 px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#5c6571] sm:grid"
              >
                <span>Paramètre</span>
                <span>Résultat</span>
                <span>Référence</span>
                <span>Indicateur</span>
                <span />
              </div>
              {rows.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-2 gap-2 rounded-xl border border-[#e9eef4] bg-[#f8fafc] p-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.05fr)_minmax(0,0.95fr)_32px] sm:items-center sm:border-0 sm:bg-transparent sm:p-0"
                >
                  <label className="col-span-2 min-w-0 sm:col-span-1">
                    <span className="mb-1 block text-[13px] font-semibold text-[#5c6571] sm:sr-only">
                      Paramètre {idx + 1}
                    </span>
                    <input
                      aria-label={`Paramètre ${idx + 1}`}
                      value={row.label}
                      onChange={(e) =>
                        updateRow(idx, { label: e.target.value })
                      }
                      placeholder="Paramètre"
                      className={FIELD}
                    />
                  </label>
                  <label className="min-w-0">
                    <span className="mb-1 block text-[13px] font-semibold text-[#5c6571] sm:sr-only">
                      Résultat {idx + 1}
                    </span>
                    <input
                      aria-label={`Résultat ${idx + 1}`}
                      value={row.value}
                      onChange={(e) =>
                        updateRow(idx, { value: e.target.value })
                      }
                      placeholder="Valeur et unité"
                      className={FIELD}
                    />
                  </label>
                  <label className="min-w-0">
                    <span className="mb-1 block text-[13px] font-semibold text-[#5c6571] sm:sr-only">
                      Référence {idx + 1}
                    </span>
                    <input
                      aria-label={`Référence ${idx + 1}`}
                      value={row.range ?? ""}
                      onChange={(e) =>
                        updateRow(idx, { range: e.target.value })
                      }
                      placeholder="Intervalle"
                      className={FIELD}
                    />
                  </label>
                  <label className="min-w-0">
                    <span className="mb-1 block text-[13px] font-semibold text-[#5c6571] sm:sr-only">
                      Indicateur {idx + 1}
                    </span>
                    <SearchSelect
                      aria-label={`Indicateur ${idx + 1}`}
                      value={row.flag ?? ""}
                      onChange={(e) =>
                        updateRow(idx, {
                          flag: e.target.value as NonNullable<
                            Result["values"]
                          >[number]["flag"],
                        })
                      }
                      className={FIELD}
                    >
                      <option value="">Non indiqué</option>
                      <option value="high">Élevé</option>
                      <option value="low">Bas</option>
                    </SearchSelect>
                  </label>
                  <button
                    type="button"
                    aria-label={`Supprimer ${row.label || `la ligne ${idx + 1}`}`}
                    onClick={() =>
                      setRows((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="clinical-touch min-h-[40px] min-w-[40px] self-end justify-self-end rounded-lg px-3 py-2.5 text-[12px] font-semibold text-[#9b4b42] hover:bg-[#fdf0ee] focus-visible:outline-2 focus-visible:outline-offset-2 sm:justify-self-center sm:px-2 sm:text-[16px]"
                  >
                    <span className="sm:hidden">Supprimer</span>
                    <span aria-hidden="true" className="hidden sm:inline">
                      ×
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
