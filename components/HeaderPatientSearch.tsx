"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";
import { Tooltip } from "./Tooltip";
import { Input } from "@/components/ui/input";
import { useDashboard } from "@/lib/dashboard-context";

const normalize = (value: string) => value.trim().toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Recherche de dossiers par nom ou numéro, sans exposer de données cliniques dans les résultats. */
export function HeaderPatientSearch({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const { state, dispatch, can } = useDashboard();
  const reduceMotion = useSafeReducedMotion();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const results = useRef<HTMLUListElement>(null);
  const listId = useId();
  const allowed = can("records.view");
  const term = normalize(query);
  const matches = term.length < 2 ? [] : state.patients.filter(patient => !patient.archived && (normalize(patient.name).includes(term) || normalize(patient.mrn).includes(term)));
  const shown = matches.slice(0, 8);
  const expanded = open && term.length >= 2;

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  useEffect(() => { if (open) input.current?.focus(); }, [open]);

  useEffect(() => {
    if (!expanded || active < 0 || !results.current) return;
    const list = results.current;
    const option = document.getElementById(`${listId}-${active}`);
    if (!option) return;
    const a = option.getBoundingClientRect(), b = list.getBoundingClientRect();
    if (a.top < b.top) list.scrollTop -= b.top - a.top;
    else if (a.bottom > b.bottom) list.scrollTop += a.bottom - b.bottom;
  }, [active, expanded, listId]);

  if (!allowed) return null;
  const close = () => {
    setOpen(false); setQuery(""); setActive(-1);
    requestAnimationFrame(() => toggle.current?.focus());
  };
  const choose = (id: string) => {
    dispatch({ type: "openPatientSearch", id });
    setOpen(false);
    // La recherche reste disponible si une confirmation de navigation est refusée.
    input.current?.blur();
  };
  return <div ref={root} role="search" aria-label="Recherche de patients" className={`relative ml-auto min-w-0 ${open ? "xl:ml-auto" : "xl:ml-0"} ${open ? "order-last w-full sm:order-none sm:min-w-[140px] sm:w-[180px] sm:flex-[0_1_180px] lg:w-[220px] lg:basis-[220px] xl:w-[280px] xl:basis-[280px]" : "shrink-0"}`}>
    {!open ? <Tooltip label="Rechercher un patient" side="bottom"><button ref={toggle} type="button" aria-label="Ouvrir la recherche de patients" aria-expanded={false} onClick={() => setOpen(true)} className="clinical-touch header-icon-action flex size-[36px] min-w-[36px] items-center justify-center rounded-full bg-white text-[#5c6571] hover:bg-[#f1f4f8] focus-visible:outline-2 focus-visible:outline-[#232c44]"><Search aria-hidden="true" strokeWidth={1.75} className="size-[18px]" /></button></Tooltip> : <div className="clinical-touch flex min-h-[40px] items-center rounded-[10px] border border-[#75808f] bg-white focus-within:border-[#232c44] focus-within:ring-2 focus-within:ring-[#232c44]">
      <Search aria-hidden="true" strokeWidth={1.75} className="ml-[10px] size-[15px] shrink-0 text-[#8692a2]" />
      <Input ref={input} type="search" data-composite-search role="combobox" aria-label="Rechercher un patient" aria-autocomplete="list" aria-haspopup="listbox" aria-expanded={expanded} aria-controls={expanded ? listId : undefined} aria-activedescendant={expanded && active >= 0 && shown[active] ? `${listId}-${active}` : undefined} placeholder="Rechercher un patient…" autoComplete="off" value={query} onFocus={() => setOpen(true)} onChange={event => { setQuery(event.target.value); setActive(-1); setOpen(true); }} onKeyDown={event => {
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
        else if (event.key === "ArrowDown" && shown.length) { event.preventDefault(); setOpen(true); setActive(current => Math.min(current + 1, shown.length - 1)); }
        else if (event.key === "ArrowUp" && shown.length) { event.preventDefault(); setOpen(true); setActive(current => current <= 0 ? 0 : current - 1); }
        else if (event.key === "Enter" && expanded && shown.length) { event.preventDefault(); choose(shown[Math.max(active, 0)].id); }
      }} className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-[8px] py-0 shadow-none focus-visible:ring-0 font-text text-[16px] sm:text-[13px] text-[#232c44] outline-none placeholder:text-[#687484] [&::-webkit-search-cancel-button]:appearance-none" />
      <button type="button" aria-label="Fermer la recherche" onClick={close} className="clinical-touch header-icon-action mr-[2px] flex size-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-full text-[16px] text-[#5c6571] hover:bg-[#eef1f5] focus-visible:outline-2 focus-visible:outline-[#232c44]"><X aria-hidden="true" className="size-[14px]" strokeWidth={1.75} /></button>
    </div>}
    {expanded && <motion.div initial={reduceMotion ? false : {opacity: 0, y: -4}} animate={{opacity: 1, y: 0}} transition={{duration: reduceMotion ? 0 : 0.12}} className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-[12px] border border-[#e4e9f0] bg-white p-[7px] shadow-[0_16px_40px_-14px_rgba(16,24,40,0.35)] sm:left-auto sm:w-[min(320px,calc(100vw-30px))]">
      <p aria-live="polite" className="px-[6px] py-[8px] font-text text-[12px] text-[#5c6571]">{matches.length === 0 ? "Aucun patient trouvé." : `${matches.length} patient${matches.length > 1 ? "s" : ""} trouvé${matches.length > 1 ? "s" : ""}${matches.length > shown.length ? ` · ${shown.length} affichés` : ""}`}</p>
      <ul ref={results} id={listId} role="listbox" aria-label="Résultats de recherche de patients" className="scroll-thin max-h-[min(280px,45dvh)] overflow-y-auto">{shown.map((patient, index) => <li key={patient.id} id={`${listId}-${index}`} role="option" aria-selected={active === index} onMouseEnter={() => setActive(index)} onMouseDown={event => event.preventDefault()} onClick={() => choose(patient.id)} className={`clinical-touch min-h-[44px] cursor-pointer rounded-[8px] px-[10px] py-[9px] ${active === index ? "bg-[#eef2f6]" : "hover:bg-[#f7f9fb]"}`}><span className="block truncate font-text text-[13px] font-semibold text-[#1f2d42]">{patient.name}</span><span className="mt-[3px] block font-text text-[12px] text-[#5c6571]">{patient.mrn}</span></li>)}</ul>
    </motion.div>}
  </div>;
}
