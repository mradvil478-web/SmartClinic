"use client";
import { ChevronDown } from "lucide-react";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PrescriptionTemplate } from "@/lib/mock-data";
import { PrescriptionTemplates } from "./PrescriptionTemplates";

type MenuBox = {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  above: boolean;
};

/** Prescription models appear beside the print actions, without clipping inside scroll panels. */
export function PrescriptionModelsMenu({
  doctorId,
  taken,
  onAdd,
  disabled,
}: {
  doctorId: string;
  taken: string[];
  onAdd: (line: PrescriptionTemplate["lines"][number]) => void;
  disabled: boolean;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<MenuBox | null>(null);

  const close = (restoreFocus = false) => {
    setBox(null);
    if (restoreFocus) requestAnimationFrame(() => trigger.current?.focus());
  };
  const toggle = () => {
    if (box) {
      close();
      return;
    }
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(340, window.innerWidth - 16);
    const below = window.innerHeight - rect.bottom - 8;
    const above = rect.top - 8;
    const showAbove = below < 220 && above > below;
    setBox({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
      top: showAbove ? rect.top - 5 : rect.bottom + 5,
      width,
      maxHeight: Math.max(80, Math.min(360, showAbove ? above : below)),
      above: showAbove,
    });
  };

  useEffect(() => {
    if (!box) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close(true);
      }
    };
    const outside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        !panel.current?.contains(target) &&
        !trigger.current?.contains(target)
      )
        close();
    };
    const scroll = (event: Event) => {
      if (event.target instanceof Node && panel.current?.contains(event.target))
        return;
      close();
    };
    const resize = () => close();
    const focusOutside = (event: FocusEvent) => {
      const target = event.target as Node;
      if (
        !panel.current?.contains(target) &&
        !trigger.current?.contains(target)
      )
        close();
    };
    const focusFrame = requestAnimationFrame(() =>
      panel.current
        ?.querySelector<HTMLButtonElement>("button")
        ?.focus({ preventScroll: true }),
    );
    window.addEventListener("keydown", key, true);
    document.addEventListener("mousedown", outside);
    document.addEventListener("focusin", focusOutside);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("keydown", key, true);
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("focusin", focusOutside);
      cancelAnimationFrame(focusFrame);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", resize);
    };
  }, [box]);

  useEffect(() => {
    if (disabled && box) close();
  }, [disabled, box]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-expanded={!!box}
        aria-controls={id}
        onClick={toggle}
        className="flex cursor-pointer items-center gap-[4px] rounded-full bg-white px-[9px] py-[4px] font-text text-[9px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0] hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] disabled:cursor-not-allowed disabled:text-[#c3cad4]"
      >
        Modèles{" "}
        <ChevronDown aria-hidden="true" className="size-[12px] shrink-0" strokeWidth={1.8} />
      </button>
      {box &&
        createPortal(
          <div
            ref={panel}
            id={id}
            role="region"
            aria-label="Modèles d’ordonnances"
            style={{
              position: "fixed",
              left: box.left,
              top: box.top,
              width: box.width,
              maxHeight: box.maxHeight,
              transform: box.above ? "translateY(-100%)" : undefined,
            }}
            className="scroll-thin z-[80] overflow-y-auto rounded-[10px] bg-white p-[4px] shadow-[0_16px_38px_-12px_rgba(11,16,32,0.4)] ring-1 ring-[#e4e9f0]"
          >
            <PrescriptionTemplates
              expanded
              doctorId={doctorId}
              taken={taken}
              onAdd={(line) => {
                onAdd(line);
                close(true);
              }}
            />
          </div>,
          document.body,
        )}
    </>
  );
}
