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
  "clinical-touch inline-flex shrink-0 cursor-pointer items-center justify-center gap-[6px] rounded-full font-text font-semibold leading-none transition-[filter,background-color,color] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40",
  {
    variants: {
      variant: {
        primary: "bg-navy text-white hover:brightness-125 focus-visible:outline-navy",
        secondary:
          "bg-secondary text-navy hover:bg-secondary-hover focus-visible:outline-navy",
        ghost:
          "text-[#5c626b] hover:bg-secondary hover:text-navy focus-visible:outline-navy",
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

/** Action principale : marine, encre blanche (reprend le style exact des pieds de fenêtre). */
export const PILL_PRIMARY =
  "clinical-touch min-h-[40px] rounded-full bg-navy px-[14px] py-[8px] font-text text-label font-semibold text-white hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

/** Action secondaire : gris doux, encre marine (« Annuler », « Fermer »). */
export const PILL_SECONDARY =
  "clinical-touch min-h-[40px] rounded-full bg-secondary px-4 text-label font-semibold text-navy hover:bg-secondary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

/** Action destructive nommée (« Abandonner », « Supprimer »). */
export const PILL_DANGER =
  "clinical-touch min-h-[40px] rounded-full bg-destructive px-4 text-label font-semibold text-white hover:bg-destructive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destructive";

/** Action tertiaire sans fond, encre douce. */
export const PILL_GHOST =
  "clinical-touch min-h-[40px] rounded-full px-[14px] text-label font-semibold leading-none text-[#5c626b] hover:bg-secondary hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

export { Pill, pillVariants };
