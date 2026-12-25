import type { ReactNode } from "react";

/** Même présentation orange pour les pathologies dans le dossier et la consultation. */
export function PathologyChip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <li className={`max-w-full break-words rounded-full bg-[#ffe3b0] px-[8px] py-[4px] font-text text-[12px] font-medium leading-[1.35] text-[#77480a] ${className}`}>{children}</li>;
}
