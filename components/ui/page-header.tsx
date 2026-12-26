import type { ReactNode } from "react";

/**
 * En-tête d’écran de la référence (`doctor/src/index.css`, bloc `.page-header`) : pastille
 * d’icône 36 px en dégradé blanc → `primary-light` cerclée de `primary-xl`, titre Manrope 26 px
 * en 800, sous-titre 12,5 px en encre atténuée. Les actions restent dans la barre d’outils du
 * tableau, comme dans la source ; l’en-tête n’en porte pas.
 */
export function PageHeader({ icon, title, subtitle }: { icon: ReactNode; title: string; subtitle?: string }) {
  return (
    <div className="flex shrink-0 items-center gap-[12px]">
      <span
        aria-hidden="true"
        className="grid size-[36px] shrink-0 place-items-center rounded-card bg-gradient-to-b from-white to-primary-light text-primary shadow-[inset_0_0_0_1px_var(--color-primary-xl)]"
      >
        {icon}
      </span>
      <div className="min-w-0">
        <h1 className="font-display text-[26px] font-extrabold leading-[1.2] tracking-[-0.03em] text-ink-strong">{title}</h1>
        {subtitle && <p className="font-text text-[12.5px] leading-[1.375] text-ink-muted">{subtitle}</p>}
      </div>
    </div>
  );
}
