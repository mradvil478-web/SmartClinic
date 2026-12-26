"use client";

/* The screens behind the header nav: the sections — schedule, waiting room, patients, team,
   ledger, settings. */
import { availableNavIndex, dashboard } from "@/lib/mock-data";
import { useDashboard } from "@/lib/dashboard-context";
import { ListsSection } from "./ListsSection";
import { PatientsSection } from "./PatientsSection";
import { WorkspaceSection } from "./WorkspaceSection";
import { ScheduleSection } from "./ScheduleSection";
import { PatientRecord } from "./PatientRecord";
import { PreConsultationWindow } from "./PreConsultationWindow";
import { ConsultationWindow } from "./ConsultationWindow";
import { ChronicTreatmentWindow } from "./ChronicTreatmentWindow";
import { PatientHistoryWindow } from "./PatientHistoryWindow";
import { FinancesSection } from "./FinancesSection";
import { TeamSection } from "./TeamSection";
import { WaitingSection } from "./WaitingSection";
import { DoctorProfileSection } from "./DoctorProfileSection";
import { SettingsSection } from "./SettingsSection";

/**
 * Renders the screen each nav pill names, so the header navigation goes somewhere.
 */
export function Screen() {
  const { state, can, me } = useDashboard();
  const label = dashboard.nav[availableNavIndex(state.navIndex, me)]?.label;

  /* the doctor's own profile sits above everything: the menu in the corner has to work while a
     record or a consultation is open, and closing it puts that screen back exactly where it was */
  if (state.profileId) return <DoctorProfileSection />;
  /* the dossier takes the section's place, whatever opened it, and so does the window of a
     consultation started from the dossier */
  if (can("records.view") && state.consultId) return <ConsultationWindow />;
  /* the chronic treatment's window stands in the record's place, and back returns to it */
  if (can("records.view") && state.treatmentId)
    return <ChronicTreatmentWindow />;
  /* the history page stands in the record's place too — allergies, intolerances, pathologies */
  if (can("records.view") && state.historyPatientId)
    return <PatientHistoryWindow />;
  /* the nurse's sheet stands in the board's place, and closing it puts the board back */
  if (state.preconsultId) return <PreConsultationWindow />;
  if (can("records.view") && state.recordId) return <PatientRecord />;
  if (label === "My patients" && can("records.view"))
    return <PatientsSection />;
  if (label === "Lists" && can("records.view")) return <ListsSection />;
  if (label === "Workspace") return <WorkspaceSection />;
  if (label === "Team") return me.principal ? <TeamSection /> : null;
  if (label === "Waiting") return <WaitingSection />;
  if (label === "Schedule") return <ScheduleSection />;
  if (label === "Finances") return <FinancesSection />;
  if (label === "Settings") return <SettingsSection />;

  return (
    <section aria-label="Aucune section disponible" className="mx-[15px] mb-[15px] flex min-h-0 flex-1 flex-col items-center justify-center rounded-surface bg-white px-5 py-8 text-center">
      <h1 className="font-display text-[17px] font-semibold text-[#10192b]">Aucune section disponible</h1>
      <p className="mt-2 max-w-md text-label leading-[1.5] text-ink-soft">Votre profil n’a accès à aucune section. Contactez le médecin responsable pour vérifier vos autorisations.</p>
    </section>
  );
}
