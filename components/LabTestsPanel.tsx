"use client";

import { useEffect, useState } from "react";
import { GripVertical, X, Printer, Save, Check, Plus } from "lucide-react";
import { motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useDashboard, type Consult } from "@/lib/dashboard-context";
import { PreviousLabHistory } from "./PreviousLabHistory";
import { rankedLabOrders } from "@/lib/lab-frequency";
import { DEMO_STAT_VISITS } from "@/lib/demo-statistics";
import { dashboard } from "@/lib/mock-data";
import { SearchSelect } from "./SearchSelect";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Modal } from "./Modal";

import { LAB_CATALOGUE, LAB_CATEGORIES, matchesLabSearch, type LabCategory } from "@/lib/lab-catalog";

const CARD = "min-w-0 rounded-xl border border-[#dce5ee] bg-[#f8fafc] px-[14px] py-[12px]";
const HEADING =
  "font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]";

export function LabTestsPanel({
  doctorId,
  consult,
  anthropometry = [],
  picked,
  onToggle,
  onReorder,
  onPrint,
  onOptionsChange,
  printDisabled = false,
}: {
  printDisabled?: boolean;
  doctorId: string;
  consult: Consult;
  anthropometry?: { label: string; value: string; unit: string; date: string }[];
  picked: string[];
  onToggle: (testName: string) => void;
  onReorder?: (nextTests: string[]) => void;
  onOptionsChange?: (opts: {
    urgency: "routine" | "urgent";
    fasting: boolean;
    indication: string;
  }) => void;
  onPrint: (opts: {
    urgency: "routine" | "urgent";
    fasting: boolean;
    indication: string;
  }) => void;
}) {
  const { state, dispatch } = useDashboard();
  const reduceMotion = useSafeReducedMotion();
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [libraryTab, setLibraryTab] = useState<"catalog" | "models">("catalog");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<LabCategory>("Tous");
  const [urgency, setUrgency] = useState<"routine" | "urgent">("routine");
  const [fasting, setFasting] = useState(false);
  const [indication, setIndication] = useState("");
  useEffect(() => {
    onOptionsChange?.({ urgency, fasting, indication });
  }, [urgency, fasting, indication, onOptionsChange]);
  const [savingModel, setSavingModel] = useState(false);
  const [modelTitle, setModelTitle] = useState("");

  const myLabModels = state.labTemplates.filter(
    (item) => !item.doctorId || item.doctorId === doctorId,
  );

  const initialResultIds = new Set(dashboard.results.map(item => item.id));
  const ranking = rankedLabOrders(doctorId, state.consults, state.results.filter(item => !initialResultIds.has(item.id)), DEMO_STAT_VISITS);
  const labRanks = new Map(ranking.map((row, index) => [row.name, {...row, index}]));

  const filtered = LAB_CATALOGUE.filter((item) =>
    (category === "Tous" || item.category === category) && matchesLabSearch(item, query),
  ).sort((a, b) => (labRanks.get(a.name)?.index ?? Number.MAX_SAFE_INTEGER) - (labRanks.get(b.name)?.index ?? Number.MAX_SAFE_INTEGER));

  const catalogNames = new Set(LAB_CATALOGUE.map(item => item.name));
  const unavailablePicked = picked.filter(name => !catalogNames.has(name));
  const applyBundle = (tests: string[]) => {
    if (tests.some(name => !catalogNames.has(name))) return;
    for (const name of new Set(tests)) {
      if (!picked.includes(name)) onToggle(name);
    }
  };

  const clearAll = () => {
    for (const name of picked) {
      onToggle(name);
    }
  };

  return (
    <div
      role="tabpanel"
      id="panel-labs"
      aria-labelledby="tab-labs"
      className="scroll-thin mt-[12px] grid min-h-0 flex-1 grid-cols-1 items-stretch gap-3 overflow-y-auto overscroll-contain xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)] xl:overflow-hidden"
    >
      <section aria-label="Catalogue et modèles d’analyses" className="flex max-h-[55vh] min-h-0 min-w-0 flex-col gap-[10px] overflow-y-auto overscroll-contain scroll-thin xl:max-h-none">
      {/* Recherche, modèles et préparation de la prescription. */}
      <Tabs value={libraryTab} onValueChange={value => { if (value === "catalog" || value === "models") setLibraryTab(value); }} className="min-w-0 gap-[10px]">
        <TabsList unstyled aria-label="Sources des analyses" className="flex w-full gap-1 rounded-full bg-[#eef1f5] p-1">
          {([{ id: "catalog", label: "Catalogue" }, { id: "models", label: "Modèles" }] as const).map(tab => <TabsTrigger unstyled key={tab.id} value={tab.id} id={`lab-library-tab-${tab.id}`} aria-controls={`lab-library-panel-${tab.id}`} className={`clinical-touch min-h-[40px] min-w-0 flex-1 rounded-full px-3 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${libraryTab === tab.id ? "bg-white text-[#172b4d] shadow-sm" : "text-[#59626e] hover:bg-white/70"}`}>{tab.label}</TabsTrigger>)}
        </TabsList>
        <div role="tabpanel" id="lab-library-panel-models" aria-labelledby="lab-library-tab-models" hidden={libraryTab !== "models"} className="min-w-0">
          <div className={CARD}>
            <div className="flex items-baseline justify-between gap-[6px]">
              <span className={HEADING}>Mes modèles d’analyses</span>
              <span className="font-text text-[12px] text-[#5c6571]">
                Appliquer en un clic
              </span>
            </div>
            {myLabModels.length === 0 && <p className="mt-3 text-[13px] text-[#59626e]">Aucun modèle d’analyses enregistré.</p>}
            <ul aria-label="Modèles d’analyses" className="mt-[8px] flex flex-col gap-[4px]">
              {myLabModels.map((model) => {
                const allSelected = model.tests.every((t) => picked.includes(t));
                const missing = model.tests.filter(name => !catalogNames.has(name));
                return (
                  <li key={model.id} className="min-w-0">
                  <button
                    type="button"
                    disabled={missing.length > 0}
                    onClick={() => applyBundle(model.tests)}
                    className={`clinical-touch flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-[10px] py-[7px] text-left font-text text-[13px] font-semibold leading-[1.35] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${
                      allSelected
                        ? "bg-[#232c44] text-white hover:bg-[#232c44] hover:text-white"
                        : "bg-white text-[#232c44] ring-inset ring-1 ring-[#dbe2ec] hover:bg-[#eef2f7]"
                    } disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    <span className="min-w-0 break-words">{model.title} ({model.tests.length})</span><span className="shrink-0 text-[12px]">{allSelected ? "Ajouté" : "Ajouter"}</span>
                  </button>
                  {missing.length > 0 && <p className="max-w-full break-words text-[12px] leading-[1.4] text-[#805827]">Modèle non applicable : absent du catalogue importé : {missing.join(" · ")}. Recréez-le après vérification.</p>}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div role="tabpanel" id="lab-library-panel-catalog" aria-labelledby="lab-library-tab-catalog" hidden={libraryTab !== "catalog"} className="min-w-0">
        <div className={`${CARD} flex flex-1 flex-col`}>
          <div className="flex flex-wrap items-center justify-between gap-[8px]">
            <span className={HEADING}>Catalogue des analyses</span>
            <Input
              type="search"
              aria-label="Rechercher une analyse"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher une analyse…"
              className="h-[40px] w-full rounded-[7px] border border-[#75808f] bg-white px-[9px] py-0 shadow-none focus-visible:ring-2 focus-visible:ring-[#232c44] font-text text-[13px] text-[#050515] placeholder:text-[#5c6571] focus:outline-none focus:ring-2 focus:ring-[#232c44] sm:w-[220px]"
            />
          </div>

          <label className="mt-2 block max-w-[320px] text-[12px] font-semibold text-[#5c6571]">Catégorie
            <SearchSelect aria-label="Catégorie des analyses à prescrire" value={category} onChange={event => setCategory(event.target.value)}>{LAB_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat === "Tous" ? "Toutes les catégories" : cat}</option>)}</SearchSelect>
          </label>

          <p aria-live="polite" className="mt-2 text-[12px] text-[#59626e]">{filtered.length} analyse(s) dans le catalogue</p>
          <ul aria-label="Analyses du catalogue" tabIndex={0} className="scroll-thin mt-[10px] flex max-h-[360px] flex-col gap-[4px] overflow-y-auto overscroll-contain rounded-[8px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">
            {filtered.map((item) => {
              const on = picked.includes(item.name);
              return (
                <li key={item.id} className="min-w-0"><button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onToggle(item.name)}
                  className={`clinical-touch flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-[10px] py-[6px] text-left font-text text-[13px] font-semibold leading-[1.35] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${
                    on
                      ? "bg-navy text-[#e6eff9] hover:brightness-125"
                      : "bg-white text-[#232c44] ring-inset ring-1 ring-[#e4e9f0] hover:bg-[#eef2f7]"
                  }`}
                >
                  <span className="min-w-0 break-words"><span>{item.name}</span>
                  {item.note && item.id !== "AN0215" && <span className={`text-[12px] font-normal leading-[1.4] ${on ? "text-[#d9e3ef]" : "text-[#5c6571]"}`}> · {item.note}</span>}
                  {item.abbreviation && (
                    <span
                      className={`ml-1 text-[12px] font-medium ${
                        on ? "text-[#d9e3ef]" : "text-[#5c6571]"
                      }`}
                    >
                      {item.abbreviation}
                    </span>
                  )}</span>
                  {on ? <Check aria-hidden="true" className="size-4 shrink-0" /> : <Plus aria-hidden="true" className="size-4 shrink-0" />}
                </button></li>
              );
            })}
          </ul>
          {filtered.length === 0 && <p className="mt-2 font-text text-[13px] text-[#5c6571]">Aucune analyse biologique ne correspond à « {query} ».</p>}
        </div>
        </div>
      </Tabs>
      </section>

      {/* Right: Ordered tests summary, fasting/urgency, indication & print */}
      <div role="region" aria-label="Demande d’analyses" className={`${CARD} flex max-h-[55vh] min-h-0 flex-col justify-between gap-[10px] overflow-y-auto overscroll-contain scroll-thin xl:max-h-none`}>
        <div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <span className={HEADING}>
              Demande d’analyses ({picked.length})
            </span>
            {picked.length > 0 && (
              <button
                type="button"
                onClick={clearAll}
                aria-label="Effacer toutes les analyses sélectionnées"
                className="clinical-touch min-h-[40px] cursor-pointer rounded px-1 font-text text-[12px] font-semibold text-[#9b1c1c] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
              >
                Effacer
              </button>
            )}
          </div>

          {unavailablePicked.length > 0 && <p role="status" className="mt-2 rounded-lg bg-[#fff8e9] p-3 text-[12px] leading-[1.4] text-[#805827]">Libellés déjà sélectionnés absents du catalogue importé : {unavailablePicked.join(" · ")}. Ils restent conservés ; vérifiez-les avant impression.</p>}
          {picked.length === 0 ? (
            <p className="mt-[10px] rounded-[8px] bg-white px-[11px] py-[12px] font-text text-[13px] text-[#5c6571] ring-inset ring-1 ring-[#e4e9f0]">
              Aucune analyse sélectionnée. Choisissez une ou plusieurs analyses dans le catalogue.
            </p>
          ) : (
            <motion.ul initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.12 }} aria-label="Analyses sélectionnées" className="mt-[4px] flex flex-col gap-[2px]">
              {picked.map((name, idx) => (
                <li
                  key={name}
                  draggable={Boolean(onReorder)}
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => {
                    if (onReorder) e.preventDefault();
                  }}
                  onDrop={() => {
                    if (!onReorder || dragIndex === null || dragIndex === idx) {
                      setDragIndex(null);
                      return;
                    }
                    const next = [...picked];
                    const [moved] = next.splice(dragIndex, 1);
                    next.splice(idx, 0, moved);
                    onReorder(next);
                    setDragIndex(null);
                  }}
                  onDragEnd={() => setDragIndex(null)}
                  className={`flex min-h-[40px] items-center justify-between gap-[6px] rounded-[7px] bg-white pl-[10px] pr-[2px] ring-inset ring-1 ring-[#e4e9f0] transition-opacity ${
                    onReorder ? "cursor-grab active:cursor-grabbing" : ""
                  } ${dragIndex === idx ? "opacity-50" : ""}`}
                >
                  <span className="flex min-w-0 items-center gap-[6px] font-text text-[13px] font-medium text-[#0b1020]">
                    {onReorder && (
                      <GripVertical aria-hidden="true" className="size-[12px] shrink-0 select-none text-[#b3b9c2]" strokeWidth={1.75} />
                    )}
                    <span className="min-w-0 break-words leading-[1.4]">
                      {idx + 1}. {name}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Retirer ${name}`}
                    onClick={() => onToggle(name)}
                    className="clinical-touch min-h-[40px] min-w-[40px] inline-flex items-center justify-center cursor-pointer rounded-full px-[5px] py-[2px] font-text text-[13px] font-semibold text-[#5c6571] hover:bg-[#fdf0ee] hover:text-[#9b1c1c]"
                  >
                    <X aria-hidden="true" className="size-[12px]" strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </motion.ul>
          )}

          <div className="mt-[12px] flex flex-wrap items-center gap-[8px]">
            <div className="flex items-center gap-[3px] rounded-full bg-white p-[2px] ring-inset ring-1 ring-[#e4e9f0]">
              {(["routine", "urgent"] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={urgency === level}
                  onClick={() => setUrgency(level)}
                  className={`clinical-touch min-h-[40px] cursor-pointer rounded-full px-[9px] py-[4px] font-text text-[12px] font-semibold capitalize leading-none transition-colors ${
                    urgency === level
                      ? level === "urgent"
                        ? "bg-[#9b1c1c] text-white"
                        : "bg-navy text-white"
                      : "text-[#5c626b] hover:text-[#232c44]"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-pressed={fasting}
              onClick={() => setFasting((f) => !f)}
              className={`clinical-touch min-h-[40px] cursor-pointer rounded-full px-[10px] py-[5px] font-text text-[12px] font-semibold leading-none ring-inset ring-1 transition-colors ${
                fasting
                  ? "bg-[#232c44] text-white ring-[#232c44]"
                  : "bg-white text-[#5c626b] ring-[#e4e9f0] hover:bg-[#eef2f7]"
              }`}
            >
              À jeun
            </button>
          </div>

          <label className="mt-[10px] block">
            <span className={HEADING}>Indication clinique / note</span>
            <Textarea
              value={indication}
              onChange={(e) => setIndication(e.target.value)}
              placeholder="Ex. : suivi du diabète, contrôle de la fonction rénale…"
              rows={2}
              className="mt-[5px] field-sizing-fixed min-h-0 w-full resize-none rounded-[8px] border border-[#75808f] bg-white px-[9px] py-[7px] shadow-none focus-visible:ring-2 focus-visible:ring-[#232c44] font-text text-[13px] text-[#050515] placeholder:text-[#5c6571] focus:outline-none focus:ring-2 focus:ring-[#232c44]"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-[6px]">
          {!savingModel && (
            <Button
              type="button"
              variant="outline"
              size={null}
              onClick={() => { setModelTitle(""); setSavingModel(true); }}
              disabled={picked.length === 0 || unavailablePicked.length > 0}
              className="clinical-touch min-h-[40px] min-w-0 disabled:cursor-not-allowed disabled:opacity-50 w-full cursor-pointer rounded-full bg-white py-[7px] font-text text-[12px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#dbe2ec] transition-colors hover:bg-[#eef2f7]"
            >
              <Save aria-hidden="true" className="size-[12px]" strokeWidth={1.75} />
              Enregistrer modèle
            </Button>
          )}
          {anthropometry.length > 0 && (
            <p className="col-span-2 mb-[8px] font-text text-[12px] leading-[1.5] text-[#5c626b]">
              À vérifier avant impression : {anthropometry.map((item) => `${item.label} ${item.value} ${item.unit} (saisie le ${item.date})`).join(" · ")}. Modifiez ces valeurs dans l’onglet Consultation si nécessaire.
            </p>
          )}
          <Button
            type="button"
            disabled={picked.length === 0 || printDisabled}
            onClick={() => onPrint({ urgency, fasting, indication })}
            aria-label={`Imprimer le bilan biologique (${picked.length})`}
            className={`clinical-touch min-h-[40px] min-w-0 w-full rounded-full px-2 py-[8px] font-text text-[13px] font-semibold leading-none transition-[filter,transform] ${
              picked.length > 0 && !printDisabled
                ? "cursor-pointer bg-navy text-[#f5fdff] hover:brightness-125 active:scale-[0.99]"
                : "cursor-not-allowed bg-[#eef1f5] text-[#5c6571]"
            }`}
          >
            <Printer aria-hidden="true" className="size-[12px]" strokeWidth={1.75} />
            Imprimer
          </Button>
        </div>
      </div>
      <Modal
        open={savingModel}
        onClose={() => { setSavingModel(false); setModelTitle(""); }}
        labelledBy="lab-template-modal-title"
        title="Enregistrer un modèle de bilan"
        subtitle={`${picked.length} ${picked.length === 1 ? "analyse sera enregistrée" : "analyses seront enregistrées"} dans vos modèles.`}
        onSubmit={(event) => {
          event.preventDefault();
          const title = modelTitle.trim();
          if (!title || picked.length === 0 || unavailablePicked.length > 0) return;
          dispatch({ type: "labTemplateAdd", doctorId, title, tests: picked });
          setModelTitle("");
          setSavingModel(false);
        }}
        footer={<div className="flex w-full flex-wrap justify-end gap-2">
          <button type="button" onClick={() => { setSavingModel(false); setModelTitle(""); }} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Annuler</button>
          <button type="submit" disabled={!modelTitle.trim() || picked.length === 0 || unavailablePicked.length > 0} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Enregistrer le modèle</button>
        </div>}
      >
        <div className="space-y-3 px-5 py-4">
          <label className="block">
            <span className="font-text text-[13px] font-semibold text-[#344054]">Nom du modèle</span>
            <Input
              data-autofocus
              type="text"
              aria-label="Nom du modèle d’analyse"
              value={modelTitle}
              onChange={(event) => setModelTitle(event.target.value)}
              placeholder="Ex. : bilan de suivi du diabète"
              className="clinical-touch mt-1 h-[40px] w-full rounded-[7px] border border-[#75808f] bg-white px-[9px] py-0 font-text text-[16px] text-[#050515] shadow-none focus-visible:ring-2 focus-visible:ring-[#232c44] sm:text-[14px]"
            />
          </label>
          <div>
            <p className="text-[12px] font-semibold text-[#59626e]">Analyses sélectionnées ({picked.length})</p>
            <ul aria-label="Analyses du modèle de bilan" className="mt-2 flex flex-wrap gap-1.5">
              {picked.map((name) => <li key={name} className="rounded-full bg-[#f1f4f8] px-2.5 py-1 text-[12px] text-[#344054]">{name}</li>)}
            </ul>
          </div>
          {unavailablePicked.length > 0 && <p role="alert" className="text-[12px] text-[#805827]">Retirez les analyses absentes du catalogue avant d’enregistrer ce modèle.</p>}
        </div>
      </Modal>
      <PreviousLabHistory current={consult} onRenew={applyBundle} />
    </div>
  );
}
