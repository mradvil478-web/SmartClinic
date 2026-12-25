"use client";

/* Navigation principale, notifications et compte connecté. */
import { useEffect, useRef, useState } from "react";
import { Bell, CalendarDays, Clock3, Armchair, UserRound, UsersRound, Wallet, Settings2, ChevronRight, UsersRound as SwitchUsers } from "lucide-react";

import { motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";
import { Button } from "@/components/ui/button";

import { ROLE_LABEL, availableNavIndex, dashboard, navLabel } from "@/lib/mock-data";
import { useDashboard } from "@/lib/dashboard-context";
import { memberDisplayName, memberFullName } from "@/lib/member-display";
import { initials } from "@/lib/format";
import { Tooltip } from "./Tooltip";
import { Modal } from "./Modal";
import { HeaderPatientSearch } from "./HeaderPatientSearch";
import { NotificationsDrawer } from "./NotificationsDrawer";
import { useDoctorCalledPatient } from "./DoctorCalledPatient";

/** Barre de navigation adaptée aux différentes tailles d’écran. */
export function Header() {
  const { nav } = dashboard;
  const reduceMotion = useSafeReducedMotion();
  const {
    state,
    dispatch,
    unreadCount,
    waitingCount,
    sections,
    me,
    can,
  } = useDashboard();
  /* the photo in the corner opens the signed-in user's menu, and the way into a doctor's profile */
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => { setSearchOpen(false); }, [state.signedInId]);
  const [switchOpen, setSwitchOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState("");
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      const current = new Date();
      setNow(current);
      timer = setTimeout(update, 60_000 - (current.getTime() % 60_000));
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") { clearTimeout(timer); update(); }
    };
    update();
    document.addEventListener("visibilitychange", onVisibility);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", onVisibility); };
  }, []);
  const calledPatient = useDoctorCalledPatient();
  const pendingCall = !!calledPatient && !calledPatient.arrived;
  const notificationButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<HTMLButtonElement>(null);
  /* the member the app is signed in as: the menu in the corner is their own, and its one entry
     opens their profile */
  const tag = memberDisplayName(me, state.signedInId);
  const settingsIndex = nav.findIndex((item) => item.label === "Settings");
  const navRef = useRef<HTMLElement>(null);
  const activeIndex = availableNavIndex(state.navIndex, me);
  const icons: Record<string, typeof CalendarDays> = { Schedule: CalendarDays, Waiting: Armchair, "My patients": UserRound, Team: UsersRound, Finances: Wallet, Settings: Settings2 };
  useEffect(() => {
    const bar = navRef.current;
    const active = bar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!bar || !active) return;
    const a = active.getBoundingClientRect(), b = bar.getBoundingClientRect();
    if (a.left < b.left) bar.scrollLeft -= b.left - a.left;
    else if (a.right > b.right) bar.scrollLeft += a.right - b.right;
  }, [activeIndex]);
  useEffect(() => {
    if (!menuOpen) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      avatarRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-[10px] gap-y-[8px] px-[15px] py-[10px] sm:flex-nowrap sm:px-[20px]">
      <div className="flex h-[38px] shrink-0 items-center gap-[7px] rounded-full bg-white px-[7px] pr-[13px]" aria-label="SmartClinic">
        <img src="/assets/smartclinic-mark.png" alt="" width={28} height={28} className="size-[28px] shrink-0 rounded-[7px]" />
        <span className="font-display text-[14px] font-semibold leading-none tracking-[-0.02em] text-[#10192b]">{dashboard.brand}</span>
      </div>
      <nav ref={navRef} aria-label="Navigation principale" className="touch-navigation subtle-scroll order-last flex w-fit min-w-0 max-w-full items-center gap-[2px] overflow-x-auto rounded-full bg-white p-[3px] sm:order-none sm:w-auto sm:flex-[0_1_auto]">
        {nav.filter((item) => sections.includes(item)).map((item) => {
          const active = nav.indexOf(item) === activeIndex;
          const Icon = icons[item.label];
          return <Button variant={null} size={null} key={item.label} type="button" aria-current={active ? "page" : undefined} onClick={() => dispatch({type: "nav", index: nav.indexOf(item)})} className={`flex h-[36px] shrink-0 cursor-pointer items-center gap-[6px] rounded-full px-[12px] font-text text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#232c44] ${active ? "bg-navy text-white hover:bg-navy hover:text-white" : "text-[#697586] hover:bg-[#f1f4f8] hover:text-[#232c44]"}`}>
            {Icon && <Icon aria-hidden="true" className="size-[16px] shrink-0" strokeWidth={1.75} />}
            {navLabel(item.label)}
            {item.label === "Waiting" && waitingCount > 0 && <span aria-label={`${waitingCount} en salle d’attente`} className={`flex min-w-[18px] justify-center rounded-full px-[5px] py-[4px] text-[9px] leading-none tabular-nums ${active ? "bg-lime text-[#315610]" : "bg-[#eef2f6] text-[#556274]"}`}>{waitingCount}</span>}
          </Button>;
        })}
      </nav>

      <div className={`ml-auto hidden shrink-0 items-center ${searchOpen && can("records.view") ? "" : "xl:flex"}`}>
        {now && <time dateTime={now.toISOString()} aria-label={`Date et heure locales : ${new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short" }).format(now)}`} className="inline-flex h-[36px] items-center gap-[9px] whitespace-nowrap rounded-full border border-[#e8edf3] bg-white px-[12px] font-text text-[12px] text-[#596579] shadow-[0_1px_2px_rgba(25,38,58,0.03)]">
          <span className="inline-flex items-center gap-[6px]">
            <CalendarDays aria-hidden="true" className="size-[14px] shrink-0 text-[#748196]" strokeWidth={1.8} />
            <span className="font-medium">{new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(now)}</span>
          </span>
          <span aria-hidden="true" className="h-[16px] w-px bg-[#e3e8ef]" />
          <span className="inline-flex items-center gap-[5px] font-semibold tabular-nums text-[#26354b]">
            <Clock3 aria-hidden="true" className="size-[14px] shrink-0 text-[#526784]" strokeWidth={1.8} />
            {new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now)}
          </span>
        </time>}
      </div>
      <HeaderPatientSearch open={searchOpen} setOpen={setSearchOpen} />

      {/* actions */}
      <div className={`relative flex shrink-0 items-center gap-[6px] ${!can("records.view") ? "ml-auto xl:ml-0" : "ml-auto sm:ml-0"}`}>
        <div className="flex items-center gap-[5px]">
          <Tooltip
            label={unreadCount ? `${unreadCount} notification${unreadCount > 1 ? "s" : ""} non lue${unreadCount > 1 ? "s" : ""}` : "Notifications"}
            side="bottom"
            disabled={state.notificationsOpen}
          >
            <button
              type="button"
              ref={notificationButtonRef}
              aria-label={`Notifications${unreadCount ? `, ${unreadCount} non lue${unreadCount > 1 ? "s" : ""}` : ""}${pendingCall ? ", patient appelé, arrivée à confirmer" : ""}`}
              aria-haspopup="dialog"
              aria-controls={state.notificationsOpen ? "header-notifications" : undefined}
              aria-expanded={state.notificationsOpen}
              onClick={() => {
                setMenuOpen(false);
                dispatch({ type: "notifications", open: !state.notificationsOpen });
              }}
              className="clinical-touch header-icon-action relative flex size-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-full bg-white transition-colors hover:bg-[#f1f4f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
            >
              {(unreadCount > 0 || pendingCall) && (
                <span
                  aria-hidden="true"
                  className="absolute z-10 right-[7px] top-[7px] size-[6px] rounded-full bg-[#aae009] ring-[1.5px] ring-white"
                />
              )}
              <Bell aria-hidden="true" strokeWidth={1.75} className="pointer-events-none size-[18px] text-[#1b1f30]" />
            </button>
          </Tooltip>

          {/* user: the photo opens the menu, and the menu opens a doctor's profile */}
          <div ref={menuRef} className="relative">
            <Tooltip
              label={`Connecté en tant que ${tag}`}
              side="bottom"
              disabled={menuOpen}
            >
              <button
                ref={avatarRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={`Profil${me.role === "doctor" ? " et listes du médecin" : ""} de ${memberFullName(me, state.signedInId)}${me.photo ? "" : ` · ${initials(me.name)}`}`}
                onClick={() => { if (state.notificationsOpen) dispatch({type: "notifications", open: false}); setMenuOpen((open) => !open); }}
                className="clinical-touch header-icon-action relative flex size-[36px] min-w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
              >
                {me?.photo ? (
                  <img
                    src={me.photo}
                    alt=""
                    className="size-[32px] rounded-full object-cover"
                  />
                ) : (
                  <span aria-hidden="true" className="flex size-[32px] items-center justify-center rounded-full bg-[#f7f9fb] font-text text-[10.5px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0]">
                    {initials(me.name)}
                  </span>
                )}
              </button>
            </Tooltip>

            {menuOpen && (
              <motion.div
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: reduceMotion ? 0 : 0.12 }}
                role="menu"
                onBlur={(event) => { if (!menuRef.current?.contains(event.relatedTarget as Node | null)) setMenuOpen(false); }}
                onKeyDown={(event) => {
                  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
                  event.preventDefault();
                  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'));
                  const index = items.indexOf(document.activeElement as HTMLElement);
                  const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
                  items[next]?.focus();
                }}
                aria-label={`Connecté en tant que ${tag} · ${ROLE_LABEL[me.role]}`}
                className="absolute right-0 top-[calc(100%+6px)] z-40 w-[min(280px,calc(100vw-30px))] overflow-hidden rounded-[14px] border border-[#e6eaf0] bg-white shadow-[0_24px_50px_-18px_rgb(16_24_40_/_0.45)]"
              >
                <div className="flex items-center gap-[9px] border-b border-[#eef1f5] px-[12px] py-[10px]">
                  {me?.photo ? (
                    <img
                      src={me.photo}
                      alt=""
                      className="size-[36px] shrink-0 rounded-full object-cover ring-inset ring-1 ring-[#e4e9f0]"
                    />
                  ) : (
                    <span className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-[#f7f9fb] font-text text-[9.5px] font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0]">
                      {initials(me.name)}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate font-display text-[14px] font-semibold leading-[1.3] text-[#0f111e]">
                      {tag}
                    </span>
                    <span className="mt-[4px] flex flex-wrap items-center gap-[4px] font-text text-[12px] leading-[1.3] tracking-[-0.01em] text-[#5c6571]">
                      {me.principal && (
                        <span className="rounded-full bg-navy px-[5px] py-[1.5px] font-text text-[10px] font-semibold uppercase leading-none tracking-[0.04em] text-[#e6eff9]">
                          Responsable
                        </span>
                      )}
                      <span className="rounded-full bg-[#eef1f5] px-[5px] py-[1.5px] font-text text-[10px] font-semibold uppercase leading-none tracking-[0.04em] text-[#5c626b]">
                        {ROLE_LABEL[me.role]}
                      </span>
                      <span className="truncate">{me.unit}</span>
                    </span>
                  </span>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    dispatch({ type: "profile", id: me.id });
                  }}
                  className="clinical-touch flex min-h-[48px] w-full cursor-pointer items-center gap-[8px] px-[12px] py-[9px] text-left transition-colors hover:bg-[#f7f9fb] focus-visible:bg-[#f1f4f8] focus-visible:outline-none"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-text text-[13px] font-semibold leading-[1.3] tracking-[-0.02em] text-[#050515]">
                      Mon profil
                    </span>
                    <span className="mt-[4px] block truncate font-text text-[12px] leading-[1.3] tracking-[-0.01em] text-[#5c6571]">
                      {me.role === "doctor"
                        ? `${state.doctorLists[me.id]?.reasons.length ?? 0} motifs · ${
                            state.doctorLists[me.id]?.diagnoses.length ?? 0
                          } diagnostics`
                        : `${ROLE_LABEL[me.role]} · ${me.unit}`}
                    </span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-[14px] shrink-0 text-[#c3cad4]" />
                </button>

                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setSelectedUser(state.signedInId ?? ""); setSwitchOpen(true); }} className="clinical-touch flex min-h-[48px] w-full items-center gap-2 px-3 py-2 text-left text-[13px] font-semibold text-[#232c44] hover:bg-[#f7f9fb] focus-visible:bg-[#f1f4f8] focus-visible:outline-none"><SwitchUsers aria-hidden="true" className="size-4" />Changer de profil de test</button>

                {/* Accès aux paramètres du cabinet. */}
                <div className="mt-[6px] flex items-center gap-[4px] border-t border-[#eef1f5] px-[8px] py-[7px]">
                  {can("settings.manage") && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        dispatch({ type: "nav", index: settingsIndex });
                      }}
                      className="clinical-touch min-h-[40px] cursor-pointer rounded-full px-[10px] py-[6px] font-text text-[13px] font-semibold leading-none text-[#232c44] transition-colors hover:bg-[#f1f4f8] focus-visible:bg-[#f1f4f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                    >
                      Paramètres
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </div>
        </div>

        <Modal open={switchOpen} onClose={() => setSwitchOpen(false)} labelledBy="switch-demo-user-title" title="Changer de profil de test" subtitle="Démonstration sans authentification" footer={<div className="flex w-full flex-wrap justify-end gap-2"><button type="button" onClick={() => setSwitchOpen(false)} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-4 text-[13px] font-semibold text-[#232c44]">Annuler</button><button type="button" disabled={!selectedUser || selectedUser === state.signedInId} onClick={() => { setSwitchOpen(false); dispatch({type: "switchDemoUser", id: selectedUser}); }} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Changer de profil</button></div>}>
          <div className="space-y-3 px-5 py-4"><p className="text-[13px] leading-[1.5] text-[#59626e]">Aucun mot de passe n’est demandé. Ce sélecteur sert uniquement à tester les rôles et autorisations ; il ne sécurise pas l’accès aux données. La vue ouverte sera fermée et les saisies non enregistrées peuvent être perdues.</p><fieldset><legend className="mb-2 text-[13px] font-semibold text-[#232c44]">Choisir un membre actif</legend><div className="max-h-[45vh] space-y-2 overflow-y-auto">{state.members.filter(member => !member.archived).map(member => <label key={member.id} className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-lg bg-[#f7f9fb] p-3 text-[13px] text-[#232c44] ring-1 ring-inset ring-[#e4e9f0]"><input type="radio" name="demo-user" value={member.id} checked={selectedUser===member.id} onChange={()=>setSelectedUser(member.id)} className="size-4 accent-[#232c44]" /><span className="min-w-0"><span className="block break-words font-semibold">{memberDisplayName(member, state.signedInId)}{member.id === state.signedInId ? " · actuel" : ""}</span><span className="block text-[12px] text-[#59626e]">{ROLE_LABEL[member.role]} · {member.unit}{member.status === "off" ? " · absent aujourd’hui" : member.status === "leave" ? " · en congé" : ""}</span></span></label>)}</div></fieldset></div>
        </Modal>

        {state.notificationsOpen && <NotificationsDrawer onClose={() => dispatch({ type: "notifications", open: false })} />}

      </div>
    </header>
  );
}
