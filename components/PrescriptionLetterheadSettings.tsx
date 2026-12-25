"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PRESCRIPTION_IMAGE_LAYOUT } from "@/lib/prescription-layout";
import { PRESCRIPTION_IMAGE_DEFAULTS, PRESCRIPTION_IMAGE_MAX_BYTES, PRESCRIPTION_IMAGE_MAX_PIXELS, PRESCRIPTION_IMAGE_MIMES, prescriptionImageMime, prescriptionImageSourceValid } from "@/lib/prescription-images";
import { useDashboard } from "@/lib/dashboard-context";

type Part = keyof typeof PRESCRIPTION_IMAGE_DEFAULTS;
const PARTS = [["headerImage", "En-tête", PRESCRIPTION_IMAGE_LAYOUT.header], ["footerImage", "Pied de page", PRESCRIPTION_IMAGE_LAYOUT.footer]] as const;

export function PrescriptionLetterheadSettings() {
  const { state, dispatch, can } = useDashboard();
  const mayManage = can("settings.manage");
  const permission = useRef(mayManage);
  permission.current = mayManage;
  const id = useId();
  const [errors, setErrors] = useState<Partial<Record<Part, string>>>({});
  const [busy, setBusy] = useState<Partial<Record<Part, boolean>>>({});
  const requests = useRef<Record<Part, number>>({ headerImage: 0, footerImage: 0 });
  const setup = state.prescription;
  useEffect(() => () => { requests.current.headerImage++; requests.current.footerImage++; }, []);

  async function importImage(part: Part, file?: File) {
    if (!file || !permission.current) return;
    const request = ++requests.current[part];
    setErrors(current => ({ ...current, [part]: undefined }));
    setBusy(current => ({ ...current, [part]: false }));
    const declared = file.type.toLowerCase() === "image/jpg" ? "image/jpeg" : file.type.toLowerCase();
    if (!file.size || file.size > PRESCRIPTION_IMAGE_MAX_BYTES || (declared && !PRESCRIPTION_IMAGE_MIMES.some(type => type === declared))) {
      setErrors(current => ({ ...current, [part]: "Choisissez une image PNG, JPEG ou WebP de 2 Mo maximum." }));
      return;
    }
    setBusy(current => ({ ...current, [part]: true }));
    try {
      const mime = prescriptionImageMime(new Uint8Array(await file.arrayBuffer()));
      if (!mime || (declared && declared !== mime)) throw new Error("format");
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("read"));
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("read"));
        reader.readAsDataURL(file);
      });
      const source = `data:${mime};base64,${data.split(",")[1] ?? ""}`;
      if (!prescriptionImageSourceValid(source)) throw new Error("format");
      const image = new Image();
      image.src = source;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw new Error("read");
      if (image.naturalWidth * image.naturalHeight > PRESCRIPTION_IMAGE_MAX_PIXELS) throw new Error("pixels");
      if (request !== requests.current[part] || !permission.current) return;
      dispatch({ type: "prescriptionSetup", patch: { [part]: source } });
      dispatch({ type: "toast", text: `${part === "headerImage" ? "En-tête" : "Pied de page"} importé pour cette session.` });
    } catch (error) {
      if (request !== requests.current[part] || !permission.current) return;
      setErrors(current => ({ ...current, [part]: error instanceof Error && error.message === "format" ? "Le fichier ne correspond pas à une image PNG, JPEG ou WebP valide." : error instanceof Error && error.message === "pixels" ? "L’image dépasse 20 mégapixels. Choisissez un autre fichier." : "L’image n’a pas pu être lue. Choisissez un autre fichier." }));
    } finally {
      if (request === requests.current[part]) setBusy(current => ({ ...current, [part]: false }));
    }
  }

  return (
    <section aria-labelledby={`${id}-title`} className="mt-[12px] rounded-[10px] bg-[#f7f9fb] p-[12px]">
      <h3 id={`${id}-title`} className="font-text text-[14px] font-semibold text-[#050515]">Présentation de l’ordonnance</h3>
      <p id={`${id}-help`} className="mt-[4px] font-text text-[12px] leading-[1.5] text-[#5c6571]">Images fixes avec coordonnées de démonstration du Dr Alexander Vance : vérifiez-les avant impression · PNG transparent conseillé, JPEG ou WebP · 2 Mo max. · Imports en session uniquement.</p>
      <div className="mt-[12px] space-y-[10px]"><div className="grid gap-[10px] lg:grid-cols-2">
        {PARTS.map(([part, label, dimensions]) => <div key={part} className="min-w-0 rounded-[8px] border border-[#e4e9f0] bg-white p-[10px]" aria-busy={!!busy[part]}>
          <div className="flex flex-wrap items-baseline justify-between gap-[4px]"><h4 className="font-text text-[13px] font-semibold text-[#232c44]">{label}</h4><span className="font-text text-[12px] text-[#5c6571]">Conseillé : {dimensions.recommendedWidth} × {dimensions.recommendedHeight} px (largeur × hauteur)</span></div>
          <div className="mt-[8px] flex h-[90px] items-center justify-center overflow-hidden rounded-[6px] border border-[#e4e9f0] bg-[#f7f9fb] p-[8px]"><img src={setup[part]} alt={`Aperçu ${part === "headerImage" ? "de l’en-tête" : "du pied de page"}`} className="max-h-full max-w-full object-contain" /></div>
          <div className="mt-[8px] flex flex-wrap items-center gap-[8px]">
            <label htmlFor={`${id}-${part}`} className={`clinical-touch inline-flex min-h-[40px] items-center gap-[6px] rounded-[7px] border border-[#d7dde6] bg-white px-[10px] font-text text-[13px] font-semibold text-[#232c44] ${mayManage ? "cursor-pointer hover:bg-[#f1f4f8] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#232c44]" : "cursor-not-allowed opacity-50"}`}><ImagePlus aria-hidden="true" className="size-[16px]" />Importer {label.toLowerCase()}<input id={`${id}-${part}`} type="file" accept="image/png,image/jpeg,image/webp" disabled={!mayManage} aria-invalid={!!errors[part] || undefined} aria-describedby={`${id}-help${errors[part] ? ` ${id}-${part}-error` : ""}`} className="sr-only" onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void importImage(part, file); }} /></label>
            <Button type="button" variant="ghost" aria-label={`Rétablir ${label.toLowerCase()}`} disabled={!mayManage} className="clinical-touch min-h-[40px]" onClick={() => { requests.current[part]++; setBusy(current => ({ ...current, [part]: false })); setErrors(current => ({ ...current, [part]: undefined })); dispatch({ type: "prescriptionSetup", patch: { [part]: PRESCRIPTION_IMAGE_DEFAULTS[part] } }); }}><RotateCcw aria-hidden="true" className="size-[15px]" />Rétablir</Button>
          </div>
          {busy[part] && <p role="status" className="mt-2 text-[12px] text-[#59626e]">Vérification de l’image…</p>}
          {errors[part] && <p id={`${id}-${part}-error`} role="alert" className="mt-2 font-text text-[13px] leading-[1.5] text-[#a12622]">{errors[part]}</p>}
        </div>)}
      </div></div>
    </section>
  );
}
