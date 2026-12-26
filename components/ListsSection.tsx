"use client";

import { useMemo, useState } from "react";
import { ListFilter, Stethoscope } from "lucide-react";

import { DIAGNOSIS_CATALOG, REASON_CATALOG } from "@/lib/clinical-catalog";
import { FolderTabs } from "./ui/folder-tabs";
import { PageHeader } from "./ui/page-header";
import { StatCard } from "./ui/stat-card";
import { SearchField } from "./SearchField";

const PAGE = 25;

/** Recherche insensible aux accents et à la casse, sur le libellé, les synonymes et le code. */
const norm = (text: string) => text.toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/**
 * « Mes listes de consultation » — la page que la référence ouvre sous ce nom
 * (`doctor/src/features/listes-consultation/ListesConsultationPage.jsx`). Elle présente les deux
 * listes qui alimentent l’onglet Consultation : les motifs et les diagnostics du catalogue
 * clinique importé, avec recherche, filtre par groupe et comptage.
 *
 * Écart assumé : la source laisse cocher les entrées pour bâtir sa propre liste et l’enregistre
 * par API ; le dépôt n’a pas d’action de réglage pour ce catalogue. La page reste donc un
 * explorateur en lecture — aucune case à cocher qui ne mènerait nulle part.
 */
export function ListsSection() {
  const [tab, setTab] = useState<"motifs" | "diagnostics">("motifs");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);

  const source = tab === "motifs" ? REASON_CATALOG : DIAGNOSIS_CATALOG;
  const groups = useMemo(() => {
    const tally = new Map<string, number>();
    for (const item of source) tally.set(item.group, (tally.get(item.group) ?? 0) + 1);
    return [...tally.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"));
  }, [source]);

  const filtered = useMemo(() => {
    const needle = norm(query.trim());
    return source.filter(item => {
      if (group && item.group !== group) return false;
      if (!needle) return true;
      return norm(item.label).includes(needle) || norm(item.id).includes(needle) || item.synonyms.some(synonym => norm(synonym).includes(needle));
    });
  }, [source, group, query]);

  const shown = filtered.slice(0, limit);
  const reset = () => setLimit(PAGE);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section
        role="region"
        aria-label="Listes de consultation"
        tabIndex={0}
        className="scroll-thin flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto rounded-surface border border-line-soft bg-white px-[16px] py-[12px] shadow-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
      >
        <PageHeader
          icon={<ListFilter className="size-[18px]" strokeWidth={1.75} />}
          title="Mes listes de consultation"
          subtitle="Motifs et diagnostics proposés dans l’onglet Consultation"
        />

        <div className="mt-[12px] grid shrink-0 grid-cols-2 gap-[12px] lg:grid-cols-4">
          <StatCard label="Motifs" value={REASON_CATALOG.length} sub="catalogue clinique" tone="text-primary" icon={<Stethoscope className="size-[15px]" strokeWidth={1.75} />} />
          <StatCard label="Diagnostics" value={DIAGNOSIS_CATALOG.length} sub="avec code" tone="text-success-ink" icon={<ListFilter className="size-[15px]" strokeWidth={1.75} />} />
          <StatCard label="Groupes de motifs" value={new Set(REASON_CATALOG.map(item => item.group)).size} sub="classement du catalogue" tone="text-ink-muted" icon={<Stethoscope className="size-[15px]" strokeWidth={1.75} />} />
          <StatCard label="Groupes de diagnostics" value={new Set(DIAGNOSIS_CATALOG.map(item => item.group)).size} sub="classement du catalogue" tone="text-ink-muted" muted icon={<ListFilter className="size-[15px]" strokeWidth={1.75} />} />
        </div>

        <div className="mt-[12px] min-w-0">
          <FolderTabs
            label="Liste affichée"
            items={[
              { id: "motifs", label: "Motifs", count: REASON_CATALOG.length, active: tab === "motifs", onSelect: () => { setTab("motifs"); setGroup(null); setQuery(""); reset(); } },
              { id: "diagnostics", label: "Diagnostics", count: DIAGNOSIS_CATALOG.length, active: tab === "diagnostics", onSelect: () => { setTab("diagnostics"); setGroup(null); setQuery(""); reset(); } },
            ]}
          />
        </div>

        <div className="mt-[12px] flex min-w-0 flex-col gap-[10px]">
          <div className="min-w-0 sm:max-w-[360px]">
            <SearchField
              value={query}
              onChange={value => { setQuery(value); reset(); }}
              label={tab === "motifs" ? "Rechercher un motif" : "Rechercher un diagnostic"}
              placeholder="Libellé, synonyme ou code"
              clearLabel="Effacer la recherche"
              touchFriendly
              width="w-full"
              summary={`${filtered.length} ${tab === "motifs" ? "motif" : "diagnostic"}${filtered.length === 1 ? "" : "s"} sur ${source.length}${group ? ` · groupe ${group}` : ""}`}
            />
          </div>
          <div className="flex min-w-0 flex-wrap gap-[6px]" role="group" aria-label="Filtrer par groupe">
            <button
              type="button"
              aria-pressed={group === null}
              onClick={() => { setGroup(null); reset(); }}
              className={`clinical-touch min-h-[40px] rounded-field border px-[10px] font-text text-meta font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                group === null ? "border-primary bg-primary-soft text-primary" : "border-line bg-white text-ink-muted hover:bg-surface-hover"
              }`}
            >
              Tous
            </button>
            {groups.slice(0, 8).map(([name, count]) => (
              <button
                key={name}
                type="button"
                aria-pressed={group === name}
                onClick={() => { setGroup(name); reset(); }}
                className={`clinical-touch min-h-[40px] max-w-[240px] truncate rounded-field border px-[10px] font-text text-meta font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  group === name ? "border-primary bg-primary-soft text-primary" : "border-line bg-white text-ink-muted hover:bg-surface-hover"
                }`}
              >
                {name} <span className="ml-[4px] tabular-nums opacity-70">{count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-[12px] min-w-0 flex-1">
          {shown.length === 0 ? (
            <p className="rounded-card border border-line-soft bg-surface-raised px-[14px] py-[16px] text-center font-text text-meta text-ink-muted">Aucune entrée ne correspond à cette recherche.</p>
          ) : (
            <ul className="min-w-0 overflow-hidden rounded-card border border-line-soft">
              {shown.map(item => (
                <li key={item.id} className="flex min-w-0 items-center gap-[12px] border-b border-line-soft px-[14px] py-[11px] last:border-b-0">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-text text-label font-semibold leading-[1.3] text-ink-strong">{item.label}</span>
                    <span className="mt-[2px] block truncate font-mono text-[10.5px] leading-[1.3] text-ink-muted">
                      {item.id}
                      {item.synonyms.length > 0 ? ` · ${item.synonyms.slice(0, 2).join(", ")}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-surface-hover px-[8px] py-[3px] font-text text-[10.5px] font-semibold leading-none text-ink-muted">{item.group}</span>
                </li>
              ))}
            </ul>
          )}
          {filtered.length > limit && (
            <button
              type="button"
              onClick={() => setLimit(current => current + PAGE)}
              className="clinical-touch mt-[10px] flex min-h-[40px] items-center justify-center rounded-field border border-line bg-white px-[14px] font-text text-meta font-semibold text-text-secondary hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Afficher {Math.min(PAGE, filtered.length - limit)} entrées de plus
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
