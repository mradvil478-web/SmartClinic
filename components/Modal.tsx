"use client";

/* Shared modal shell: overlay, panel, focus trap, Escape, backdrop and focus restore. */
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { m } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";

import { FIELD, LABEL } from "./form";

/**
 * A centred dialog over a dimmed app. Everything the two forms need lives here so the panel chrome
 * and the keyboard contract stay identical between them.
 */
export function Modal({
  open,
  id,
  onClose,
  labelledBy,
  title,
  subtitle,
  children,
  footer,
  onSubmit,
  wide = false,
  compact = false,
  fullScreenMobile = false,
  containedScroll = true,
  sideDrawer = false,
  allowPopovers = false,
  touchClose = false,
  draft = false,
}: {
  open: boolean;
  id?: string;
  /** a two-column record needs more room than a form */
  wide?: boolean;
  /** A narrower confirmation dialog. */
  compact?: boolean;
  fullScreenMobile?: boolean;
  containedScroll?: boolean;
  sideDrawer?: boolean;
  allowPopovers?: boolean;
  touchClose?: boolean;
  /** Protège une saisie non enregistrée : la fermeture demande confirmation si un champ a changé. */
  draft?: boolean;
  onClose: () => void;
  /** when set, the panel body and footer are wrapped in a form */
  onSubmit?: (event: React.FormEvent) => void;
  /** id of the heading element */
  labelledBy: string;
  title: string;
  subtitle: React.ReactNode;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const reduceMotion = useSafeReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  /** Valeurs des champs au moment de l’ouverture : tout écart demande confirmation. */
  const snapshot = useRef("");
  const returnTo = useRef<HTMLElement | null>(null);
  // kept in a ref so the key listener is registered once per open, not on every render
  const close = useRef(onClose);
  close.current = onClose;

  const fieldsSignature = () => {
    if (!draft || !panel.current) return "";
    return [...panel.current.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea")]
      .map((field) => `${field.tagName}:${field.type}:${field instanceof HTMLInputElement && field.type === "checkbox" ? (field.checked ? "1" : "0") : field.value}`)
      .join("|");
  };
  /** Ferme la fenêtre, ou demande confirmation si une saisie est en cours. */
  const requestClose = () => {
    if (draft && fieldsSignature() !== snapshot.current) {
      setConfirmOpen(true);
      return;
    }
    close.current();
  };
  const discard = () => {
    setConfirmOpen(false);
    close.current();
  };

  useEffect(() => {
    if (!open) return;
    snapshot.current = fieldsSignature();
    returnTo.current = document.activeElement as HTMLElement | null;
    (
      panel.current?.querySelector<HTMLElement>("[data-autofocus]") ??
      panel.current?.querySelector<HTMLElement>("button")
    )?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      // Une confirmation superposée gère son propre focus et sa touche Échap.
      if (document.querySelector('[role="alertdialog"]') || event.composedPath().some((node) => node instanceof HTMLElement && node.getAttribute("role") === "alertdialog")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        requestClose();
        return;
      }
      if (event.key !== "Tab" || !panel.current) return;
      const focusable = [
        ...panel.current.querySelectorAll<HTMLElement>(
          'input, select, textarea, button, [tabindex="0"]',
        ),
      ].filter((el) => !el.hasAttribute("disabled"));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      returnTo.current?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  return (
    <m.div
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.14, ease: "easeOut" }}
      className={`fixed inset-0 z-50 bg-[#0b1020]/45 backdrop-blur-[1.5px] ${sideDrawer ? "flex items-center justify-end" : `grid place-items-center ${fullScreenMobile ? "p-0 sm:p-4" : "p-4"}`}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        ref={panel}
        id={id}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`relative ${touchClose ? "scroll-thin" : "no-scrollbar"} w-full ${allowPopovers ? (containedScroll ? "flex flex-col overflow-visible" : "overflow-visible") : containedScroll ? "flex flex-col overflow-hidden" : "overflow-y-auto"} bg-white shadow-[0_30px_80px_-24px_rgba(11,16,32,0.55)] ${sideDrawer ? "h-[100dvh] max-h-[100dvh] max-w-[520px] rounded-none sm:rounded-l-[14px]" : `${fullScreenMobile ? "h-[100dvh] max-h-[100dvh] rounded-none sm:h-auto sm:max-h-[calc(100dvh-32px)] sm:rounded-[14px]" : "max-h-[calc(100dvh-32px)] rounded-[14px]"} ${wide ? "max-w-[760px]" : compact ? "max-w-[440px]" : "max-w-[580px]"}`}`}
      >
        <div className={allowPopovers && !containedScroll ? "max-h-[calc(100dvh-32px)] overflow-y-auto rounded-[14px]" : "contents"}>
        <div data-modal-header className="flex shrink-0 items-start gap-[10px] border-b border-[#eef1f5] px-[20px] pb-[13px] pt-[16px]">
          <div>
            <h2
              id={labelledBy}
              className="font-display text-[16px] font-medium leading-none tracking-[-0.004em] text-[#050616]"
            >
              {title}
            </h2>
            <p className="mt-[6px] font-text text-label leading-[1.4] tracking-[-0.01em] text-ink-soft">
              {subtitle}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Fermer"
            onClick={requestClose}
            className={`clinical-touch header-icon-action !size-[40px] min-w-[40px] ml-auto flex shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-[#f1f4f8] hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy`}
          >
            <X aria-hidden="true" className="size-[13px]" strokeWidth={1.75} />
          </Button>
        </div>

        {onSubmit ? (
          <form
            onSubmit={onSubmit}
            noValidate
            className={containedScroll ? "flex min-h-0 flex-col" : undefined}
          >
            {containedScroll ? (
              <div data-modal-body role="region" aria-label="Contenu de la fenêtre" tabIndex={0} className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-navy">{children}</div>
            ) : (
              children
            )}
            <div data-modal-footer className="flex shrink-0 flex-wrap items-center justify-end gap-[8px] border-t border-[#eef1f5] px-[20px] py-[13px]">
              {footer}
            </div>
          </form>
        ) : (
          <>
            {containedScroll ? (
              <div data-modal-body role="region" aria-label="Contenu de la fenêtre" tabIndex={0} className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-navy">{children}</div>
            ) : (
              children
            )}
            <div data-modal-footer className="flex shrink-0 flex-wrap items-center justify-end gap-[8px] border-t border-[#eef1f5] px-[20px] py-[13px]">
              {footer}
            </div>
          </>
        )}
        <div data-toast-slot className="shrink-0" />
        </div>
        {draft && <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent onEscapeKeyDown={(event) => event.stopPropagation()}>
            <div className="shrink-0 border-b border-[#eef1f5] px-5 pb-[13px] pt-4"><AlertDialogTitle>Abandonner la saisie ?</AlertDialogTitle></div>
            <div className="min-h-0 overflow-y-auto px-5 py-4"><AlertDialogDescription>Les valeurs saisies dans cette fenêtre seront perdues. Les informations déjà enregistrées restent inchangées.</AlertDialogDescription></div>
            <div className="flex shrink-0 flex-col items-end gap-2 border-t border-[#eef1f5] px-5 py-[13px] sm:flex-row sm:justify-end">
              <AlertDialogCancel className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-label font-semibold text-navy hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">Continuer la saisie</AlertDialogCancel>
              <AlertDialogAction onClick={discard} className="clinical-touch min-h-[40px] rounded-full bg-[#9b1c1c] px-4 text-label font-semibold text-white hover:bg-[#7f1d1d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9b1c1c]">Abandonner la saisie</AlertDialogAction>
            </div>
          </AlertDialogContent>
        </AlertDialog>}
      </div>
    </m.div>
  );
}

/** One labelled control of a modal form: label, control, inline error. */
export function Field({
  id,
  label,
  error,
  aside,
  required = false,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-[5px] flex items-baseline justify-between gap-[6px]">
        <label className={LABEL.replace("mb-[5px] ", "")} htmlFor={id}>
          {label}{required && <span aria-hidden="true"> *</span>}
        </label>
        {aside}
      </div>
      {children}
      {error && (
        <p
          id={`err-${id}`}
          className="mt-[4px] font-text text-meta leading-none text-[#b42318]"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export { FIELD, LABEL };
