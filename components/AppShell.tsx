"use client";

import { useEffect, useState } from "react";

import { DashboardProvider } from "@/lib/dashboard-context";
import { AddMemberDialog } from "./AddMemberDialog";
import { AddPatientDialog } from "./AddPatientDialog";
import { Header } from "./Header";
import { MotionProvider } from "./lazy-motion";
import { PermissionsDialog } from "./PermissionsDialog";
import { Screen } from "./Screen";
import { Sidebar } from "./Sidebar";
import { Toasts } from "./Toasts";

/**
 * The app's shell.
 *
 * La coque suit celle de la référence (`doctor/src/index.css`, `.layout-shell`) : un rail sombre
 * de 260 px — repliable à 68 px — et une colonne de contenu qui porte sa propre barre de 52 px.
 * La grille reste pleine hauteur, chaque écran garde ses marges internes.
 */
export function AppShell() {
  return (
    <DashboardProvider>
      <MotionProvider>
        <Body />
      </MotionProvider>
    </DashboardProvider>
  );
}

/** La session de démonstration s’ouvre directement sur le cabinet. */
function Body() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  /* Le repli du rail est une préférence d’affichage : elle survit au rechargement. */
  useEffect(() => {
    setCollapsed(window.localStorage.getItem("smartclinic.sidebar") === "collapsed");
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed(current => {
      const next = !current;
      window.localStorage.setItem("smartclinic.sidebar", next ? "collapsed" : "expanded");
      return next;
    });
  };

  return (
    <>
      <a
        href="#main-content"
        className="sr-only left-3 top-3 z-[60] rounded-full bg-primary px-4 py-2 font-text text-label font-semibold text-white focus:not-sr-only focus:absolute focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Aller au contenu principal
      </a>
      <div className="flex h-[100dvh] w-full overflow-hidden bg-surface">
        <Sidebar
          open={drawerOpen}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          onNavigate={() => setDrawerOpen(false)}
          onClose={() => setDrawerOpen(false)}
        />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <main id="main-content" tabIndex={-1} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <div className="app-window flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              <Header onMenu={() => setDrawerOpen(true)} />
              <Screen />
              <Toasts />
            </div>
          </main>
        </div>
      </div>
      <AddPatientDialog />
      <AddMemberDialog />
      <PermissionsDialog />
    </>
  );
}
