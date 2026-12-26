"use client";

import Image from "next/image";
import { useState } from "react";
import { Armchair, CalendarDays, ChevronLeft, ChevronRight, ListFilter, Settings2, UserRound, UsersRound, Wallet } from "lucide-react";

import { availableNavIndex, dashboard, navLabel, ROLE_LABEL } from "@/lib/mock-data";
import { useDashboard } from "@/lib/dashboard-context";
import { memberDisplayName } from "@/lib/member-display";
import { initials } from "@/lib/format";

/** Les icônes de la navigation, reprises de la barre horizontale d’origine. */
const NAV_ICONS: Record<string, typeof CalendarDays> = {
  Schedule: CalendarDays,
  Waiting: Armchair,
  "My patients": UserRound,
  Lists: ListFilter,
  Workspace: UserRound,
  Team: UsersRound,
  Finances: Wallet,
  Settings: Settings2,
};

/**
 * Barre latérale de la référence (`doctor/src/index.css`, blocs `.sidebar`, `.sidebar__brand`,
 * `.nav-item`) : rail en dégradé `#0b1d2e` → `#122840`, rayon 16, largeur 260 px dépliable à
 * 68 px, pastille de marque 32 px en dégradé teal, libellé de groupe en capitales et entrée
 * active en `#0aa3ae` plein. Sur mobile, le même rail devient un tiroir de 280 px.
 */
export function Sidebar({
  open,
  collapsed,
  onToggleCollapsed,
  onNavigate,
  onClose,
}: {
  open: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onNavigate: () => void;
  onClose: () => void;
}) {
  const { state, dispatch, sections, me, waitingCount } = useDashboard();
  const [hovered, setHovered] = useState<string | null>(null);
  const activeIndex = availableNavIndex(state.navIndex, me);
  const items = dashboard.nav.filter(item => sections.includes(item));
  const exp = !collapsed;

  return (
    <>
      {open && <div aria-hidden="true" onClick={onClose} className="fixed inset-0 z-[55] bg-[#0c1a26]/45 lg:hidden" />}
      <aside
        aria-label="Navigation du cabinet"
        data-collapsed={collapsed ? "true" : "false"}
        className={`${open ? "flex" : "hidden"} fixed inset-y-0 left-0 z-[60] w-[280px] shrink-0 flex-col overflow-hidden bg-gradient-to-b from-rail to-rail-light shadow-xl transition-[width] duration-300 lg:static lg:z-auto lg:my-[15px] lg:ml-[15px] lg:mr-[15px] lg:flex lg:h-[calc(100dvh-30px)] lg:rounded-surface ${
          collapsed ? "lg:w-[68px]" : "lg:w-[260px]"
        }`}
      >
        <div className={`flex shrink-0 items-center border-b border-white/10 ${exp ? "justify-between px-[18px] py-[16px]" : "justify-center px-[16px] py-[16px]"}`}>
          <div className="flex min-w-0 items-center gap-[12px]">
            <span className="grid size-[32px] shrink-0 place-items-center rounded-field bg-gradient-to-br from-primary-mid to-rail-active text-white shadow-[inset_0_1px_#ffffff47,0_4px_12px_#0aa3ae59]">
              <Image src="/assets/smartclinic-mark.png" alt="" width={20} height={20} className="size-[20px] rounded-[4px]" />
            </span>
            {exp && (
              <span className="min-w-0 lg:block">
                <span className="block truncate font-display text-[15px] font-extrabold leading-none tracking-[-0.02em] text-white">{dashboard.brand}</span>
                <span className="mt-[3px] block truncate font-text text-[10.5px] uppercase leading-none tracking-[0.1em] text-white/55">Plateforme médicale</span>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Déplier la navigation" : "Replier la navigation"}
            aria-expanded={exp}
            className="hidden size-[28px] shrink-0 place-items-center rounded-field text-white/60 transition-colors hover:bg-white/[0.11] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white/60 lg:grid"
          >
            {collapsed ? <ChevronRight aria-hidden="true" className="size-[14px]" /> : <ChevronLeft aria-hidden="true" className="size-[14px]" />}
          </button>
        </div>

        <nav aria-label="Navigation principale" className={`flex-1 overflow-y-auto ${exp ? "px-[12px] py-[16px]" : "px-[12px] py-[12px]"}`}>
          {exp && <p className="mb-[8px] px-[8px] font-text text-[10.5px] font-extrabold uppercase leading-none tracking-[0.1em] text-white/55">Cabinet</p>}
          <ul className="flex flex-col">
            {items.map(item => {
              const index = dashboard.nav.indexOf(item);
              const active = index === activeIndex;
              const Icon = NAV_ICONS[item.label] ?? UserRound;
              const label = navLabel(item.label);
              const badge = item.label === "Waiting" && waitingCount > 0 ? waitingCount : null;
              return (
                <li key={item.label}>
                  <button
                    type="button"
                    aria-current={active ? "page" : undefined}
                    aria-label={collapsed ? label : undefined}
                    onMouseEnter={() => setHovered(item.label)}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered(item.label)}
                    onBlur={() => setHovered(null)}
                    onClick={() => {
                      dispatch({ type: "nav", index });
                      onNavigate();
                    }}
                    className={`mb-[2px] flex min-h-[40px] w-full items-center rounded-field font-text text-[13.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white/60 ${
                      exp ? "gap-[10px] px-[12px] py-[9px] text-left" : "justify-center px-0 py-[9px]"
                    } ${
                      active
                        ? "bg-rail-active font-bold text-white shadow-[inset_0_1px_#ffffff2e,0_4px_14px_#0aa3ae47]"
                        : "font-medium text-white/85 hover:bg-white/[0.11] hover:text-white/95"
                    }`}
                  >
                    <Icon aria-hidden="true" className="size-[17px] shrink-0" strokeWidth={1.75} />
                    {exp && <span className="min-w-0 flex-1 truncate">{label}</span>}
                    {exp && badge !== null && (
                      <span className="ml-auto inline-flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-white/20 px-[5px] font-text text-[9px] font-extrabold leading-none tabular-nums text-white">
                        {badge}
                      </span>
                    )}
                  </button>
                  {!exp && hovered === item.label && (
                    <span role="tooltip" className="sr-only">
                      {label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        <div className={`flex shrink-0 items-center border-t border-white/[0.07] ${exp ? "gap-[8px] px-[16px] py-[12px]" : "justify-center px-[12px] py-[12px]"}`}>
          <span aria-hidden="true" className="grid size-[30px] shrink-0 place-items-center rounded-full bg-white/[0.14] font-text text-[11px] font-bold text-white">
            {initials(memberDisplayName(me, state.signedInId))}
          </span>
          {exp && (
            <span className="min-w-0">
              <span className="block truncate font-text text-[12.5px] font-bold leading-tight text-white">{memberDisplayName(me, state.signedInId)}</span>
              <span className="mt-[2px] block truncate font-text text-[10.5px] leading-none text-white/55">{me ? ROLE_LABEL[me.role] ?? me.role : ""}</span>
            </span>
          )}
        </div>
      </aside>
    </>
  );
}
