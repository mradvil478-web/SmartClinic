"use client";

/* La numérotation et les images sont communes au cabinet ; le format et l’encre se règlent dans le profil. */
import { PrescriptionLetterheadSettings } from "./PrescriptionLetterheadSettings";
import { FileText } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { prescriptionNumber } from "@/lib/format";
import { PRESCRIPTION_SERIAL_MAX, prescriptionSequenceExhausted } from "@/lib/prescription-sequence";
import type { SettingsDraft } from "./SettingsSection";

export function PrescriptionSettings({ reportDraft }: { reportDraft: (draft: SettingsDraft | null) => void }) {
  const { state, dispatch, can } = useDashboard();
  const setup = state.prescription;
  /* the highest number already on a sheet — the sequence may not go back over it */
  const handedOut = state.consults.reduce(
    (highest, consult) => Math.max(highest, consult.serial ?? 0),
    0,
  );

  const exhausted = prescriptionSequenceExhausted(setup.next, handedOut);
  const [draft, setDraft] = useState(() => exhausted ? "" : String(setup.next));
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const mayEdit = can("settings.manage");
  const parsed = /^\d+$/.test(draft) ? Number(draft) : NaN;
  const validNumber = Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= PRESCRIPTION_SERIAL_MAX;
  const valid = validNumber && parsed > handedOut;
  const changed = valid && parsed !== setup.next;
  const dirty = mayEdit && !exhausted && editing && draft !== String(setup.next);
  const discard = useCallback(() => { setDraft(exhausted ? "" : String(setup.next)); setEditing(false); setError(""); }, [setup.next, exhausted]);
  useEffect(() => { if (!editing) setDraft(exhausted ? "" : String(setup.next)); }, [setup.next, editing, exhausted]);
  useEffect(() => { reportDraft({ dirty, discard }); }, [dirty, discard, reportDraft]);
  useEffect(() => () => reportDraft(null), [reportDraft]);
  const applyNumber = () => {
    if (exhausted) return;
    if (valid && !changed) { setError(""); setEditing(false); return; }
    if (!mayEdit) return;
    if (!validNumber) { setError(Number.isSafeInteger(parsed) && parsed > PRESCRIPTION_SERIAL_MAX ? "Le numéro ne peut pas dépasser 9 007 199 254 740 990." : "Saisissez un entier positif valide."); return; }
    if (parsed <= handedOut) { setError(`Le numéro doit être supérieur à ${prescriptionNumber(handedOut)}, déjà attribué.`); return; }
    dispatch({ type: "prescriptionSetup", patch: { next: parsed } });
    setError(""); setEditing(false);
  };
  return (
    <>
    <div className="rounded-[10px] bg-[#f7f9fb] px-[12px] py-[11px]">
      <div className="flex flex-wrap items-center gap-[10px]">
        <span className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-white font-text text-[13px] font-semibold text-[#232c44] ring-inset ring-1 ring-[#e4e9f0]">
          <FileText aria-hidden="true" className="size-[16px]" strokeWidth={1.75} />
        </span>
        <span className="min-w-[150px] flex-1">
          <span className="block font-text text-[14px] font-semibold leading-[1.3] tracking-[-0.02em] text-[#050515]">
            Ordonnances
          </span>
          <span className="mt-[4px] block font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
            Numérotation et en-tête des ordonnances
          </span>
        </span>

        <div className="w-full min-w-0 sm:ml-auto sm:w-auto">
          <label htmlFor="prescription-next" className="block font-text text-[12px] font-semibold uppercase leading-[1.3] tracking-[0.05em] text-[#5c6571]">Prochain numéro d’ordonnance</label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input id="prescription-next" type="number" min={Math.min(PRESCRIPTION_SERIAL_MAX, Math.max(1, handedOut + 1))} max={PRESCRIPTION_SERIAL_MAX} step="1" autoComplete="off" value={draft} disabled={!mayEdit || exhausted} placeholder={exhausted ? "Épuisé" : undefined} onChange={event => { setEditing(true); setDraft(event.target.value); setError(""); }} onBlur={() => { if (editing) applyNumber(); }} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); applyNumber(); } if (event.key === "Escape" && editing) { event.preventDefault(); discard(); } }} aria-invalid={!!error} aria-describedby={`prescription-next-help${error ? " prescription-next-error" : ""}`} className="clinical-touch h-[40px] w-[190px] max-w-full rounded-[10px] border border-[#75808f] bg-white px-2 text-center text-[16px] font-semibold tabular-nums shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] sm:text-[14px]" />
          </div>
          <p id="prescription-next-help" className="mt-1 text-[12px] leading-[1.4] text-[#59626e]">{exhausted ? "Aucun numéro sûr supplémentaire n’est disponible dans cette session." : "Entier positif. Enregistré en quittant le champ ou avec Entrée."}</p>
          {error && <p id="prescription-next-error" role="alert" className="mt-1 text-[12px] leading-[1.4] text-[#b42318]">{error}</p>}
        </div>
      </div>

      <p
        aria-live="polite"
        className="mt-[8px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c6571]"
      >
        {exhausted ? "Numérotation épuisée" : `Prochaine ordonnance : ${prescriptionNumber(setup.next)}`}
        {handedOut > 0
          ? " — les ordonnances déjà numérotées conservent leur numéro"
          : " — aucun numéro n’a encore été attribué dans cette session"}
        . Le format et la couleur d’impression se règlent dans Mon profil, onglet Affichage et impression, pour l’ensemble du cabinet dans cette session.
      </p>
    </div>
    <PrescriptionLetterheadSettings />
    </>
  );
}
