"use client";

import { DashboardProvider } from "@/lib/dashboard-context";
import { AddMemberDialog } from "./AddMemberDialog";
import { AddPatientDialog } from "./AddPatientDialog";
import { Filters } from "./Filters";
import { Header } from "./Header";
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
      <Filters />
      <Body />
    </DashboardProvider>
  );
}

/** La session de démonstration s’ouvre directement sur le cabinet. */
function Body() {
  return (
    <>
      <main className="flex h-[100dvh] w-full flex-col overflow-hidden">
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
