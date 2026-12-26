"use client";

import { Monitor, Wifi } from "lucide-react";
import { useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useDashboard } from "@/lib/dashboard-context";

/** Adresse d’exemple du mode Serveur ; le QR code n’encode qu’elle, rien d’autre. */
const SHARED_ADDRESS_EXAMPLE = "http://192.168.1.66:3000";

/** Aperçu d’interface uniquement ; ce choix ne démarre pas de service réseau. */
export function NetworkModeSetting() {
  const { state, dispatch } = useDashboard();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const options = [
    { id: "solo" as const, title: "Solo", icon: Monitor, description: "Utilisation sur cet appareil uniquement." },
    { id: "server" as const, title: "Serveur", icon: Wifi, description: "Aperçu d’un accès partagé sur le réseau Wi-Fi du cabinet." },
  ];

  return <div className="grid gap-[12px]">
    <section className="rounded-card bg-[#f7f9fb] p-[14px] ring-1 ring-inset ring-[#e4e9f0]">
      <h3 id="network-mode-title" className="font-text text-body font-semibold text-[#17243a]">Mode de fonctionnement</h3>
      <p id="network-mode-description" className="mt-[4px] font-text text-meta leading-[1.45] text-ink-soft">Choisissez le mode à présenter pour ce cabinet dans cette démonstration.</p>
      <div role="radiogroup" aria-label="Mode de fonctionnement" aria-describedby="network-mode-description" className="mt-[12px] grid gap-[8px] sm:grid-cols-2">
        {options.map(({id,title,icon:Icon,description}, index) => <button key={id} ref={button => { buttons.current[index] = button; }} type="button" role="radio" aria-checked={state.networkMode === id} aria-labelledby={`network-mode-${id}-label`} aria-describedby={`network-mode-${id}-description`} tabIndex={state.networkMode === id ? 0 : -1} onClick={() => dispatch({type:"networkMode",mode:id})} onKeyDown={event => {
          let next: number | undefined;
          if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % options.length;
          if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + options.length) % options.length;
          if (event.key === "Home") next = 0;
          if (event.key === "End") next = options.length - 1;
          if (next === undefined) return;
          event.preventDefault(); buttons.current[next]?.focus(); dispatch({type:"networkMode",mode:options[next].id});
        }} className={`clinical-touch flex min-h-[72px] items-start gap-[10px] rounded-card border bg-white p-[12px] text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${state.networkMode === id ? "border-primary ring-1 ring-primary" : "border-input hover:bg-[#f8fafc]"}`}>
          <span aria-hidden="true" className={`mt-[1px] flex size-[30px] shrink-0 items-center justify-center rounded-full ${state.networkMode === id ? "bg-[#e8edf5] text-navy" : "bg-secondary text-ink-soft"}`}><Icon className="size-[16px]" /></span>
          <span><span id={`network-mode-${id}-label`} className="block font-text text-label font-semibold text-[#17243a]">{title}</span><span id={`network-mode-${id}-description`} className="mt-[3px] block font-text text-meta leading-[1.4] text-ink-soft">{description}</span></span>
        </button>)}
      </div>
    </section>

    <div aria-live="polite">{state.networkMode === "server" ? <section aria-label="Aperçu du mode Serveur" className="rounded-card border border-[#d8e2ed] bg-white p-[14px]">
      <div className="flex flex-wrap items-center gap-[8px]"><Wifi aria-hidden="true" className="size-[17px] text-[#315477]" /><h3 className="font-text text-label font-semibold text-[#17243a]">Accès partagé · aperçu</h3><span className="rounded-full bg-[#fff1d6] px-[8px] py-[3px] font-text text-[10px] font-semibold uppercase tracking-[0.04em] text-[#754e00]">Interface seulement</span></div>
      <p className="mt-[9px] font-text text-meta leading-[1.45] text-ink-soft">Dans une installation réelle, les membres du cabinet ouvriraient la même adresse sur le Wi-Fi et utiliseraient chacun leurs propres identifiants.</p>
      <div className="mt-[9px] flex flex-wrap items-start gap-[12px]">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-[7px]"><span className="font-text text-[11px] font-semibold uppercase tracking-[0.05em] text-[#697586]">Exemple d’adresse</span><code className="min-w-0 max-w-full break-all rounded-tile border border-[#d8e2ed] bg-[#f8fafc] px-[9px] py-[6px] font-mono text-label font-semibold text-[#233854]">{SHARED_ADDRESS_EXAMPLE}</code></div>
          <p className="mt-[6px] font-text text-meta leading-[1.4] text-ink-soft">Scannez le QR code pour ouvrir cette adresse d’exemple sur un autre appareil du cabinet, sans la retaper.</p>
        </div>
        <figure className="flex shrink-0 flex-col items-center gap-[5px] rounded-[9px] border border-[#d8e2ed] bg-white p-[8px]">
          <div role="img" aria-label={`QR code de l’adresse d’exemple ${SHARED_ADDRESS_EXAMPLE}`} className="bg-white p-[2px]">
            <QRCodeSVG value={SHARED_ADDRESS_EXAMPLE} size={96} level="M" bgColor="#ffffff" fgColor="#17243a" aria-hidden="true" focusable="false" />
          </div>
          <figcaption className="max-w-[104px] text-center font-text text-[10px] font-semibold uppercase leading-[1.3] tracking-[0.04em] text-[#697586]">Scanner pour ouvrir</figcaption>
        </figure>
      </div>
      <p className="mt-[6px] font-text text-[11px] leading-[1.4] text-[#778294]">Adresse illustrative : l’IP réelle dépend du réseau. Le QR code n’encode que cette adresse d’exemple. Ce choix ne démarre pas de serveur, ne crée pas de comptes, ne partage pas les données et ne met pas en place une authentification.</p>
    </section> : <p className="rounded-[9px] bg-[#f7f9fb] px-[12px] py-[10px] font-text text-meta leading-[1.45] text-ink-soft">Mode Solo sélectionné pour cette interface de démonstration.</p>}</div>
  </div>;
}
