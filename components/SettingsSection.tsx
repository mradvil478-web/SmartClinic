"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Building2, DoorOpen, FileText, Info, Wifi } from "lucide-react";
import { motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CabinetSettings } from "./CabinetSettings";
import { PrescriptionSettings } from "./PrescriptionSettings";
import { RoomsSetting } from "./RoomsSetting";
import { SettingsAbout } from "./SettingsAbout";
import { NetworkModeSetting } from "./NetworkModeSetting";
import { useDiscardChanges } from "./DiscardChangesDialog";
import { useDashboard } from "@/lib/dashboard-context";

const TABS = [
  { id: "practice", label: "Cabinet", note: "Renseignez les coordonnées du cabinet." },
  { id: "hours", label: "Salles de consultation", note: "Attribuez les salles de consultation aux médecins du cabinet." },
  { id: "prescriptions", label: "Ordonnances", note: "Configurez les images et la numérotation des ordonnances." },
  { id: "about", label: "À propos", note: "Consultez les informations et les limites de cette version." },
] as const;
const NETWORK_TAB = { id: "network", label: "Mode réseau", note: "Choisissez Solo ou Serveur pour cette démonstration." } as const;
type TabId = (typeof TABS)[number]["id"] | "network";
export type SettingsDraft = { dirty: boolean; discard: () => void };

export function SettingsSection() {
  const [tab, setTab] = useState<TabId>("practice");
  const { state, setSettingsLeaveGuard } = useDashboard();
  const reduceMotion = useSafeReducedMotion();
  const me = state.members.find(member => member.id === state.signedInId);
  const principal = !!me?.principal && !me.archived;
  const tabs = principal ? [...TABS, NETWORK_TAB] : TABS;
  const active = tabs.find(item => item.id === tab) ?? TABS[0];
  const draft = useRef<SettingsDraft | null>(null);
  const [dirty, setDirty] = useState(false);
  const pendingLeave = useRef<(() => void) | null>(null);
  const pendingFocus = useRef<HTMLElement | null>(null);
  const reportDraft = useCallback((next: SettingsDraft | null) => { draft.current = next; setDirty(!!next?.dirty); }, []);
  const { requestClose, dialog } = useDiscardChanges(dirty, () => {
    const proceed = pendingLeave.current, target = pendingFocus.current;
    pendingLeave.current = null; pendingFocus.current = null;
    draft.current?.discard(); draft.current = null; setDirty(false);
    proceed?.();
    requestAnimationFrame(() => { if (target?.isConnected) target.focus({ preventScroll: true }); });
  });
  const guard = useCallback((proceed: () => void) => {
    if (!draft.current?.dirty) return true;
    pendingLeave.current = proceed;
    pendingFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const invalid = document.querySelector<HTMLElement>(`#settings-panel-${active.id} [aria-invalid="true"]`);
    if (invalid) invalid.focus({ preventScroll: true });
    else document.getElementById(`settings-tab-${active.id}`)?.focus({ preventScroll: true });
    requestClose();
    return false;
  }, [active.id, requestClose]);
  useEffect(() => { setSettingsLeaveGuard(guard); return () => setSettingsLeaveGuard(null); }, [guard, setSettingsLeaveGuard]);
  useEffect(() => { if (tab === "network" && !principal) setTab("practice"); }, [tab, principal]);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section role="region" aria-label="Contenu des paramètres" tabIndex={0} className="scroll-thin flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-[12px] bg-white px-[22px] py-[20px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#232c44]">
        <div className="flex flex-wrap items-center gap-[8px]"><h1 className="font-display text-[17px] font-medium leading-none tracking-[-0.004em] text-[#050616]">Paramètres</h1></div>
        <p className="mt-[8px] font-text text-[13px] leading-[1.5] tracking-[-0.01em] text-[#59626e]">Gérez les informations du cabinet, les salles de consultation et les ordonnances.</p>
        <Tabs value={active.id} onValueChange={(value) => {
          if (value === active.id || !tabs.some(item => item.id === value)) return;
          if (guard(() => setTab(value as TabId))) setTab(value as TabId);
        }} className="gap-0">
          <TabsList unstyled aria-label="Paramètres" className="mt-[14px] flex w-fit max-w-full flex-wrap gap-[2px] rounded-full bg-[#eef1f5] p-[3px]">
            {tabs.map(item => {
              const on = item.id === active.id;
              const Icon = { practice: Building2, hours: DoorOpen, prescriptions: FileText, about: Info, network: Wifi }[item.id];
              return <TabsTrigger unstyled key={item.id} value={item.id} id={`settings-tab-${item.id}`} aria-controls={`settings-panel-${item.id}`} className={`clinical-touch flex min-h-[40px] cursor-pointer items-center gap-[5px] rounded-full px-[13px] font-text text-[13px] font-semibold leading-none tracking-[-0.02em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${on ? "bg-navy text-[#e6eff9]" : "text-[#59626e] hover:bg-white/70 hover:text-[#2c3037]"}`}><Icon aria-hidden="true" className="size-[13px] shrink-0" strokeWidth={1.75} />{item.label}</TabsTrigger>;
            })}
          </TabsList>
          {tabs.map(item => <motion.div key={item.id} initial={false} animate={{ opacity: item.id === active.id ? 1 : 0 }} transition={{ duration: reduceMotion ? 0 : 0.12 }} role="tabpanel" id={`settings-panel-${item.id}`} aria-labelledby={`settings-tab-${item.id}`} aria-describedby={`settings-note-${item.id}`} tabIndex={0} hidden={item.id !== active.id} className={`${item.id === active.id ? "flex" : "hidden"} mt-[12px] shrink-0 flex-col gap-[8px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]`}>
            <h2 className="sr-only">{item.label}</h2>
            <p id={`settings-note-${item.id}`} className="font-text text-[13px] leading-[1.45] tracking-[-0.01em] text-[#5c6571]">{item.note}</p>
            {item.id === active.id && item.id === "practice" && <CabinetSettings reportDraft={reportDraft} />}
            {item.id === active.id && item.id === "hours" && <RoomsSetting />}
            {item.id === active.id && item.id === "prescriptions" && <PrescriptionSettings reportDraft={reportDraft} />}
            {item.id === active.id && item.id === "about" && <SettingsAbout />}
            {item.id === active.id && item.id === "network" && principal && <NetworkModeSetting />}
          </motion.div>)}
        </Tabs>
        {dialog}
      </section>
    </div>
  );
}
