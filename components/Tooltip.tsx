"use client";

import { cloneElement, isValidElement, useId } from "react";

/** Compatibilité des anciens appels : aucune bulle ni infobulle native, description accessible seulement. */
export function Tooltip({ label, className = "", children }: {
  label?: string;
  side?: "top" | "bottom";
  className?: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const id = useId();
  if (!isValidElement<{ title?: string; "aria-describedby"?: string }>(children)) return <span className={`inline-flex ${className}`}>{children}</span>;
  const description = label ?? children.props.title;
  const child = cloneElement(children, {
    title: undefined,
    ...(description ? { "aria-describedby": [children.props["aria-describedby"], id].filter(Boolean).join(" ") } : {}),
  });
  return <span className={`inline-flex ${className}`}>{child}{description && <span id={id} className="sr-only">{description}</span>}</span>;
}
