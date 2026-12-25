"use client";

import { LazyMotion, domAnimation } from "framer-motion";

/**
 * Les animations ne sont chargées qu’une fois le premier écran rendu : les composants
 * utilisent désormais `m` (composant léger) au lieu de `motion`, ce qui retire la
 * bibliothèque du paquet initial.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <LazyMotion features={domAnimation}>{children}</LazyMotion>;
}
