import type { ReactNode } from "react";

/**
 * Carte de chiffre de la référence (`doctor/src/components/ui/StatCard.jsx`) : rayon 12 px,
 * filet `--color-border`, libellé en capitales 10,5 px / 700 avec une chasse de 0,06 em, valeur
 * 24 px / 800 en Manrope et chiffres tabulaires, sous-titre 10,5 px.
 *
 * Deux corrections assumées : la source écrit le sous-titre en `text-faint` `#8ca3ae` (2,24 sur
 * blanc, sous AA) — ici il prend l’encre atténuée `#5c6874` (5,70) ; et la carte d’alerte garde
 * sa bordure `warning-line` avec un texte qui reste lisible sur `warning-soft`.
 */
export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "text-ink-strong",
  warning = false,
  muted = false,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  icon: ReactNode;
  tone?: string;
  warning?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col gap-[3px] rounded-card border px-[14px] py-[12px] ${
        warning ? "border-warning-line bg-warning-soft" : "border-line bg-white"
      }${muted ? " opacity-75" : ""}`}
    >
      <div className="flex items-center gap-[6px]">
        <span aria-hidden="true" className={`shrink-0 opacity-70 ${tone}`}>
          {icon}
        </span>
        <span className="min-w-0 truncate font-text text-[10.5px] font-bold uppercase tracking-[0.06em] text-ink-muted">{label}</span>
      </div>
      <div className="min-w-0">
        <div className={`font-display text-[24px] font-extrabold leading-none tracking-[-0.02em] tabular-nums ${tone}`}>{value}</div>
        {sub && <div className="mt-[2px] truncate font-text text-[10.5px] text-ink-muted">{sub}</div>}
      </div>
    </div>
  );
}
