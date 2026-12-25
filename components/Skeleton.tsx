import type { ComponentProps } from "react";
import { Skeleton as ShadcnSkeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Compatibilité des formes du système de design avec la primitive shadcn/ui. */
export function Skeleton({ variant = "line", className, ...props }: ComponentProps<typeof ShadcnSkeleton> & { variant?: "line" | "circle" | "panel" }) {
  return <ShadcnSkeleton {...props} className={cn(variant === "circle" || variant === "line" ? "rounded-full" : "rounded-[10px]", className)} />;
}
