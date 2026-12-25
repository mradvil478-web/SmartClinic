"use client";

import { Monitor, Wifi } from "lucide-react";
import { useRef } from "react";
import { useDashboard } from "@/lib/dashboard-context";

/** Aperçu d’interface uniquement ; ce choix ne démarre pas de service réseau. */
export function NetworkModeSetting() {
  const { state, dispatch } = useDashboard();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const options = [
    { id: "solo" as const, title: "Solo", icon: Monitor, description: "Utilisation sur cet appareil uniquement." },
    { id: "server" as const, title: "Serveur", icon: Wifi, description: "Aperçu d’un accès partagé sur le réseau Wi-Fi du cabinet." },
  ];

  return <div className="grid gap-[12px]">
    <section className="rounded-[10px] bg-[#f7f9fb] p-[14px] ring-1 ring-inset ring-[#e4e9f0]">
      <h3 id="network-mode-title" className="font-text text-[14px] font-semibold text-[#17243a]">Mode de fonctionnement</h3>
      <p id="network-mode-description" className="mt-[4px] font-text text-[12px] leading-[1.45] text-[#59626e]">Choisissez le mode à présenter pour ce cabinet dans cette démonstration.</p>
      <div role="radiogroup" aria-label="Mode de fonctionnement" aria-describedby="network-mode-description" className="mt-[12px] grid gap-[8px] sm:grid-cols-2">
        {options.map(({id,title,icon:Icon,description}, index) => <button key={id} ref={button => { buttons.current[index] = button; }} type="button" role="radio" aria-checked={state.networkMode === id} aria-labelledby={`network-mode-${id}-label`} aria-describedby={`network-mode-${id}-description`} tabIndex={state.networkMode === id ? 0 : -1} onClick={() => dispatch({type:"networkMode",mode:id})} onKeyDown={event => {
          let next: number | undefined;
          if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % options.length;
          if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + options.length) % options.length;
          if (event.key === "Home") next = 0;
          if (event.key === "End") next = options.length - 1;
          if (next === undefined) return;
          event.preventDefault(); buttons.current[next]?.focus(); dispatch({type:"networkMode",mode:options[next].id});
        }} className={`clinical-touch flex min-h-[72px] items-start gap-[10px] rounded-[10px] border bg-white p-[12px] text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${state.networkMode === id ? "border-[#232c44] ring-1 ring-[#232c44]" : "border-[#75808f] hover:bg-[#f8fafc]"}`}>
          <span aria-hidden="true" className={`mt-[1px] flex size-[30px] shrink-0 items-center justify-center rounded-full ${state.networkMode === id ? "bg-[#e8edf5] text-[#232c44]" : "bg-[#f1f4f8] text-[#59626e]"}`}><Icon className="size-[16px]" /></span>
          <span><span id={`network-mode-${id}-label`} className="block font-text text-[13px] font-semibold text-[#17243a]">{title}</span><span id={`network-mode-${id}-description`} className="mt-[3px] block font-text text-[12px] leading-[1.4] text-[#59626e]">{description}</span></span>
        </button>)}
      </div>
    </section>

    <div aria-live="polite">{state.networkMode === "server" ? <section aria-label="Aperçu du mode Serveur" className="rounded-[10px] border border-[#d8e2ed] bg-white p-[14px]">
      <div className="flex flex-wrap items-center gap-[8px]"><Wifi aria-hidden="true" className="size-[17px] text-[#315477]" /><h3 className="font-text text-[13px] font-semibold text-[#17243a]">Accès partagé · aperçu</h3><span className="rounded-full bg-[#fff1d6] px-[8px] py-[3px] font-text text-[10px] font-semibold uppercase tracking-[0.04em] text-[#754e00]">Interface seulement</span></div>
      <p className="mt-[9px] font-text text-[12px] leading-[1.45] text-[#59626e]">Dans une installation réelle, les membres du cabinet ouvriraient la même adresse sur le Wi-Fi et utiliseraient chacun leurs propres identifiants.</p>
      <div className="mt-[9px] flex flex-wrap items-center gap-[7px]"><span className="font-text text-[11px] font-semibold uppercase tracking-[0.05em] text-[#697586]">Exemple d’adresse</span><code className="min-w-0 max-w-full break-all rounded-[7px] border border-[#d8e2ed] bg-[#f8fafc] px-[9px] py-[6px] font-mono text-[13px] font-semibold text-[#233854]">http://192.168.1.66:3000</code></div>
      <p className="mt-[6px] font-text text-[11px] leading-[1.4] text-[#778294]">Adresse illustrative : l’IP réelle dépend du réseau. Ce choix ne démarre pas de serveur, ne crée pas de comptes, ne partage pas les données et ne met pas en place une authentification.</p>
    </section> : <p className="rounded-[9px] bg-[#f7f9fb] px-[12px] py-[10px] font-text text-[12px] leading-[1.45] text-[#59626e]">Mode Solo sélectionné pour cette interface de démonstration.</p>}</div>
  </div>;
}
