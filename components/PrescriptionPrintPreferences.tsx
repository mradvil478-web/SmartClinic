"use client";

import { Button } from "@/components/ui/button";
import { useDashboard } from "@/lib/dashboard-context";

/** Déplacement de l’interface : les réglages existants restent communs au cabinet. */
export function PrescriptionPrintPreferences() {
  const { state, can, dispatch } = useDashboard();
  const setup = state.prescription;
  const mayEdit = can("settings.manage");
  const control = (on: boolean) => `clinical-touch min-h-[40px] rounded-full px-4 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] disabled:cursor-not-allowed ${on ? "bg-navy text-white shadow-sm" : "bg-transparent text-[#59626e] hover:bg-[#eef1f5]"}`;
  return <section aria-labelledby="print-preferences-title" className="rounded-[10px] bg-[#f7f9fb] p-4">
    <h2 id="print-preferences-title" className="text-[14px] font-semibold text-[#152238]">Format et couleur d’impression</h2>
    <p className="mt-2 text-[13px] leading-[1.5] text-[#59626e]">Ces réglages existants sont communs au cabinet dans cette session, pas personnels au médecin. Ils s’appliquent aux impressions concernées, y compris les demandes de bilan pour la couleur. Les numéros et l’en-tête restent dans Paramètres.</p>
    {!mayEdit && <p className="mt-2 text-[13px] text-[#59626e]">L’autorisation de gérer les paramètres est nécessaire pour modifier ces réglages.</p>}
    <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-3">
      <div><p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-[#59626e]">Papier</p><div role="group" aria-label="Papier" className="inline-flex max-w-full items-center gap-px rounded-full bg-white p-[3px] ring-1 ring-inset ring-[#cbd3dd]">{(["A5", "A4"] as const).map(paper => <Button key={paper} type="button" size={null} aria-label={`Papier ${paper}`} aria-pressed={setup.paper === paper} disabled={!mayEdit} onClick={() => dispatch({type:"prescriptionSetup",patch:{paper}})} className={control(setup.paper === paper)}>{paper}</Button>)}</div></div>
      <div><p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-[#59626e]">Encre</p><div role="group" aria-label="Encre" className="inline-flex max-w-full items-center gap-px rounded-full bg-white p-[3px] ring-1 ring-inset ring-[#cbd3dd]">{([{id:"colour", label:"Couleur"},{id:"gray", label:"Niveaux de gris"}] as const).map(ink => <Button key={ink.id} type="button" size={null} aria-label={`Encre ${ink.label}`} aria-pressed={setup.ink === ink.id} disabled={!mayEdit} onClick={() => dispatch({type:"prescriptionSetup",patch:{ink:ink.id}})} className={control(setup.ink === ink.id)}>{ink.label}</Button>)}</div></div>
    </div>
  </section>;
}
