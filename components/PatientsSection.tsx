"use client";
import { EmptyState } from "./EmptyState";
import { nextAppointmentLabel } from "@/lib/record-appointment";
import { patientAgeLabel } from "@/lib/patient-age";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Archive, FileText, Plus, UserCheck, Users } from "lucide-react";
import { m } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";


/* "My patients": the doctor's panel, with search, paging and the add-patient entry point. */
import { useDashboard } from "@/lib/dashboard-context";
import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "./DataTable";
import { PatientAvatar } from "./PatientAvatar";
import { Pagination } from "./Pagination";
import { SearchField } from "./SearchField";
import { PILL_BASE, PILL_PRIMARY_OFF, PILL_PRIMARY_ON } from "@/components/ui/pill";

/**
 * The patient panel. The search runs over name, condition and record number; the list is paged so
 * the panel stays the same size as the roster grows, at the rows-per-page set in Settings. A new
 * record lands on page one.
 */
export function PatientsSection() {
  const { state, dispatch, patients, can } = useDashboard();
  const reduceMotion = useSafeReducedMotion();
  const [showArchived, setShowArchived] = useState(false);
  const visiblePatients = patients.filter(patient => !!patient.archived === showArchived);
  const visibleTotal = state.patients.filter(patient => !!patient.archived === showArchived).length;
  /* L’inscription reste distincte de la lecture partagée des dossiers. */
  const mayRegister = can("patients.register");

  /* The four figures at the top of the panel come straight from the roster, so they never drift
     from the table below: active dossiers, planned follow-ups, recorded histories, archives. */
  const activeCount = state.patients.filter(patient => !patient.archived).length;
  const archivedCount = state.patients.filter(patient => patient.archived).length;
  const followUpCount = state.patients.filter(patient => !patient.archived && (patient.followUps?.length ?? 0) > 0).length;
  const historyCount = state.patients.filter(patient => !patient.archived && (patient.pathologies?.length ?? 0) > 0).length;

  /* the rows-per-page comes from Settings, so this list and the others page alike */
  const size = state.pageSize;
  const pages = Math.max(1, Math.ceil(visiblePatients.length / size));
  const page = Math.min(Math.max(1, state.patientPage), pages);
  const start = (page - 1) * size;
  const shown = visiblePatients.slice(start, start + size);
  const query = state.patientQuery;
  const searching = query.trim().length > 0;
  const columns: ColumnDef<(typeof visiblePatients)[number], any>[] = [
    {
      id: "patient",
      header: "Patient",
      accessorFn: (patient) => patient.name,
      size: 240,
      cell: ({ row }) => {
        const patient = row.original;
        return (
          <button type="button" onClick={() => dispatch({ type: "record", id: patient.id })} className="clinical-touch flex min-h-[44px] items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <PatientAvatar patient={patient} size={34} />
            <span className="font-semibold text-[#172b4d]">{patient.name}</span>
          </button>
        );
      },
    },
    { id: "mrn", header: "N° de dossier", accessorFn: (patient) => patient.mrn, size: 180 },
    { id: "appointment", header: "Prochain rendez-vous", accessorFn: (patient) => nextAppointmentLabel(patient.id, state.scheduleBookings), size: 220, cell: ({ getValue }) => <span className="text-[#46566a]">{getValue<string>()}</span> },
    { id: "status", header: "Statut", accessorFn: (patient) => patient.archived ? "Archivé" : "Actif", size: 120 },
    {
      id: "actions",
      header: "Action",
      enableSorting: false,
      size: 125,
      cell: ({ row }) => <button type="button" onClick={() => dispatch({ type: "record", id: row.original.id })} aria-label={`Ouvrir le dossier de ${row.original.name}`} className="clinical-touch min-h-[40px] rounded-full bg-accent px-3 text-meta font-semibold text-navy hover:bg-[#e3eaf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Ouvrir le dossier</button>,
    },
  ];

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section role="region" aria-label="Contenu des patients" tabIndex={0} className="scroll-thin flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary rounded-surface bg-white px-[22px] py-[20px]">
        <div className="flex min-w-0 items-start gap-[12px]">
          <span aria-hidden="true" className="grid size-[40px] shrink-0 place-items-center rounded-[10px] bg-primary-soft text-primary">
            <Users className="size-[20px]" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-[17px] font-medium leading-none tracking-[-0.004em] text-[#050616]">Mes patients</h1>
            <p className="mt-[6px] font-text text-meta leading-[1.4] text-muted-foreground">Dossiers, antécédents et prochains rendez-vous du cabinet.</p>
          </div>
        </div>

        <div className="mt-[16px] grid grid-cols-1 gap-[12px] sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Patients actifs", value: activeCount, icon: Users, tile: "bg-primary-soft text-primary" },
            { label: "Suivis en cours", value: followUpCount, icon: UserCheck, tile: "bg-success-soft text-success-ink" },
            { label: "Antécédents suivis", value: historyCount, icon: FileText, tile: "bg-warning-soft text-warning-ink" },
            { label: "Dossiers archivés", value: archivedCount, icon: Archive, tile: "bg-window text-ink-muted" },
          ].map(({ label, value, icon: Icon, tile }) => (
            <div key={label} className="flex min-w-0 items-center gap-[12px] rounded-card border border-[#eef1f4] bg-white px-[16px] py-[14px]">
              <span aria-hidden="true" className={`grid size-[36px] shrink-0 place-items-center rounded-tile ${tile}`}>
                <Icon className="size-[18px]" strokeWidth={1.75} />
              </span>
              <span className="min-w-0">
                <span className="block font-display text-[20px] font-semibold leading-none tracking-[-0.01em] tabular-nums text-navy">{value}</span>
                <span className="mt-[6px] block font-text text-meta leading-[1.3] text-muted-foreground">{label}</span>
              </span>
            </div>
          ))}
        </div>

        {!mayRegister && <p className="mt-1 text-meta leading-[1.4] text-muted-foreground">Votre profil ne permet pas de créer un dossier patient.</p>}

        <div className="mt-[16px] flex min-w-0 flex-col gap-[10px]" aria-label="Recherche et statut des dossiers">
          <div className="flex min-w-0 flex-wrap items-center gap-[8px]">
            <div className="flex w-fit max-w-full flex-wrap gap-[8px]" role="group" aria-label="Statut des dossiers">
              <Button type="button" variant="outline" size={null} aria-pressed={!showArchived} onClick={() => { setShowArchived(false); dispatch({ type: "patientPage", page: 1 }); }} className={`clinical-touch min-h-[40px] rounded-tile border px-[12px] text-label font-semibold ${!showArchived ? "border-primary bg-primary-soft text-primary" : "border-transparent bg-white text-ink-muted hover:bg-[#f7f9fb]"}`}>Actifs <span className="ml-[6px] tabular-nums opacity-70">{activeCount}</span></Button>
              <Button type="button" variant="outline" size={null} aria-pressed={showArchived} onClick={() => { setShowArchived(true); dispatch({ type: "patientPage", page: 1 }); }} className={`clinical-touch min-h-[40px] rounded-tile border px-[12px] text-label font-semibold ${showArchived ? "border-primary bg-primary-soft text-primary" : "border-transparent bg-white text-ink-muted hover:bg-[#f7f9fb]"}`}>ArchivÃ©s <span className="ml-[6px] tabular-nums opacity-70">{archivedCount}</span></Button>
            </div>
            <Button
              variant={null}
              size={null}
              type="button"
              disabled={!mayRegister}
              aria-label={
                mayRegister
                  ? "Ajouter le patient — créer un dossier patient"
                  : "Ajouter le patient — vous ne disposez pas de l’autorisation de créer un dossier patient"
              }
              onClick={() =>
                mayRegister
                  ? dispatch({ type: "patientDialog", open: true })
                  : dispatch({
                      type: "toast",
                      text: "Vous ne disposez pas de l’autorisation de créer un dossier patient.",
                    })
              }
              className={`${PILL_BASE} ml-auto flex min-h-[40px] items-center gap-[5px] px-[14px] py-[7px] text-label ${
                mayRegister ? PILL_PRIMARY_ON : PILL_PRIMARY_OFF
              }`}
            >
              <Plus aria-hidden="true" className="size-[14px] shrink-0" strokeWidth={1.75} />
              Ajouter le patient
            </Button>
          </div>
          <div className="min-w-0">
            <SearchField
              value={query}
              onChange={(value) => dispatch({ type: "patientQuery", query: value })}
              label="Rechercher des patients"
              placeholder="Nom ou numéro de dossier"
              clearLabel="Effacer la recherche de patients"
              touchFriendly
              width="w-full sm:w-[360px]"
              summary={searching ? `${visiblePatients.length} résultat${visiblePatients.length === 1 ? "" : "s"} sur ${visibleTotal} patients pour « ${query.trim()} »` : `${visibleTotal} dossier${visibleTotal === 1 ? "" : "s"} ${showArchived ? (visibleTotal === 1 ? "archivé" : "archivés") : (visibleTotal === 1 ? "actif" : "actifs")}`}
            />
          </div>
        </div>

        {/* rows */}
        <div className="mt-[12px] min-w-0">
          {shown.length === 0 ? (
            <EmptyState kind={searching ? "search" : "empty"} title={searching ? "Aucun patient trouvé" : showArchived ? "Aucun dossier archivé" : "Aucun patient à afficher"} description={searching ? <>Aucun patient ne correspond à « {query.trim()} ». La recherche porte sur les noms et les numéros de dossier.</> : "Les dossiers patients apparaîtront ici."} action={searching ? { label: "Effacer la recherche", onClick: () => dispatch({ type: "patientQuery", query: "" }) } : undefined} />
          ) : (
            <>
            <div className="hidden md:block">
              <DataTable columns={columns} data={visiblePatients} pageSize={size} label="Dossiers patients" resetKey={`${showArchived}:${query}`} rowKey={(patient) => patient.id} />
            </div>
            <ul className="grid grid-cols-1 gap-[8px] md:hidden">
              {shown.map((patient) => {
                return (
                  <m.li key={patient.id} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.14, ease: "easeOut" }}>
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({ type: "record", id: patient.id })
                      }
                      className="clinical-touch flex min-h-[44px] w-full min-w-0 cursor-pointer items-center gap-[10px] rounded-[9px] bg-[#f7f9fb] px-[12px] py-[11px] text-left transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.997]"
                    >
                      <span className="sr-only">Ouvrir le dossier patient de </span>
                      <PatientAvatar patient={patient} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className="block break-words font-text text-label font-semibold leading-[1.35] tracking-[-0.02em] text-[#050515]">{patient.name}</span>
                        <span className="mt-[4px] block break-words font-text text-meta leading-[1.4] tracking-[-0.02em] text-muted-foreground">{patient.mrn}</span>
                        <span className="mt-[4px] block break-words font-text text-meta leading-[1.4] tracking-[-0.02em] text-muted-foreground">
                          {patientAgeLabel(patient)}{can("schedule.view") && <> · prochain rendez-vous {nextAppointmentLabel(patient.id, state.scheduleBookings)}</>}
                        </span>
                        {patient.archived ? <Badge variant="outline" className="mt-[6px] inline-flex rounded-full border-0 bg-[#eef1f5] px-[8px] py-[4px] text-meta text-[#3f4652]">Archivé</Badge> : patient.practiceRelationship && <Badge variant="outline" className="mt-[6px] inline-flex rounded-full border-0 bg-[#e6eff9] px-[8px] py-[4px] text-meta text-navy">{patient.practiceRelationship === "new" ? "Nouveau" : "Déjà suivi"}</Badge>}
                      </span>
                    </button>
                  </m.li>
                );
              })}
            </ul>
            </>
          )}

          {/* pagination */}
        </div>

        {visiblePatients.length > 0 && (
          <div className="mt-[12px] md:hidden">
            <Pagination
              page={page}
              pages={pages}
              onChange={(next) => dispatch({ type: "patientPage", page: next })}
              label="Pagination des patients"
              touchFriendly
              summary={`Affichage de ${start + 1} à ${Math.min(start + size, visiblePatients.length)} sur ${visiblePatients.length}${
                searching ? ` · filtrés parmi ${visibleTotal}` : ""
              }`}
            />
          </div>
        )}

      </section>
    </div>
  );
}
