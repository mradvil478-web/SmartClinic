"use client";
import { useMemo, useState } from "react";
import { LAB_CATALOGUE, LAB_CATEGORIES, matchesLabSearch, type LabCategory } from "@/lib/lab-catalog";
import { SearchSelect } from "./SearchSelect";
import { SearchField } from "./SearchField";
import { EmptyState } from "./EmptyState";
import { Pagination } from "./Pagination";
import { useDashboard } from "@/lib/dashboard-context";

/** Consultation et Référentiels partagent strictement le fichier importé. */
export function LabCatalog() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<LabCategory>("Tous");
  const [page, setPage] = useState(1);
  const { state: { pageSize } } = useDashboard();
  const results = useMemo(() => LAB_CATALOGUE.filter(item =>
    (category === "Tous" || item.category === category) && matchesLabSearch(item, query),
  ).sort((a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" })), [query, category]);
  const pages = Math.max(1, Math.ceil(results.length / pageSize));
  const currentPage = Math.min(page, pages);
  const start = (currentPage - 1) * pageSize;
  const reset = () => { setQuery(""); setCategory("Tous"); setPage(1); };
  return <section aria-label="Catalogue des analyses biologiques" className="rounded-[10px] bg-[#f7f9fb] p-3 sm:p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-[15px] font-semibold text-[#0b1020]">Catalogue des analyses</h3>
      <a href="/api/catalogue-analyses" download="catalogue-analyses.csv" className="clinical-touch inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#232c44] px-4 text-center text-[13px] font-semibold text-white hover:bg-[#39445f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Télécharger le catalogue complet (CSV)</a>
    </div>
    <p className="mt-1 text-[12px] text-[#59626e]">Catalogue importé · {LAB_CATALOGUE.length} analyses · téléchargement complet, sans données de patients ni modèles personnels.</p>
    <p className="mt-2 rounded-lg border border-[#d6c59f] bg-[#fff9ea] p-3 text-[13px] leading-[1.5] text-[#463514]">Catalogue importé non validé cliniquement. Les identifiants et abréviations ne sont pas des codes médicaux officiels. Confirmez les analyses, la disponibilité et les conditions de prélèvement auprès du laboratoire.</p>
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="min-w-0"><span className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Recherche</span><SearchField value={query} onChange={value => { setQuery(value); setPage(1); }} label="Rechercher dans le catalogue des analyses" placeholder="Analyse, identifiant ou synonyme…" width="w-full" touchFriendly stopEscapePropagation /></div>
      <label className="min-w-0 text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Catégorie<SearchSelect aria-label="Catégorie des analyses" value={category} onChange={e => { setCategory(e.target.value); setPage(1); }} className="clinical-touch mt-1 min-h-[40px] w-full rounded-lg border border-[#75808f] bg-white px-3 py-2 text-[16px] font-normal normal-case tracking-normal text-[#0b1020] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] sm:text-[14px]">{LAB_CATEGORIES.map(item => <option key={item} value={item}>{item === "Tous" ? "Toutes les catégories" : item}</option>)}</SearchSelect></label>
    </div>
    <div className="mt-4 flex flex-wrap items-center gap-2"><p aria-live="polite" className="text-[13px] font-semibold text-[#3f4652]">{results.length} {results.length === 1 ? "résultat" : "résultats"}</p>{(query || category !== "Tous") && <button type="button" onClick={reset} className="clinical-touch min-h-[40px] rounded-full bg-white px-3 text-[13px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#d5dde7] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Réinitialiser les filtres</button>}</div>
    {results.length ? <><ul aria-label="Résultats des analyses" className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-2">{results.slice(start, start + pageSize).map(item => <li key={item.id} className="min-w-0 rounded-lg bg-white p-3 ring-1 ring-inset ring-[#e4e9f0]">
      <p className="break-words text-[13px] font-semibold leading-[1.4] text-[#0b1020]">{item.name}</p>
      <p className="mt-1 break-words text-[12px] leading-[1.5] text-[#59626e]">{item.category} · Identifiant du fichier : {item.id}{item.abbreviation ? ` · Abréviation non officielle : ${item.abbreviation}` : ""}</p>
      <p className="mt-1 break-words text-[12px] text-[#59626e]">Type de résultat indiqué : {item.resultType || "non renseigné"} · Unité indiquée : {item.unit || "non renseignée"}</p>
      {item.sourceLabel && <p className="mt-1 break-words text-[12px] text-[#59626e]">Libellé du fichier : {item.sourceLabel}</p>}
      {item.synonyms.length > 0 && <p className="mt-1 break-words text-[12px] text-[#59626e]">Synonymes : {item.synonyms.join(" · ")}</p>}
      <p className="mt-1 text-[12px] text-[#59626e]">Jeûne indiqué dans le catalogue : {item.fastingLabel} · à vérifier avec le laboratoire</p>
      {item.note && item.id !== "AN0215" && <p className="mt-1 break-words text-[12px] leading-[1.5] text-[#59626e]">Note du fichier : {item.note}</p>}
    </li>)}</ul><div className="mt-3"><Pagination showTooltips={false} page={currentPage} pages={pages} onChange={setPage} label="Pagination du catalogue des analyses" touchFriendly summary={<span aria-live="polite">{`Affichage de ${start + 1} à ${Math.min(start + pageSize, results.length)} sur ${results.length}`}</span>} /></div></> : <EmptyState compact className="mt-2" kind="search" title="Aucun résultat" description="Modifiez la recherche ou la catégorie." action={{ label: "Réinitialiser les filtres", onClick: reset }} />}
  </section>;
}
