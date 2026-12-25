"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Info, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/lib/dashboard-context";

/** Une seule notification de session, superposée en bas de la page ou du dialogue actif. */
export function Toasts() {
  const { state, dispatch } = useDashboard();
  const toast = state.toast;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [alertOpen, setAlertOpen] = useState(false);
  const [footerHeight, setFooterHeight] = useState(0);
  const previousFocus = useRef<HTMLElement | null>(null);
  // A routine message belongs to the screen or dialog where it was produced. It must not
  // migrate over a different dialog that happens to open before its timer expires.
  const [origin, setOrigin] = useState<{ id: number; slot: HTMLElement | null } | null>(null);
  useLayoutEffect(() => {
    if (!toast) { setOrigin(null); return; }
    const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]'));
    setOrigin({ id: toast.id, slot: dialogs.at(-1)?.querySelector<HTMLElement>('[data-toast-slot]') ?? null });
  }, [toast?.id]);
  const unrelatedDialog = !!toast && !toast.persistent && !!slot && origin?.id === toast.id && origin.slot !== slot;
  const visibleToast = !!toast && origin?.id === toast.id && !unrelatedDialog;

  useEffect(() => {
    const update = () => {
      const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]'));
      const top = dialogs.at(-1);
      setSlot(top?.querySelector<HTMLElement>('[data-toast-slot]') ?? null);
      setAlertOpen(Boolean(document.querySelector('[role="alertdialog"]')) || Boolean(top && !top.querySelector('[data-toast-slot]')));
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["role", "aria-modal"] });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const footer = slot?.closest('[role="dialog"]')?.querySelector<HTMLElement>("[data-modal-footer]");
    if (!footer) { setFooterHeight(0); return; }
    const update = () => setFooterHeight(footer.offsetHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(footer);
    return () => observer.disconnect();
  }, [slot]);
  useEffect(() => {
    const update = () => setHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  useEffect(() => {
    setHovered(false);
    if (!document.activeElement?.closest(".toast-container")) setFocused(false);
  }, [slot]);
  useEffect(() => {
    if (!toast) { setHovered(false); setFocused(false); }
  }, [toast]);
  useEffect(() => {
    if (!toast || !visibleToast || toast.persistent || hovered || focused || hidden || alertOpen) return;
    const duration = Math.min(15000, Math.max(8000, toast.text.length * 80));
    const timer = window.setTimeout(() => dispatch({ type: "clearToast", id: toast.id }), duration);
    return () => window.clearTimeout(timer);
  }, [toast, visibleToast, hovered, focused, hidden, alertOpen, dispatch]);

  const close = () => {
    if (!toast) return;
    const restore = focused ? previousFocus.current : null;
    dispatch({ type: "clearToast", id: toast.id });
    setFocused(false);
    if (restore?.isConnected) requestAnimationFrame(() => restore.focus({ preventScroll: true }));
  };
  const content = <div className={`toast-container pointer-events-none inset-x-0 bottom-0 z-50 ${slot ? "absolute" : "fixed"}`} data-active={visibleToast} style={slot ? { bottom: footerHeight } : undefined}>
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{visibleToast ? toast?.text ?? "" : ""}</div>
    {toast && visibleToast && <div className={`px-3 pt-2 ${slot ? "pb-2" : "pb-[max(12px,env(safe-area-inset-bottom))]"}`}>
      <div role="region" aria-label="Message de notification" tabIndex={0} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
        onFocus={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) previousFocus.current = event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null; setFocused(true); }}
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
        className="pointer-events-auto mx-auto flex max-h-[min(30dvh,160px)] w-fit max-w-[min(100%,520px)] items-start gap-[10px] overflow-y-auto rounded-[14px] border border-[#dfe6ef] bg-white py-[5px] pl-[12px] pr-[5px] text-[#172b4d] shadow-[0_12px_32px_-12px_rgba(16,35,65,0.30),0_2px_8px_rgba(16,35,65,0.08)] motion-safe:animate-[toast-in_180ms_ease-out] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">
        <span aria-hidden="true" className={`mt-[8px] flex size-7 shrink-0 items-center justify-center rounded-full ${toast.title ? "bg-[#e9f5ee] text-[#24734a]" : "bg-[#eaf1fa] text-[#315477]"}`}>{toast.title ? <CheckCircle2 className="size-[16px]" strokeWidth={1.9} /> : <Info className="size-[16px]" strokeWidth={1.9} />}</span>
        {toast.title ? <div className="min-w-0 flex-1 py-[8px] text-left">
          <p className="break-words font-text text-[13px] font-semibold leading-[1.35] text-[#172b4d]">{toast.title}</p>
          <div className="mt-[3px] space-y-[2px]">{toast.details?.map((detail, index) => <p key={index} className={`break-words font-text leading-[1.35] ${index === 0 ? "text-[12px] font-medium text-[#44546a]" : "text-[11px] text-[#697586]"}`}>{detail}</p>)}</div>
        </div> : <p className="min-w-0 flex-1 break-words py-[11px] text-left font-text text-[13px] font-semibold leading-[1.45]">{toast.text}</p>}
        <Button type="button" variant={null} size={null} aria-label="Fermer le message" onClick={close} className="clinical-touch flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-[#697586] transition-colors hover:bg-[#f1f4f8] hover:text-[#232c44] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#232c44]"><X aria-hidden="true" className="size-4" /></Button>
      </div>
    </div>}
  </div>;
  return slot ? createPortal(content, slot) : content;
}
