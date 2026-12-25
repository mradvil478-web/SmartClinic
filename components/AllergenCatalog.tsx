"use client";

import { useMemo, useState } from "react";
import { Apple, Bug, Download, FlaskConical, Info, Leaf, Pill, RotateCcw, SearchX, ShieldCheck, Syringe } from "lucide-react";
import { ALLERGEN_CATALOG, ALLERGEN_CATEGORIES, allergenCatalogCsv, allergenGroups, filterAllergens, type AllergenCategory } from "@/lib/allergen-catalog";
import { useDashboard } from "@/lib/dashboard-context";
import { SearchField } from "./SearchField";
import { SearchSelect } from "./SearchSelect";
import { Pagination } from "./Pagination";
import { EmptyState } from "./EmptyState";
import { Button } from "@/components/ui/button";

const categoryStyle: Record<AllergenCategory, { icon: typeof Pill; color: string }> = {
  "Médicaments": { icon: Pill, color: "bg-[#e8eefb] text-[#294878]" },
  "Aliments": { icon: Apple, color: "bg-[#e8f3e8] text-[#315610]" },
  "Environnement et matériaux": { icon: Leaf, color: "bg-[#e5f2f1] text-[#225b59]" },
  "Venins et piqûres": { icon: Bug, color: "bg-[#fff0d8] text-[#77480a]" },
  "Vaccins et produits biologiques": { icon: Syringe, color: "bg-[#eee8fa] text-[#543782]" },
};
const countOf = (category: AllergenCategory) => ALLERGEN_CATALOG.filter(item => item.category === category).length;
const buttonStyle = "clinical-touch min-h-[42px] rounded-full px-3 text-[13px] font-semibold";

