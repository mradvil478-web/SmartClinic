"use client";

/**
 * Onglets « dossier » de la référence (`doctor/src/index.css`, `.tab-bar--folder`) : coins hauts
 * arrondis à 12 px, filet `--color-border` sur l’onglet actif, fond blanc et poids 700 pour
 * l’actif, badge de compte de 16 px qui passe en teal plein quand l’onglet est actif.
 *
 * Écart assumé : la source mesure 34 px de haut ; ici chaque onglet garde 40 px de cible tactile
 * (`DESIGN.md`), la géométrie visible — rayon, filet, badge — est celle de la référence.
 */
export type FolderTab = {
  id: string;
  label: string;
  count: number;
  active: boolean;
  onSelect: () => void;
};

export function FolderTabs({ label, items }: { label: string; items: FolderTab[] }) {
  return (
    <div className="flex shrink-0 border-b border-line bg-white pt-[12px]">
      <div className="-mb-px flex items-end gap-[4px]" role="group" aria-label={label}>
        {items.map(item => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.active}
            onClick={item.onSelect}
            className={`clinical-touch relative flex min-h-[40px] items-center gap-[4px] rounded-t-card border border-b-0 px-[16px] pb-[10px] pt-[9px] font-text text-meta leading-normal transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              item.active
                ? "z-[1] border-line bg-white font-bold text-ink-strong shadow-[0_1px_0_0_#ffffff]"
                : "border-transparent font-medium text-ink-muted hover:bg-surface-hover hover:text-text-secondary"
            }`}
          >
            {item.label}
            <span
              className={`ml-[2px] inline-flex h-[16px] min-w-[16px] items-center justify-center rounded-full border px-[4px] text-[9px] font-extrabold leading-none tabular-nums ${
                item.active ? "border-primary bg-primary text-white" : "border-line bg-surface-hover text-ink-muted"
              }`}
            >
              {item.count}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
