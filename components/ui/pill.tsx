import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

/**
 * La pastille clinique : l'action de référence de SmartClinic.
 *
 * Avant ce module, la même pastille marine était recopiée dans 38 fichiers, en cinq
 * variantes (padding 7 ou 8 px, encre `white` ou `#f5fdff`, arrondi plein ou 10 px).
 * `Button` (shadcn) reste la primitive des surfaces `ui/*` ; `Pill` est celle des
 * écrans cliniques : arrondi plein, cible tactile `clinical-touch` (44 px au pointeur
 * grossier), corps `text-label`, hauteur 36/40/48.
 *
 * Deux façons de l'employer :
 *  1. `<Pill variant="primary" size="md">Enregistrer</Pill>` — nouveau code ;
 *  2. `className={PILL_PRIMARY}` — migration progressive d'un `<button>` existant,
 *     sans changer sa structure (aucune régression de focus, d'`onClick` ni d'`aria-*`).
 */

const pillVariants = cva(
  "clinical-touch inline-flex shrink-0 cursor-pointer items-center justify-center gap-[6px] rounded-field font-text font-semibold leading-none tracking-[0.005em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-40",
  {
    variants: {
      variant: {
        primary: "bg-primary text-white shadow-[0_1px_2px_#055a6433] hover:bg-primary-hover hover:shadow-[0_2px_8px_#055a6442] focus-visible:outline-primary",
        secondary:
          "border border-line bg-white text-text-secondary hover:border-border-strong hover:bg-surface hover:text-ink-strong focus-visible:outline-primary",
        ghost:
          "text-text-secondary hover:bg-surface-hover hover:text-ink-strong focus-visible:outline-primary",
        danger:
          "bg-destructive text-white hover:bg-destructive-hover focus-visible:outline-destructive",
      },
      size: {
        /** puces de densité, à réserver aux listes cliniques (`compact-touch`) */
        sm: "min-h-[36px] compact-touch px-[10px] text-meta",
        /** défaut : hauteur des formulaires et des pieds de fenêtre */
        md: "min-h-[40px] px-4 text-label",
        /** action principale d'un écran */
        lg: "min-h-[48px] px-5 text-label",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

function Pill({
  className,
  variant = "primary",
  size = "md",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof pillVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="pill"
      data-variant={variant}
      data-size={size}
      className={cn(pillVariants({ variant, size, className }))}
      {...props}
    />
  );
}

/* --- Constantes de migration -------------------------------------------------
   Elles reproduisent à l'identique les classes déjà rendues par les écrans : les
   remplacer ne change donc pas un pixel. Les alias de jeton ne changent rien non
   plus : `bg-secondary` = `bg-secondary`, `bg-destructive` = `bg-destructive`. */

/* --- Composition : base + tonalité -------------------------------------------
   Les écrans de densité variable (tabulateurs, puces de liste, filtres) gardent leur
   géométrie — `px-[9px]`, `py-[5px]`, `w-full`, `gap-[5px]` — mais partagent tout ce
   qui doit rester identique : arrondi, graisse, anneau de focus, survol, désactivation.
   Aucun de ces remplacements ne déplace un pixel de mise en page. */

/** Invariants de toute pastille, quelle que soit sa densité. */
export const PILL_BASE =
  "clinical-touch cursor-pointer rounded-field font-semibold leading-none tracking-[0.005em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-px disabled:cursor-not-allowed";

/** Couleurs par rôle : à combiner avec `PILL_BASE`, puis avec la géométrie du site. */
export const PILL_TONE = {
  primary: "bg-primary text-white shadow-[0_1px_2px_#055a6433] hover:bg-primary-hover hover:shadow-[0_2px_8px_#055a6442] focus-visible:outline-primary",
  secondary:
    "border border-line bg-white text-text-secondary hover:border-border-strong hover:bg-surface hover:text-ink-strong focus-visible:outline-primary",
  ghost:
    "text-text-secondary hover:bg-surface-hover hover:text-ink-strong focus-visible:outline-primary",
  /** Action tertiaire posée sur une surface déjà teintée : pas de fond, encre douce. */
  soft:
    "text-ink-muted hover:bg-white hover:text-ink-strong focus-visible:outline-primary",
  /** Action bordée sur surface blanche : le contour porte la forme, pas le fond. */
  outline:
    "bg-white text-navy ring-1 ring-inset ring-[#dbe2ec] hover:bg-secondary focus-visible:outline-primary",
  danger:
    "bg-destructive text-white hover:bg-destructive-hover focus-visible:outline-destructive",
} as const;

/** Action principale d'un écran, **disponible** : teal, encre blanche, enfoncement à l'appui.
    Sept boutons la recopiaient à la main (`bg-primary text-[#f5fdff] … active:scale-[0.99]`), avec
    deux encres de focus différentes ; ils n'en portent plus qu'une. */
export const PILL_PRIMARY_ON =
  "cursor-pointer bg-primary text-white shadow-[0_1px_2px_#055a6433] hover:bg-primary-hover hover:shadow-[0_2px_8px_#055a6442] active:translate-y-px focus-visible:outline-primary";
/** La même action, **indisponible** : gris neutre, jamais un gris qui a l'air cliquable. */
export const PILL_PRIMARY_OFF =
  "cursor-default bg-[#eef1f5] text-muted-foreground focus-visible:outline-primary";

/** Bascule d'état (filtres de barre d'outils, préférences) : une seule variante de
    forme, deux tonalités — la couleur ne porte jamais seule l'état, l'`aria-pressed`
    ou le libellé doivent l'accompagner. */
export const PILL_TOGGLE =
  "clinical-touch cursor-pointer rounded-full font-semibold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
export const PILL_TOGGLE_ON = "bg-primary text-white ring-primary";
export const PILL_TOGGLE_OFF =
  "bg-white text-[#5c626b] ring-1 ring-inset ring-[#e4e9f0] hover:bg-accent";

/** Tabulateur segmenté (Mon profil, Paramètres, Dossiers, Finances) : l'état actif est
    une bascule de tonalité, la géométrie reste au site. */
export const PILL_SEGMENT =
  "clinical-touch cursor-pointer rounded-full font-semibold leading-none tracking-[-0.02em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
export const PILL_SEGMENT_ON = "bg-primary text-white";
export const PILL_SEGMENT_OFF = "text-ink-soft hover:bg-white/70 hover:text-[#2c3037]";

/** Action principale : teal, encre blanche (reprend le style exact des pieds de fenêtre). */
export const PILL_PRIMARY =
  "clinical-touch min-h-[40px] rounded-field bg-primary px-[14px] py-[8px] font-text text-label font-semibold text-white shadow-[0_1px_2px_#055a6433] hover:bg-primary-hover hover:shadow-[0_2px_8px_#055a6442] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-y-px";

/** Action secondaire : gris doux, encre forte (« Annuler », « Fermer »). */
export const PILL_SECONDARY =
  "clinical-touch min-h-[40px] rounded-field border border-line bg-white px-4 text-label font-semibold text-text-secondary hover:border-border-strong hover:bg-surface hover:text-ink-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** Action destructive nommée (« Abandonner », « Supprimer »). */
export const PILL_DANGER =
  "clinical-touch min-h-[40px] rounded-field bg-destructive px-4 text-label font-semibold text-white hover:bg-destructive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destructive";

/** Action tertiaire sans fond, encre douce. */
export const PILL_GHOST =
  "clinical-touch min-h-[40px] rounded-field px-[14px] text-label font-semibold leading-none text-text-secondary hover:bg-surface-hover hover:text-ink-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export { Pill, pillVariants };
