"use client";
import { SearchSelect } from "./SearchSelect";
import { EmptyState } from "./EmptyState";

import { useMemo, useState } from "react";
import { DIAGNOSIS_CATALOG, REASON_CATALOG } from "@/lib/clinical-catalog";
import { SearchField } from "./SearchField";
import { matchesSearchFields } from "@/lib/search-normalization";
import { Pagination } from "./Pagination";
import { useDashboard } from "@/lib/dashboard-context";

const control = "clinical-touch min-h-[40px] w-full rounded-lg border border-[#75808f] bg-white px-3 py-2 text-[16px] text-[#0b1020] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] sm:text-[14px]";

const allEntries = [...REASON_CATALOG.map(item => ({ ...item, kind: "reason" as const })), ...DIAGNOSIS_CATALOG.map(item => ({ ...item, kind: "diagnosis" as const }))];
const specialties = [...new Set(allEntries.flatMap(item => item.sourceSpecialties.split("|").map(label => label.trim()).filter(Boolean)))].sort((a,b)=>a.localeCompare(b,"fr"));
/** Read-only view of the exact local catalogue used by the consultation selectors. */
export function ClinicalCatalog() {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const { state: { pageSize } } = useDashboard();
  const [kind, setKind] = useState<"all" | "reason" | "diagnosis">("all");
  const [specialty, setSpecialty] = useState<string>("all");
  const results = useMemo(() => {
    return allEntries.filter(item => (kind === "all" || item.kind === kind) && (specialty === "all" || item.sourceSpecialties.split("|").some(s => s.trim() === specialty)) && matchesSearchFields(query, [item.id, item.label, item.group, item.sourceSpecialties, ...item.synonyms]))
      .sort((a,b) => a.label.localeCompare(b.label, "fr", { sensitivity: "base" }) || a.id.localeCompare(b.id));
  }, [query, kind, specialty]);

  const pages = Math.max(1, Math.ceil(results.length / pageSize));
  const currentPage = Math.min(page, pages);
  const start = (currentPage - 1) * pageSize;

  return <section aria-label="Catalogue clinique de démonstration" className="rounded-[10px] bg-[#f7f9fb] p-3 sm:p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-[15px] font-semibold text-[#0b1020]">Catalogue clinique</h3>
      <a href="/api/catalogue-clinique" download="catalogue-clinique-motifs-diagnostics.csv" className="clinical-touch inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#232c44] px-4 text-center text-[13px] font-semibold text-white hover:bg-[#39445f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Télécharger le catalogue complet (CSV)</a>
    </div>
    <p className="mt-1 text-[12px] text-[#59626e]">Le CSV contient tous les motifs et diagnostics du catalogue commun, sans les données des patients ni les termes personnels. Les filtres ci-dessous ne modifient pas le téléchargement.</p>
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div className="min-w-0 sm:col-span-2 lg:col-span-1">
        <span className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Recherche</span>
        <SearchField value={query} onChange={value => { setQuery(value); setPage(1); }} label="Rechercher dans le catalogue clinique" placeholder="Libellé, synonyme ou identifiant…" width="w-full" touchFriendly stopEscapePropagation />
      </div>
      <label className="min-w-0 text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Type
        <SearchSelect aria-label="Type de catalogue" value={kind} onChange={e => { setKind(e.target.value as typeof kind); setPage(1); }} className={`${control} mt-1 normal-case tracking-normal font-normal`}>
          <option value="all">Motifs et diagnostics</option><option value="reason">Motifs de consultation</option><option value="diagnosis">Diagnostics</option>
        </SearchSelect>
      </label>
      <label className="min-w-0 text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Spécialité
        <SearchSelect aria-label="Spécialité du catalogue" value={specialty} onChange={e => { setSpecialty(e.target.value as typeof specialty); setPage(1); }} className={`${control} mt-1 normal-case tracking-normal font-normal`}>
          <option value="all">Toutes les spécialités</option>{specialties.map(item => <option key={item} value={item}>{item}</option>)}
        </SearchSelect>
      </label>
    </div>
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <p aria-live="polite" className="text-[13px] font-semibold text-[#3f4652]">{results.length} {results.length === 1 ? "résultat" : "résultats"} · {results.filter(item => item.kind === "reason").length} motifs · {results.filter(item => item.kind === "diagnosis").length} diagnostics</p>
      {(query || kind !== "all" || specialty !== "all") && <button type="button" onClick={() => { setQuery(""); setKind("all"); setSpecialty("all"); setPage(1); }} className="clinical-touch min-h-[40px] rounded-full bg-white px-3 text-[13px] font-semibold text-[#232c44] ring-1 ring-inset ring-[#d5dde7] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Réinitialiser les filtres</button>}
    </div>
    {results.length ? <><ul id="clinical-catalog-results" tabIndex={-1} aria-label="Résultats du catalogue" className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-2">{results.slice(start, start + pageSize).map(item => <li key={item.id} className="min-w-0 rounded-lg bg-white p-3 ring-1 ring-inset ring-[#e4e9f0]">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><span className="rounded-full bg-[#e6eff9] px-2 py-1 text-[12px] font-semibold text-[#232c44]">{item.kind === "reason" ? "Motif" : "Diagnostic"}</span><span className="min-w-0 break-words text-[13px] font-semibold leading-[1.4] text-[#0b1020]">{item.label}</span><span className="rounded-full bg-[#f1f4f8] px-2 py-1 text-[12px] font-semibold text-[#3f4652]">Identifiant du fichier : {item.id}</span></div>
      <p className="mt-2 break-words text-[12px] leading-[1.5] text-[#59626e]">Groupe : {item.group} · Spécialités indicatives : {item.sourceSpecialties.split("|").map(x => x.trim()).filter(Boolean).join(", ") || "non renseignées"}</p>
      {item.synonyms.length > 0 && <p className="mt-1 break-words text-[12px] leading-[1.5] text-[#59626e]">Synonymes : {item.synonyms.join(", ")}</p>}
    </li>)}</ul><div className="mt-3"><Pagination showTooltips={false} page={currentPage} pages={pages} onChange={setPage} label="Pagination du catalogue clinique" touchFriendly summary={<span aria-live="polite">{`Affichage de ${start + 1} à ${Math.min(start + pageSize, results.length)} sur ${results.length}`}</span>} /></div></> : <EmptyState compact className="mt-2" kind="search" title="Aucun résultat pour ces filtres" description="Le catalogue étant incomplet, cela ne signifie pas que cette spécialité ne prend pas en charge ces situations. Modifiez la recherche ou les filtres." action={{ label: "Réinitialiser les filtres", onClick: () => { setQuery(""); setKind("all"); setSpecialty("all"); setPage(1); } }} />}
  </section>;
}