export function AllergenCatalog() {
  const { state: { pageSize } } = useDashboard();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<AllergenCategory | "all">("all");
  const [group, setGroup] = useState("all");
  const [page, setPage] = useState(1);
  const results = useMemo(() => filterAllergens(query, category, group), [query, category, group]);
  const groups = allergenGroups(category);
  const pages = Math.max(1, Math.ceil(results.length / pageSize));
  const currentPage = Math.min(page, pages);
  const start = (currentPage - 1) * pageSize;
  const shown = results.slice(start, start + pageSize);
  const filtered = !!query.trim() || category !== "all" || group !== "all";
  const exportUrl = useMemo(() => results.length ? `data:text/csv;charset=utf-8,${encodeURIComponent(allergenCatalogCsv(results))}` : "", [results]);
  const reset = () => { setQuery(""); setCategory("all"); setGroup("all"); setPage(1); };

  return <section aria-label="Catalogue des allergènes" className="min-w-0 rounded-[12px] border border-[#e2e8f0] bg-[#f7f9fb] p-3 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 flex-1 basis-[230px] items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#e8eef8] text-[#29435f]"><FlaskConical aria-hidden="true" className="size-5" strokeWidth={1.8} /></span><div className="min-w-0"><h3 className="text-[16px] font-semibold leading-tight text-[#152238]">Catalogue des allergènes et substances</h3><p className="mt-1 text-[13px] leading-[1.45] text-[#59626e]">{ALLERGEN_CATALOG.length} entrées · {ALLERGEN_CATEGORIES.length} catégories · catalogue commun en lecture seule.</p></div></div>
      <div className="flex flex-wrap items-center gap-2"><span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-semibold text-[#34415a] ring-1 ring-inset ring-[#dce4ef]"><ShieldCheck aria-hidden="true" className="size-4" />Référentiel de saisie</span>{exportUrl ? <a href={exportUrl} download="catalogue-allergenes.csv" className={`${buttonStyle} inline-flex items-center justify-center gap-2 border border-[#d6dfeb] bg-white text-[#29435f] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]`}><Download aria-hidden="true" className="size-4" />Exporter les résultats (CSV)</a> : <Button type="button" variant={null} size={null} disabled className={`${buttonStyle} border border-[#d6dfeb] bg-white text-[#59626e]`}><Download aria-hidden="true" className="size-4" />Exporter les résultats (CSV)</Button>}</div>
    </div>
    <div className="mt-4 flex items-start gap-2 rounded-[10px] border border-[#e8d3a8] bg-[#fff8e9] px-3 py-3 text-[13px] leading-[1.5] text-[#60420e]"><Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" /><p><strong>Usage clinique :</strong> liste de démonstration non exhaustive et non validée cliniquement. Les identifiants sont internes. Les familles et les synonymes facilitent la recherche ; ils ne vérifient ni les allergies médicamenteuses ni les réactions croisées. Une substance absente peut être saisie dans le dossier après vérification.</p></div>

    <div className="mt-4 grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0"><label htmlFor="allergen-catalog-search" className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Recherche</label><SearchField id="allergen-catalog-search" label="Rechercher dans le catalogue des allergènes" value={query} onChange={value => { setQuery(value); setPage(1); }} placeholder="Substance, synonyme ou identifiant…" width="w-full" touchFriendly stopEscapePropagation /></div>
      <div className="min-w-0"><label htmlFor="allergen-catalog-category" className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Catégorie</label><SearchSelect id="allergen-catalog-category" aria-label="Catégorie des allergènes" searchable={false} value={category} onChange={event => { setCategory(event.target.value as typeof category); setGroup("all"); setPage(1); }}><option value="all">Toutes les catégories ({ALLERGEN_CATALOG.length})</option>{ALLERGEN_CATEGORIES.map(item => <option key={item} value={item}>{item} ({countOf(item)})</option>)}</SearchSelect></div>
      <div className="min-w-0"><label htmlFor="allergen-catalog-group" className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5c6571]">Famille</label><SearchSelect id="allergen-catalog-group" aria-label="Famille des allergènes" value={group} onChange={event => { setGroup(event.target.value); setPage(1); }}><option value="all">Toutes les familles</option>{groups.map(item => <option key={item} value={item}>{item}</option>)}</SearchSelect></div>
    </div>

    <div className="mt-4 flex flex-wrap items-center gap-2"><p aria-live="polite" className="text-[13px] font-semibold text-[#344054]">{results.length} {results.length === 1 ? "résultat" : "résultats"}{filtered ? ` sur ${ALLERGEN_CATALOG.length} entrées` : ""}</p>{filtered && <Button type="button" variant={null} size={null} onClick={reset} className={`${buttonStyle} bg-white text-[#34415a] ring-1 ring-inset ring-[#dce4ef] hover:bg-[#eef2f7]`}><RotateCcw aria-hidden="true" className="size-4" />Réinitialiser les filtres</Button>}<span className="text-[12px] text-[#59626e] md:ml-auto">Tri alphabétique · libellé français</span></div>

    {shown.length ? <ul aria-label="Résultats des allergènes" className="mt-3 grid min-w-0 grid-cols-1 gap-2 xl:grid-cols-2">{shown.map(item => { const style = categoryStyle[item.category]; const Icon = style.icon; return <li key={item.id} className="flex min-w-0 items-start gap-3 rounded-[10px] border border-[#e0e6ef] bg-white p-3"><span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${style.color}`}><Icon aria-hidden="true" className="size-4" strokeWidth={1.8} /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><h4 className="min-w-0 break-words text-[14px] font-semibold text-[#152238]">{item.label}</h4><span className="text-[12px] text-[#59626e]">ID interne : {item.id}</span></div><p className="mt-1 break-words text-[12px] leading-[1.4] text-[#34415a]"><span className="font-semibold">{item.category}</span> · {item.group}</p>{item.synonyms.length > 0 && <p className="mt-1 break-words text-[12px] leading-[1.4] text-[#59626e]"><span className="font-semibold">Autres libellés :</span> {item.synonyms.join(" · ")}</p>}</div></li>; })}</ul> : <EmptyState compact kind="search" className="mt-3" title="Aucun allergène ou substance trouvé" description="Essayez un autre libellé, une famille ou un identifiant. L’absence d’un résultat ne signifie pas que la substance est sans risque." action={{ label: "Réinitialiser les filtres", onClick: reset }} />}
    {results.length > 0 && <div className="mt-3"><Pagination page={currentPage} pages={pages} onChange={setPage} label="Pagination des allergènes" summary={`${start + 1}–${Math.min(start + pageSize, results.length)} sur ${results.length}`} touchFriendly /></div>}
    <p className="mt-4 flex items-start gap-2 text-[12px] leading-[1.45] text-[#59626e]"><SearchX aria-hidden="true" className="mt-0.5 size-4 shrink-0" />Vous pouvez rechercher sans accents, par synonyme ou par identifiant interne. L’export contient uniquement les résultats filtrés, sans données patient.</p>
  </section>;
}
