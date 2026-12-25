"use client";
import { EmptyState } from "./EmptyState";
import { nextAppointmentLabel } from "@/lib/record-appointment";
import { patientAgeLabel } from "@/lib/patient-age";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";


/* "My patients": the doctor's panel, with search, paging and the add-patient entry point. */
import { useDashboard } from "@/lib/dashboard-context";
import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "./DataTable";
import { PatientAvatar } from "./PatientAvatar";
import { Pagination } from "./Pagination";
import { SearchField } from "./SearchField";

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
          <button type="button" onClick={() => dispatch({ type: "record", id: patient.id })} className="clinical-touch flex min-h-[44px] items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">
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
      cell: ({ row }) => <button type="button" onClick={() => dispatch({ type: "record", id: row.original.id })} aria-label={`Ouvrir le dossier de ${row.original.name}`} className="clinical-touch min-h-[40px] rounded-full bg-[#eef2f7] px-3 text-[12px] font-semibold text-[#232c44] hover:bg-[#e3eaf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">Ouvrir le dossier</button>,
    },
  ];

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section role="region" aria-label="Contenu des patients" tabIndex={0} className="scroll-thin flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#232c44] rounded-[12px] bg-white px-[22px] py-[20px]">
        <div className="flex flex-wrap items-center gap-[8px]">
          <h1 className="font-display text-[17px] font-medium leading-none tracking-[-0.004em] text-[#050616]">
            Mes patients
          </h1>
          <div className="ml-auto flex items-center gap-[8px]">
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
              className={`clinical-touch flex min-h-[40px] items-center gap-[5px] rounded-full px-[14px] py-[7px] font-text text-[13px] font-semibold leading-none transition-[filter,transform] focus-visible:outline-2 focus-visible:outline-offset-2 ${
                mayRegister
                  ? "cursor-pointer bg-navy text-[#f5fdff] hover:brightness-125 active:scale-[0.99] focus-visible:outline-[#0b1020]"
                  : "cursor-default bg-[#eef1f5] text-[#5c6571] focus-visible:outline-[#232c44]"
              }`}
            >
              <Plus aria-hidden="true" className="size-[14px] shrink-0" strokeWidth={1.75} />
              Ajouter le patient
            </Button>
          </div>
        </div>

        {!mayRegister && <p className="mt-1 text-[12px] leading-[1.4] text-[#5c6571]">Votre profil ne permet pas de créer un dossier patient.</p>}

        <div className="mt-3 flex min-w-0 flex-col gap-[8px] sm:flex-row sm:flex-wrap sm:items-center" aria-label="Recherche et statut des dossiers">
          <div className="flex w-fit max-w-full flex-wrap gap-2" role="group" aria-label="Statut des dossiers"><Button type="button" variant="outline" size={null} aria-pressed={!showArchived} onClick={() => { setShowArchived(false); dispatch({ type: "patientPage", page: 1 }); }} className={`clinical-touch min-h-[40px] rounded-full px-4 ${!showArchived ? "bg-navy text-white" : "bg-white text-[#232c44]"}`}>Actifs</Button><Button type="button" variant="outline" size={null} aria-pressed={showArchived} onClick={() => { setShowArchived(true); dispatch({ type: "patientPage", page: 1 }); }} className={`clinical-touch min-h-[40px] rounded-full px-4 ${showArchived ? "bg-navy text-white" : "bg-white text-[#232c44]"}`}>Archivés</Button></div>
          <div className="min-w-0 sm:ml-auto sm:max-w-full">
            <SearchField
              value={query}
              onChange={(value) => dispatch({ type: "patientQuery", query: value })}
              label="Rechercher des patients"
              placeholder="Nom ou numéro de dossier"
              clearLabel="Effacer la recherche de patients"
              touchFriendly
              width="w-full sm:w-[300px]"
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
                  <motion.li key={patient.id} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.14, ease: "easeOut" }}>
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({ type: "record", id: patient.id })
                      }
                      className="clinical-touch flex min-h-[44px] w-full min-w-0 cursor-pointer items-center gap-[10px] rounded-[9px] bg-[#f7f9fb] px-[12px] py-[11px] text-left transition-colors hover:bg-[#eef2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] active:scale-[0.997]"
                    >
                      <span className="sr-only">Ouvrir le dossier patient de </span>
                      <PatientAvatar patient={patient} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className="block break-words font-text text-[13px] font-semibold leading-[1.35] tracking-[-0.02em] text-[#050515]">{patient.name}</span>
                        <span className="mt-[4px] block break-words font-text text-[12px] leading-[1.4] tracking-[-0.02em] text-[#5c6571]">{patient.mrn}</span>
                        <span className="mt-[4px] block break-words font-text text-[12px] leading-[1.4] tracking-[-0.02em] text-[#5c6571]">
                          {patientAgeLabel(patient)}{can("schedule.view") && <> · prochain rendez-vous {nextAppointmentLabel(patient.id, state.scheduleBookings)}</>}
                        </span>
                        {patient.archived ? <Badge variant="outline" className="mt-[6px] inline-flex rounded-full border-0 bg-[#eef1f5] px-[8px] py-[4px] text-[12px] text-[#3f4652]">Archivé</Badge> : patient.practiceRelationship && <Badge variant="outline" className="mt-[6px] inline-flex rounded-full border-0 bg-[#e6eff9] px-[8px] py-[4px] text-[12px] text-[#232c44]">{patient.practiceRelationship === "new" ? "Nouveau" : "Déjà suivi"}</Badge>}
                      </span>
                    </button>
                  </motion.li>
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
