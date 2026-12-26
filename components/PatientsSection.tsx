"use client";
import { EmptyState } from "./EmptyState";
import { nextAppointmentLabel } from "@/lib/record-appointment";
import { patientAgeLabel } from "@/lib/patient-age";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Archive, Baby, CircleCheck, Plus, RefreshCw, Users } from "lucide-react";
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
import { FolderTabs } from "./ui/folder-tabs";
import { PageHeader } from "./ui/page-header";
import { StatCard } from "./ui/stat-card";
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

  /* Les quatre chiffres de la référence (total, actifs, mineurs, inactifs) sont dérivés du
     registre réel : aucun champ de date de création n'existe ici, donc pas de « nouveaux ». */
  const activeCount = state.patients.filter(patient => !patient.archived).length;
  const archivedCount = state.patients.filter(patient => patient.archived).length;
  const minorCount = state.patients.filter(patient => !patient.archived && patient.age < 18).length;
  const totalCount = state.patients.length;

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
      size: 220,
      cell: ({ row }) => {
        const patient = row.original;
        const age = patientAgeLabel(patient);
        const sexe = patient.sex === "F" ? "Femme" : patient.sex === "M" ? "Homme" : null;
        return (
          <button
            type="button"
            onClick={() => dispatch({ type: "record", id: patient.id })}
            aria-label={`Ouvrir le dossier de ${patient.name}`}
            className="clinical-touch flex min-h-[44px] min-w-0 items-center gap-[12px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <PatientAvatar patient={patient} size={32} />
            <span className="min-w-0">
              <span className="block truncate font-text text-[13.5px] font-bold leading-[1.2] text-ink-strong">{patient.name}</span>
              <span className="mt-[2px] block truncate font-text text-[10.5px] leading-[1.375] text-ink-muted">
                <span className="font-mono">{patient.mrn}</span>
                {age ? ` · ${age}` : ""}
                {sexe ? ` · ${sexe}` : ""}
              </span>
            </span>
          </button>
        );
      },
    },
    {
      id: "status",
      header: "Statut",
      accessorFn: (patient) => (patient.archived ? "Archivé" : "Actif"),
      size: 100,
      cell: ({ row }) => (
        <span
          className={`inline-flex items-center rounded-full px-[8px] py-[3px] font-text text-[10.5px] font-bold leading-none ${
            row.original.archived ? "bg-status-neutral text-status-neutral-ink" : "bg-success-soft text-success-ink"
          }`}
        >
          {row.original.archived ? "Archivé" : "Actif"}
        </span>
      ),
    },
    {
      id: "phone",
      header: "Téléphone",
      accessorFn: (patient) => patient.phone ?? "",
      size: 110,
      cell: ({ row }) => <span className="font-mono text-[11.5px] text-ink-muted">{row.original.phone ?? "—"}</span>,
    },
    {
      id: "born",
      header: "Naissance",
      accessorFn: (patient) => patient.born ?? "",
      size: 100,
      cell: ({ row }) => (
        <span className="font-text text-[11.5px] text-text-secondary">
          {row.original.born ? new Date(`${row.original.born}T00:00:00`).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—"}
        </span>
      ),
    },
    {
      id: "appointment",
      header: "Prochain rendez-vous",
      accessorFn: (patient) => nextAppointmentLabel(patient.id, state.scheduleBookings),
      size: 140,
      cell: ({ getValue }) => <span className="font-text text-[11.5px] text-ink-muted">{getValue<string>()}</span>,
    },
  ];

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section role="region" aria-label="Contenu des patients" tabIndex={0} className="scroll-thin flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto rounded-surface border border-line-soft bg-white px-[16px] py-[12px] shadow-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary">
        <PageHeader
          icon={<Users className="size-[18px]" strokeWidth={1.75} />}
          title="Patients"
          subtitle="Dossiers, antécédents et prochains rendez-vous du cabinet."
        />

        <div className="mt-[12px] grid shrink-0 grid-cols-2 gap-[12px] lg:grid-cols-4">
          <StatCard label="Total" value={totalCount} sub={`Page ${page}/${pages}`} tone="text-primary" icon={<Users className="size-[15px]" strokeWidth={1.75} />} />
          <StatCard label="Actifs" value={activeCount} sub="sur ce registre" tone="text-success-ink" icon={<CircleCheck className="size-[15px]" strokeWidth={1.75} />} />
          <StatCard label="Mineurs" value={minorCount} sub={minorCount > 0 ? "accord parental requis" : "< 18 ans"} tone="text-warning-ink" warning={minorCount > 0} icon={<Baby className="size-[15px]" strokeWidth={1.75} />} />
          <StatCard label="Inactifs" value={archivedCount} sub={`${archivedCount} archivé${archivedCount === 1 ? "" : "s"}`} tone="text-ink-muted" muted icon={<Archive className="size-[15px]" strokeWidth={1.75} />} />
        </div>

        <div className="mt-[12px] min-w-0">
          <FolderTabs
            label="Statut des dossiers"
            items={[
              { id: "actifs", label: "Actifs", count: activeCount, active: !showArchived, onSelect: () => { setShowArchived(false); dispatch({ type: "patientPage", page: 1 }); } },
              { id: "archives", label: "Archivés", count: archivedCount, active: showArchived, onSelect: () => { setShowArchived(true); dispatch({ type: "patientPage", page: 1 }); } },
            ]}
          />
        </div>

        {!mayRegister && <p className="mt-1 text-meta leading-[1.4] text-muted-foreground">Votre profil ne permet pas de créer un dossier patient.</p>}

        <div className="mt-[12px] flex min-w-0 flex-wrap items-center gap-[8px]" aria-label="Recherche et actions sur les dossiers">
          <div className="min-w-0 flex-1 sm:max-w-[300px]">
            <SearchField
              value={query}
              onChange={(value) => dispatch({ type: "patientQuery", query: value })}
              label="Rechercher des patients"
              placeholder="Rechercher un patient…"
              clearLabel="Effacer la recherche de patients"
              touchFriendly
              width="w-full"
              summary={searching ? `${visiblePatients.length} résultat${visiblePatients.length === 1 ? "" : "s"} sur ${visibleTotal} patients pour « ${query.trim()} »` : `${visibleTotal} dossier${visibleTotal === 1 ? "" : "s"} ${showArchived ? (visibleTotal === 1 ? "archivé" : "archivés") : (visibleTotal === 1 ? "actif" : "actifs")}`}
            />
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-[8px]">
            <Button
              type="button"
              variant="outline"
              size={null}
              onClick={() => dispatch({ type: "patientQuery", query: "" })}
              className="clinical-touch flex min-h-[40px] items-center gap-[4px] rounded-field border border-line bg-white px-[12px] text-meta font-semibold text-text-secondary hover:bg-surface-hover"
            >
              <RefreshCw aria-hidden="true" className="size-[11px]" strokeWidth={2} />
              Rafraîchir
            </Button>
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
              className={`${PILL_BASE} flex min-h-[40px] items-center gap-[4px] rounded-field px-[12px] py-[6px] text-meta ${
                mayRegister ? PILL_PRIMARY_ON : PILL_PRIMARY_OFF
              }`}
            >
              <Plus aria-hidden="true" className="size-[14px] shrink-0" strokeWidth={2} />
              Nouveau patient
            </Button>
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
