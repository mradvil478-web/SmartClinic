"use client";

import { Building2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Combobox } from "./Combobox";
import { SearchSelect } from "./SearchSelect";
import { SPECIALTIES } from "@/lib/specialties";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDashboard } from "@/lib/dashboard-context";
import type { Practice } from "@/lib/mock-data";
import { CABINET_FIELDS, CABINET_FIELD_LIMITS, cabinetFieldError, cabinetSpecialityError, cabinetSpecialityKey, cabinetSpecialityName, type CabinetField } from "@/lib/cabinet-settings";
import type { SettingsDraft } from "./SettingsSection";

const FIELDS: Record<CabinetField, { label: string; type?: string; autoComplete: string; placeholder?: string }> = {
  name: { label: "Cabinet", autoComplete: "organization" },
  city: { label: "Cité ou ville", autoComplete: "address-level2", placeholder: "Alger" },
  address: { label: "Adresse", autoComplete: "street-address" },
  mobile: { label: "Téléphone portable", type: "tel", autoComplete: "tel" },
  email: { label: "E-mail", type: "email", autoComplete: "email" },
};

function fieldDrafts(cabinet: Practice): Record<CabinetField, string> {
  return { name: cabinet.name, city: cabinet.city, address: cabinet.address, mobile: cabinet.mobile, email: cabinet.email };
}

