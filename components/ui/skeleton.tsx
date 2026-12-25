import * as React from "react";
import { cn } from "@/lib/utils";

/** Primitive de chargement inspirée de shadcn/ui ; le conteneur annonce l’état. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" {...props} aria-hidden="true" className={cn("animate-pulse motion-reduce:animate-none rounded-card bg-[#e9edf3]", className)} />;
}

export { Skeleton };
