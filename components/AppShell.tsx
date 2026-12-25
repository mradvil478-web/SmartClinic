"use client";

import { DashboardProvider } from "@/lib/dashboard-context";
import { AddMemberDialog } from "./AddMemberDialog";
import { AddPatientDialog } from "./AddPatientDialog";
import { Filters } from "./Filters";
import { Header } from "./Header";
import { MotionProvider } from "./lazy-motion";
import { PermissionsDialog } from "./PermissionsDialog";
import { Screen } from "./Screen";
import { Toasts } from "./Toasts";

/**
 * The app's shell.
 *
 * The application fills the viewport; spacing belongs to the content rather than an outer frame.
 */
export function AppShell() {
  return (
    <DashboardProvider>
      <MotionProvider>
        <Filters />
        <Body />
      </MotionProvider>
    </DashboardProvider>
  );
}

/** La session de démonstration s’ouvre directement sur le cabinet. */
function Body() {
  return (
    <>
      <a
        href="#main-content"
        className="sr-only left-3 top-3 z-[60] rounded-full bg-navy px-4 py-2 font-text text-label font-semibold text-white focus:not-sr-only focus:absolute focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
      >
        Aller au contenu principal
      </a>
      <main id="main-content" tabIndex={-1} className="flex h-[100dvh] w-full flex-col overflow-hidden">
        <div className="app-window flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <Header />
          <Screen />
          <Toasts />
        </div>
      </main>
      <AddPatientDialog />
      <AddMemberDialog />
      <PermissionsDialog />
    </>
  );
}