export function CabinetSettings({ reportDraft }: { reportDraft: (draft: SettingsDraft | null) => void }) {
  const { state, dispatch, can } = useDashboard();
  const mayManage = can("settings.manage");
  const cabinet = state.cabinet;
  const [drafts, setDrafts] = useState(() => fieldDrafts(cabinet));
  const [searchKey, setSearchKey] = useState(0);
  const [specialityError, setSpecialityError] = useState("");
  const focused = useRef<CabinetField | null>(null);
  const previous = useRef(cabinet);
  const principal = state.members.find((member) => member.principal && !member.archived) ?? null;
  const dirty = mayManage && CABINET_FIELDS.some(field => drafts[field] !== cabinet[field] && !!cabinetFieldError(field, drafts[field]));

  useEffect(() => {
    const old = previous.current;
    previous.current = cabinet;
    setDrafts(current => {
      const next = { ...current };
      let changed = false;
      for (const field of CABINET_FIELDS) {
        if (focused.current !== field && current[field] === old[field] && cabinet[field] !== old[field]) { next[field] = cabinet[field]; changed = true; }
      }
      return changed ? next : current;
    });
  }, [cabinet]);

  const discard = useCallback(() => { setDrafts(fieldDrafts(cabinet)); setSpecialityError(""); }, [cabinet]);
  useEffect(() => { reportDraft({ dirty, discard }); }, [dirty, discard, reportDraft]);
  useEffect(() => () => reportDraft(null), [reportDraft]);

  const field = (key: CabinetField) => {
    const config = FIELDS[key], value = drafts[key];
    const error = cabinetFieldError(key, value);
    return <div key={key} className="min-w-0">
      <label htmlFor={`cabinet-${key}`} className="font-text text-[12px] font-semibold uppercase leading-[1.3] tracking-[0.05em] text-[#5c6571]">{config.label}</label>
      <Input
        id={`cabinet-${key}`}
        aria-label={config.label}
        type={config.type ?? "text"}
        autoComplete={config.autoComplete}
        inputMode={key === "mobile" ? "tel" : key === "email" ? "email" : undefined}
        spellCheck={key === "email" || key === "mobile" ? false : undefined}
        value={value}
        maxLength={CABINET_FIELD_LIMITS[key]}
        disabled={!mayManage}
        placeholder={config.placeholder}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `cabinet-${key}-error` : undefined}
        onFocus={() => { focused.current = key; }}
        onBlur={() => {
          focused.current = null;
          if (!error) {
            const clean = value.trim();
            if (mayManage && clean !== cabinet[key]) dispatch({ type: "cabinet", patch: { [key]: clean } });
            setDrafts(current => current[key] === clean ? current : { ...current, [key]: clean });
          }
        }}
        onChange={(event) => {
          const next = event.target.value;
          setDrafts(current => ({ ...current, [key]: next }));
          if (mayManage && next.trim() && !cabinetFieldError(key, next)) dispatch({ type: "cabinet", patch: { [key]: next } });
        }}
        onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } if (event.key === "Escape" && error) { event.preventDefault(); setDrafts(current => ({ ...current, [key]: cabinet[key] })); } }}
        className={`clinical-touch mt-[6px] h-[40px] w-full min-w-0 rounded-[10px] border border-[#75808f] bg-white px-[10px] shadow-none font-text text-[16px] sm:text-[14px] font-semibold leading-none text-[#232c44] outline-none placeholder:text-[#687484] focus:border-[#232c44] focus:ring-2 focus:ring-[#232c44] ${key === "mobile" ? "tabular-nums" : ""}`}
      />
      {error && <p id={`cabinet-${key}-error`} aria-live="polite" className="mt-1 font-text text-[12px] leading-[1.4] text-[#9b1c1c]">{error}</p>}
    </div>;
  };

  return (
    <div className="rounded-[10px] bg-[#f7f9fb] px-[12px] py-[11px]">
      <div className="flex flex-wrap items-center gap-[10px]">
        <span className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-white font-text text-[13px] font-semibold text-[#232c44] ring-inset ring-1 ring-[#e4e9f0]"><Building2 aria-hidden="true" className="size-[16px]" strokeWidth={1.75} /></span>
        <span className="min-w-0 flex-1"><span className="block font-text text-[14px] font-semibold leading-[1.3] tracking-[-0.02em] text-[#050515]">Données du cabinet</span><span className="mt-[4px] block font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">Coordonnées et spécialités du cabinet</span></span>
        {principal && <span className="flex max-w-full min-w-0 flex-wrap items-center gap-x-[8px] gap-y-[4px] rounded-[12px] bg-white px-[10px] py-[7px] ring-inset ring-1 ring-[#e4e9f0]"><span className="shrink-0 rounded-full bg-navy px-[8px] py-[4px] font-text text-[11px] font-semibold uppercase leading-none tracking-[0.04em] text-[#e6eff9]">Responsable</span><span className="min-w-0 break-words font-text text-[13px] font-semibold leading-[1.35] tracking-[-0.01em] text-[#5c626b]">Le Dr {principal.name}{principal.id === state.signedInId ? " (Vous)" : ""} dirige ce cabinet</span></span>}
      </div>

      <div className="mt-[10px] grid grid-cols-1 gap-[8px] sm:grid-cols-2 xl:grid-cols-3">{field("name")}{field("city")}</div>
      <div className="mt-[8px] grid grid-cols-1 gap-[8px] sm:grid-cols-2 xl:grid-cols-3">{field("address")}{field("mobile")}{field("email")}</div>

      <div className="mt-[12px]">
        <Combobox id="cabinet-specialities" disabled={!mayManage} label="Ajouter une spécialité" placeholder="Rechercher une spécialité…" fieldClassName="clinical-touch min-h-[40px] w-full rounded-[8px] bg-white px-[10px] font-text text-[16px] sm:text-[14px] text-[#0b1020] ring-1 ring-[#75808f] outline-none focus:ring-2 focus:ring-[#232c44]" options={SPECIALTIES.filter(option => !cabinet.specialities.some(value => cabinetSpecialityKey(value) === cabinetSpecialityKey(option.label)))} value="" resetQueryKey={searchKey} allowCreate createMeta="Spécialité personnalisée" invalid={!!specialityError} hint={<span id="cabinet-speciality-feedback" role={specialityError ? "alert" : undefined} className={specialityError ? "text-[#9b1c1c]" : undefined}>{specialityError || "Sélectionnez une spécialité ou ajoutez-en une."}</span>} onInputEdit={() => setSpecialityError("")} onChange={(value) => {
          if (!value || !mayManage) return;
          let speciality = value;
          if (value.startsWith("create:")) { try { speciality = decodeURIComponent(value.slice(7)); } catch { setSpecialityError("Saisissez une spécialité valide."); return; } }
          speciality = cabinetSpecialityName(speciality);
          const error = cabinetSpecialityError(speciality);
          if (error) { setSpecialityError(error); return; }
          if (cabinet.specialities.some(item => cabinetSpecialityKey(item) === cabinetSpecialityKey(speciality))) { setSpecialityError("Cette spécialité est déjà sélectionnée."); return; }
          dispatch({ type: "cabinet", patch: { specialities: [...cabinet.specialities, speciality] } });
          setSpecialityError(""); setSearchKey(key => key + 1);
        }} />
        {cabinet.specialities.length > 0 ? <ul aria-label="Spécialités du cabinet" className="mt-[8px] flex flex-wrap gap-[6px]">{cabinet.specialities.map(speciality => <li key={speciality} className="flex max-w-full items-center gap-[4px] rounded-full bg-white pl-[10px] ring-1 ring-[#e4e9f0]"><span className="min-w-0 break-words font-text text-[13px] text-[#232c44]">{speciality}</span><Button variant={null} size={null} type="button" aria-label={`Retirer la spécialité ${speciality}`} disabled={!mayManage} className="clinical-touch flex size-[40px] shrink-0 items-center justify-center rounded-full text-[#5c6571] hover:bg-[#f1f4f8] focus-visible:outline-2 focus-visible:outline-[#232c44]" onClick={() => { dispatch({ type: "cabinet", patch: { specialities: cabinet.specialities.filter(item => item !== speciality) } }); setSpecialityError(""); }}><X aria-hidden="true" className="size-[15px]" /></Button></li>)}</ul> : <p className="mt-[8px] text-[13px] text-[#5c6571]">Aucune spécialité sélectionnée.</p>}
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3 rounded-[9px] bg-white p-3 ring-1 ring-inset ring-[#e4e9f0]">
        <label className="flex min-w-0 flex-1 basis-[220px] flex-col gap-1 font-text text-[12px] font-semibold text-[#344054]">Langue de l’appel vocal en salle d’attente<SearchSelect aria-label="Langue de l’appel vocal en salle d’attente" value={state.waitingAnnouncementLanguage} disabled={principal?.id !== state.signedInId} searchable={false} onChange={(event) => dispatch({ type: "waitingAnnouncementLanguage", language: event.target.value as "fr" | "ar" })} className="font-medium text-[#232c44] disabled:cursor-not-allowed disabled:opacity-60"><option value="fr">Français</option><option value="ar">العربية</option></SearchSelect></label>
        <p className="max-w-[420px] text-[12px] leading-[1.45] text-[#5c6571]">{principal?.id === state.signedInId ? "Langue de l’annonce vocale lorsque le son est activé ; réglage de démonstration pour cette session." : "Réglage réservé au médecin responsable."}</p>
      </div>
      <p className="mt-[10px] font-text text-[12px] leading-[1.45] text-[#5c6571]">Les valeurs valides sont enregistrées automatiquement pour cette session. La ville date les ordonnances et les demandes de bilan. L’en-tête et le pied sont des images séparées : ces données ne les modifient pas.</p>
    </div>
  );
}
