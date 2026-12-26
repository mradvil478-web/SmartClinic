"use client";

import { useEffect, useRef, useState } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { PILL_DANGER, PILL_SECONDARY } from "@/components/ui/pill";

/** Protège un brouillon local sans détourner les confirmations natives de rechargement. */
export function useDiscardChanges(dirty: boolean, onDiscard: () => void) {
  const [open, setOpen] = useState(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const requestClose = () => {
    if (!dirty) { onDiscard(); return; }
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(true);
  };
  const dialog = <AlertDialog open={open} onOpenChange={setOpen}>
    <AlertDialogContent onEscapeKeyDown={(event) => event.stopPropagation()} onCloseAutoFocus={(event) => { event.preventDefault(); if (previousFocus.current?.isConnected) previousFocus.current.focus(); }}>
      <div className="shrink-0 border-b border-[#eef1f5] px-5 pb-[13px] pt-4"><AlertDialogTitle>Abandonner les modifications ?</AlertDialogTitle></div>
      <div className="min-h-0 overflow-y-auto px-5 py-4"><AlertDialogDescription>Les modifications non enregistrées seront perdues. Les informations déjà enregistrées restent inchangées.</AlertDialogDescription></div>
      <div className="flex shrink-0 flex-col items-end gap-2 border-t border-[#eef1f5] px-5 py-[13px] sm:flex-row sm:justify-end">
        <AlertDialogCancel className={PILL_SECONDARY}>Continuer la saisie</AlertDialogCancel>
        <AlertDialogAction onClick={onDiscard} className={PILL_DANGER}>Abandonner les modifications</AlertDialogAction>
      </div>
    </AlertDialogContent>
  </AlertDialog>;
  return { requestClose, dialog };
}
