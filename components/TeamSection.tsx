"use client";
import { EmptyState } from "./EmptyState";
import { Tooltip } from "./Tooltip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MEMBER_STATUS_TONE, STATUS_TONE_CLASS } from "@/lib/ui-status";
import { SearchSelect } from "./SearchSelect";
import { ArrowLeft, Printer, Plus, ShieldCheck } from "lucide-react";
import { motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";

/* Gestion des médecins et des infirmiers du cabinet.
   La vue suit le modèle « liste + panneau de détail » des autres sections : la liste porte les
   membres filtrés, le panneau affiche le membre sélectionné — coordonnées, statut du jour,
   autorisations et actions de gestion. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { memberDisplayName, memberFullName } from "@/lib/member-display";
import { useDashboard } from "@/lib/dashboard-context";
import type { MemberRoleFilter } from "@/lib/dashboard-context";
import {
  MEMBER_STATUS_LABEL,
  hoursLabel,
  PERMISSION_GROUPS,
  PERMISSIONS,
  permissionsOf,
} from "@/lib/mock-data";
import type { Member, MemberRole, MemberStatus } from "@/lib/mock-data";
import { EditMemberDialog } from "./EditMemberDialog";
import { MemberAvatar } from "./MemberAvatar";
import { TRACK, TRACK_ITEM, TRACK_OFF, TRACK_ON } from "./form";
import { Pagination } from "./Pagination";
import { SearchField } from "./SearchField";

const ROLE: Record<MemberRole, { label: string }> = {
  doctor: { label: "Médecin" },
  nurse: { label: "Infirmier" },
};

const STATUS: Record<
  MemberStatus,
  { label: string; className: string; hint: string; note: string }
> = {
  "on-shift": {
    label: MEMBER_STATUS_LABEL["on-shift"],
    className: STATUS_TONE_CLASS[MEMBER_STATUS_TONE["on-shift"]],
    hint: "Présent·e au cabinet aujourd’hui, joignable sur la ligne interne",
    note: "présents au cabinet",
  },
  off: {
    label: MEMBER_STATUS_LABEL.off,
    className: STATUS_TONE_CLASS[MEMBER_STATUS_TONE.off],
    hint: "Absent du planning aujourd’hui",
    note: "hors planning aujourd’hui",
  },
  leave: {
    label: MEMBER_STATUS_LABEL.leave,
    className: STATUS_TONE_CLASS[MEMBER_STATUS_TONE.leave],
    hint: "Absent·e — orientez ses patients vers l’accueil",
    note: "orienter vers l’accueil",
  },
};

const STATUSES: MemberStatus[] = ["on-shift", "off", "leave"];

const FILTERS: { id: MemberRoleFilter; label: string }[] = [
  { id: "all", label: "Tout le monde" },
  { id: "doctor", label: "Médecins" },
  { id: "nurse", label: "Infirmiers" },
];

/** Les médecins sont présentés avec leur titre dans toute l’application. */
function displayName(member: Member, signedInId: string | null = null) {
  return memberDisplayName(member, signedInId);
}

/** Écran d’équipe : filtres par profil, aperçu du cabinet et fiche du membre sélectionné. */
export function TeamSection() {
  const { state, dispatch, can } = useDashboard();
  const reduceMotion = useSafeReducedMotion();
  const [printReady, setPrintReady] = useState(false);
  const printDate = useRef<HTMLSpanElement>(null);
  const detailBack = useRef<HTMLButtonElement>(null);
  const lastSelected = useRef<string | null>(null);
  useEffect(() => { setPrintReady(true); }, []);
  const [query, setQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [sort, setSort] = useState<"name" | "role" | "status">("name");
  const [showArchived, setShowArchived] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  /* L’ajout de membres et la gestion des autorisations sont réservés au responsable. */
  const mayManage = can("team.manage");
  /** le membre dont la fiche est ouverte dans le panneau de droite */
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const signedInId = state.signedInId;

  const roster = state.members.filter((m) => !m.archived);
  const pool = state.members.filter((m) => Boolean(m.archived) === showArchived);
  const normalize = (value: string) => value.toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const members = pool.filter((m) => (state.memberRole === "all" || m.role === state.memberRole) && normalize(`${m.name} ${m.unit} ${m.email}`).includes(normalize(query))).sort((a, b) => sort === "role" ? a.role.localeCompare(b.role) || a.name.localeCompare(b.name, "fr") : sort === "status" ? MEMBER_STATUS_LABEL[a.status].localeCompare(MEMBER_STATUS_LABEL[b.status], "fr") || a.name.localeCompare(b.name, "fr") : a.name.localeCompare(b.name, "fr"));
  const filterCount = (role: MemberRoleFilter) => role === "all" ? pool.length : pool.filter((member) => member.role === role).length;

  const selected = state.members.find((m) => m.id === selectedId) ?? null;
  const pages = Math.max(1, Math.ceil(members.length / state.pageSize));
  const page = Math.min(currentPage, pages);
  const start = (page - 1) * state.pageSize;
  const shown = members.slice(start, start + state.pageSize);
  const openPermissions = (member: Member) => {
    if (mayManage && !member.archived) {

      dispatch({ type: "permissionsDialog", id: member.id });
      return;
    }
    dispatch({
      type: "toast",
      text: "Seul le responsable peut gérer les autorisations — votre rôle permet de consulter l’équipe",
    });
  };

  const select = (member: Member) => {
    lastSelected.current = member.id;
    setSelectedId(member.id);
    setConfirmId(null);
    requestAnimationFrame(() => detailBack.current?.focus());
  };

  /* les autorisations effectives du membre de la fiche, lues une seule fois */
  const allowedOf = selected ? permissionsOf(selected) : [];

  const printRoster = () => {
    if (printDate.current) printDate.current.textContent = new Date().toLocaleString("fr-FR");
    window.print();
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      {printReady && createPortal(
        <article className="print-sheet team-print-sheet" aria-label="Liste imprimable des membres actifs">
          <h1>Équipe du cabinet</h1>
          <p>Édité le <span ref={printDate} /> · Membres actifs · {roster.length} membre{roster.length !== 1 ? "s" : ""}</p>
          <table>
            <thead><tr>{["Nom", "Profil", "Spécialité / service", "Rattachement", "Statut", "Salle de consultation", "Disponibilités", "Téléphone"].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{roster.map(member => <tr key={member.id}>
              <td>{displayName(member, signedInId)}</td><td>{ROLE[member.role].label}</td><td>{member.unit}</td>
              <td>{member.replacementForDoctorId ? state.members.find(item => item.id === member.replacementForDoctorId)?.name ?? "Médecin archivé" : "—"}</td><td>{MEMBER_STATUS_LABEL[member.status]}</td><td>{state.rooms[member.id] || "—"}</td>
              <td>{member.role === "doctor" ? hoursLabel((state.doctorAvailability[member.id] ?? { days: state.hours.days }).days) : "—"}</td><td>{member.phone || "—"}</td>
            </tr>)}</tbody>
          </table>
          {roster.length === 0 && <p>Aucun membre actif.</p>}
        </article>, document.body
      )}
      {editId && state.members.find(m => m.id === editId) && <EditMemberDialog key={editId} member={state.members.find(m => m.id === editId)!} onClose={() => setEditId(null)} />}
      <section role="region" aria-label="Contenu de l’équipe" tabIndex={0} className="scroll-thin flex min-h-0 flex-1 flex-col overflow-y-auto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#232c44] rounded-[12px] bg-white px-[22px] py-[20px]">
        <div className="flex flex-wrap items-center gap-[8px]">
          <h1 className="font-display text-[17px] font-medium leading-none tracking-[-0.004em] text-[#050616]">
            Équipe
          </h1>

          <div className="ml-auto flex max-w-full flex-wrap items-center gap-[8px]">
            <Button type="button" variant="secondary" size={null} onClick={printRoster} className="clinical-touch min-h-[40px] rounded-full bg-[#f1f4f8] px-3 py-2 text-[13px] font-semibold"><Printer aria-hidden="true" className="size-[12px]" strokeWidth={1.75} />Imprimer l’équipe</Button>
            <Tooltip className="inline-flex"><Button
              size={null}
              type="button"
              disabled={!mayManage}
              title={
                mayManage
                  ? "Ajouter un membre et définir son profil"
                  : "Seul le médecin responsable peut ajouter des membres"
              }
              onClick={() =>
                mayManage
                  ? dispatch({ type: "memberDialog", open: true })
                  : dispatch({
                      type: "toast",
                      text: "Seul le responsable peut recruter — votre rôle permet de consulter l’équipe",
                    })
              }
              className={`clinical-touch flex min-h-[40px] items-center gap-[5px] rounded-full px-[14px] py-[7px] font-text text-[13px] font-semibold leading-none transition-[filter,transform] focus-visible:outline-2 focus-visible:outline-offset-2 ${mayManage
                ? "cursor-pointer bg-navy text-[#f5fdff] hover:brightness-125 active:scale-[0.99] focus-visible:outline-[#0b1020]"
                : "cursor-default bg-[#eef1f5] text-[#5c6571] focus-visible:outline-[#232c44]"
              }`}
            >
              <Plus aria-hidden="true" className="size-[14px] shrink-0" strokeWidth={1.75} />
              Ajouter membre
            </Button></Tooltip>
          </div>
        </div>

        {!selected && <>
        <p className="mt-[8px] font-text text-[13px] leading-[1.5] tracking-[-0.01em] text-[#59626e]">
          Consultez les membres du cabinet, leur statut et leurs autorisations. Les modifications sont conservées uniquement pendant cette session.
        </p>
        {!mayManage && <p className="mt-[4px] font-text text-[12px] leading-[1.4] text-[#5c6571]">L’ajout et la gestion des membres nécessitent l’autorisation de gestion de l’équipe.</p>}

        <div
          role="group"
          aria-label="Filtrer par rôle"
          className="mt-[14px] flex w-fit max-w-full flex-wrap gap-[2px] rounded-full bg-[#eef1f5] p-[3px]"
        >
          {FILTERS.map((filter) => {
            const active = state.memberRole === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  (setCurrentPage(1), dispatch({ type: "memberRole", role: filter.id }))
                }
                className={`clinical-touch flex min-h-[40px] cursor-pointer items-center gap-[5px] rounded-full px-[11px] font-text text-[13px] font-semibold leading-none tracking-[-0.02em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${active
                  ? "bg-navy text-[#e6eff9]"
                  : "text-[#59626e] hover:bg-white/70 hover:text-[#2c3037]"
                }`}
              >
                {filter.label}
                <span
                  className={`font-text text-[12px] font-medium leading-none ${active ? "text-[#cfdcf0]" : "text-[#5c6571]"}`}
                >
                  {filterCount(filter.id)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <SearchField label="Rechercher un membre" placeholder="Rechercher un membre…" value={query} onChange={value => {setQuery(value); setCurrentPage(1);}} clearLabel="Effacer la recherche de membres" width="w-full sm:w-[240px]" touchFriendly summary={query.trim() ? `${members.length} résultat${members.length === 1 ? "" : "s"}` : undefined} />
          <div className="flex items-center gap-[6px] text-[13px] text-[#59626e]">
            <span>Trier par</span>
            <SearchSelect searchable={false} aria-label="Trier les membres" value={sort} onChange={event => { setSort(event.target.value as typeof sort); setCurrentPage(1); }} className="min-w-[120px] bg-[#f7f9fb]"><option value="name">Nom</option><option value="role">Profil</option><option value="status">Statut</option></SearchSelect>
          </div>
          {mayManage && <Button variant="secondary" size={null} type="button" aria-pressed={showArchived} onClick={() => { setShowArchived(!showArchived); setCurrentPage(1); setSelectedId(null); setConfirmId(null); }} className="clinical-touch min-h-[40px] rounded-full bg-[#eef1f5] px-3 py-2 text-[13px] font-semibold">{showArchived ? "Voir les membres actifs" : `Archives (${state.members.filter(m => m.archived).length})`}</Button>}
        </div>

        <div className="mt-[12px] min-w-0">
          {members.length === 0 ? (
            <EmptyState kind="search" title="Aucun membre trouvé" description="Aucun membre ne correspond aux filtres." />
          ) : (
            <ul className="grid grid-cols-1 gap-[8px] md:grid-cols-2">
              {shown.map((member) => {
                const status = STATUS[member.status];
                const allowed = permissionsOf(member);
                return <motion.li key={member.id} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.14 }} className="flex min-w-0 items-center gap-[6px] rounded-[9px] bg-[#f7f9fb] px-[12px] py-[10px] transition-colors hover:bg-[#eef2f7]">
                  <button type="button" onClick={() => select(member)} data-member-id={member.id} className="clinical-touch flex min-h-[44px] min-w-0 flex-1 items-center gap-[10px] rounded-[6px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">
                    <MemberAvatar member={member} size={36} />
                    <span className="min-w-0 flex-1"><span className="block break-words font-text text-[13px] font-semibold leading-[1.35] text-[#050515]">{displayName(member, signedInId)}</span><span className="mt-[3px] block break-words font-text text-[12px] leading-[1.4] text-[#5c6571]">{ROLE[member.role].label} · {member.unit}{member.replacementForDoctorId ? ` · remplaçant de ${state.members.find(item => item.id === member.replacementForDoctorId)?.name ?? "médecin archivé"}` : ""}</span>
                    <Badge variant="outline" className={`mt-[6px] inline-flex border-0 rounded-full px-[8px] py-[4px] font-text text-[12px] font-semibold ${member.archived ? "bg-[#e6eaf0] text-[#3f4652]" : status.className}`}>{member.archived ? "Archivé" : status.label}</Badge></span>
                  </button>
                  {mayManage && !member.archived && <Tooltip label="Gérer les autorisations"><button type="button" aria-label={`${allowed.length} autorisations de ${memberFullName(member, signedInId)}`} onClick={() => openPermissions(member)} className="clinical-touch header-icon-action flex size-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full text-[#5c6571] hover:bg-white focus-visible:outline-2 focus-visible:outline-[#232c44]"><ShieldCheck aria-hidden="true" className="size-[17px]" strokeWidth={1.75} /></button></Tooltip>}
                </motion.li>;
              })}
            </ul>
          )}
        </div>
        {members.length > 0 && <div className="mt-[12px]"><Pagination page={page} pages={pages} onChange={setCurrentPage} label="Pagination de l’équipe" touchFriendly summary={`Affichage de ${start + 1} à ${Math.min(start + state.pageSize, members.length)} sur ${members.length}`} /></div>}
        </>}

        {selected && (
          <aside
            aria-label="Fiche du membre sélectionné"
            className="mt-[14px] min-w-0 rounded-[10px] border border-[#e9edf3] bg-white p-[14px]"
          >
            {selected ? (
              <div key={selected.id} className="mx-auto max-w-[760px]">
                <Button type="button" variant="secondary" size={null} ref={detailBack} onClick={() => { setSelectedId(null); setConfirmId(null); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-member-id="${lastSelected.current}"]`)?.focus()); }} className="clinical-touch min-h-[40px] mb-[14px] rounded-full bg-[#f1f4f8] px-[12px] py-[7px] font-text text-[13px] font-semibold text-[#232c44] hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-[#232c44]"><ArrowLeft aria-hidden="true" className="size-[12px]" strokeWidth={1.75} />Retour à l’équipe</Button>
                <div className="flex items-center gap-[10px]">
                  <MemberAvatar
                    member={selected}
                    size={44}
                    className="bg-[#f7f9fb]"
                  />
                  <div className="min-w-0">
                    <p className="break-words font-display text-[15px] font-medium leading-[1.3] tracking-[-0.004em] text-[#050616]">
                      {displayName(selected, signedInId)}
                    </p>
                    <p className="mt-[5px] break-words font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#59626e]">
                      {ROLE[selected.role].label} · {selected.unit} · depuis {selected.since}
                    </p>
                  </div>
                </div>

                {selected.principal && (
                  <p className="mt-[9px] rounded-[7px] bg-[#eef1f5] px-[8px] py-[7px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c626b]">
                    Médecin responsable : toutes les fonctions du cabinet sont les siennes, par son poste et non par une case à cocher.
                  </p>
                )}

                <p className="mt-[12px] font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]">
                  Coordonnées
                </p>
                <div className="mt-[7px] flex flex-col gap-[5px]">
                  <a
                    href={`mailto:${selected.email}`}
                    className="clinical-touch block min-h-[40px] py-[9px] break-all font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#232c44] underline decoration-[#c9d1dc] underline-offset-2 transition-colors hover:decoration-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                  >
                    {selected.email}
                  </a>
                  <a
                    href={`tel:${selected.phone.replace(/\s/g, "")}`}
                    className="clinical-touch block min-h-[40px] py-[9px] break-all font-text text-[13px] leading-[1.4] tabular-nums tracking-[-0.01em] text-[#232c44] underline decoration-[#c9d1dc] underline-offset-2 transition-colors hover:decoration-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                  >
                    {selected.phone}
                  </a>
                </div>

                <p className="mt-[13px] font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]">
                  Statut du jour
                </p>
                {mayManage && !selected.archived ? (
                  <div
                    role="radiogroup"
                    aria-label={`Statut de ${displayName(selected, signedInId)}`}
                    className={`${TRACK} clinical-touch mt-[7px]`}
                  >
                    {STATUSES.map((status) => {
                      const active = selected.status === status;
                      return (
                        <button
                          key={status}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          tabIndex={active ? 0 : -1}
                          onKeyDown={(event) => {
                            if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
                            event.preventDefault();
                            const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
                            const next = STATUSES[(STATUSES.indexOf(status) + step + STATUSES.length) % STATUSES.length];
                            dispatch({type:"memberStatus", id:selected.id, status:next});
                            event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[STATUSES.indexOf(next)]?.focus();
                          }}
                          onClick={() =>
                            dispatch({
                              type: "memberStatus",
                              id: selected.id,
                              status,
                            })
                          }
                          className={`${TRACK_ITEM} ${active ? TRACK_ON : TRACK_OFF}`}
                        >
                          {status === "off" ? "Absent" : MEMBER_STATUS_LABEL[status]}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-[7px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c6571]">
                    <span className={`mr-[5px] inline-block rounded-full px-[7px] py-[3px] font-text text-[12px] font-semibold leading-none ${STATUS[selected.status].className}`}>
                      {STATUS[selected.status].label}
                    </span>
                    {STATUS[selected.status].hint}
                  </p>
                )}

                <p className="mt-[13px] flex items-baseline gap-[6px] font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]">
                  Autorisations
                  <span className="font-text text-[12px] font-medium tabular-nums tracking-[-0.01em] text-[#5c6571]">
                    {allowedOf.length} sur {PERMISSIONS.length}
                  </span>
                </p>
                <div className="mt-[8px] flex flex-col gap-[6px]">
                  {PERMISSION_GROUPS.map((group) => {
                    const rows = PERMISSIONS.filter((p) => p.group === group);
                    const granted = rows.filter((p) =>
                      allowedOf.includes(p.id),
                    ).length;
                    const full = granted === rows.length;
                    return (
                      <div key={group}>
                        <div className="flex items-baseline justify-between gap-[6px]">
                          <span className="truncate font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c626b]">
                            {group}
                          </span>
                          <span className="shrink-0 font-text text-[12px] leading-none tabular-nums tracking-[-0.01em] text-[#5c6571]">
                            {granted}/{rows.length}
                          </span>
                        </div>
                        <div
                          aria-hidden="true"
                          className="mt-[4px] h-[3px] overflow-hidden rounded-full bg-[#eef1f5]"
                        >
                          <div
                            className={`h-full rounded-full ${full ? "bg-lime" : "bg-navy"}`}
                            style={{ width: `${(granted / rows.length) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {mayManage && !selected.archived ? (
                  <button
                    type="button"
                    onClick={() => openPermissions(selected)}
                    className="clinical-touch mt-[11px] min-h-[40px] w-full cursor-pointer rounded-full bg-[#f1f4f8] px-[12px] py-[7px] font-text text-[12px] font-semibold leading-none text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                  >
                    Gérer les autorisations
                  </button>
                ) : (
                  <p className="mt-[11px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c6571]">
                    {selected.principal
                      ? "Toutes les fonctions du cabinet lui appartiennent par son poste."
                      : "Les autorisations sont définies par le médecin responsable."}
                  </p>
                )}

                {selected.role === "doctor" && <p className="mt-2 font-text text-[13px] text-[#5c626b]">N° d’ordre : {selected.ordre || "Non renseigné"}</p>}
                {selected.role === "doctor" && selected.replacementForDoctorId && <p className="mt-2 rounded-lg bg-[#f7f9fb] p-3 text-[13px] leading-relaxed text-[#5c626b]">Médecin remplacé : {state.members.find(item => item.id === selected.replacementForDoctorId)?.name ?? "médecin archivé"}. Le rattachement ne modifie pas l’attribution clinique des consultations et ne donne aucun droit d’administration.</p>}
                {state.members.some(item => item.replacementForDoctorId === selected.id) && <p className="mt-2 rounded-lg bg-[#f7f9fb] p-3 text-[13px] leading-relaxed text-[#5c626b]">Médecins remplaçants rattachés : {state.members.filter(item => item.replacementForDoctorId === selected.id).map(item => `${item.name}${item.archived ? " (archivé)" : ""}`).join(", ")}.</p>}
                {selected.role === "doctor" && <div className="mt-3 rounded-lg bg-[#f7f9fb] p-3 text-[13px] leading-relaxed text-[#5c626b]"><strong>Disponibilités</strong><p>{hoursLabel((state.doctorAvailability[selected.id] ?? {days: state.hours.days}).days)}</p><p>{state.doctorAvailability[selected.id] ? "Horaires personnalisés" : "Horaires du cabinet"} · Salle de consultation : {state.rooms[selected.id] || "Non attribuée"}</p></div>}
                {mayManage && <details className="mt-3 text-[13px] text-[#5c626b]"><summary className="clinical-touch flex min-h-[40px] cursor-pointer items-center font-semibold focus-visible:outline-2 focus-visible:outline-[#232c44]">Historique des autorisations</summary>{state.permissionLog.filter(entry => entry.memberId === selected.id).length === 0 ? <p className="mt-2">Aucun changement pendant cette session.</p> : <ul className="mt-2 space-y-2">{state.permissionLog.filter(entry => entry.memberId === selected.id).map((entry, index) => <li key={index}><span>{new Date(entry.at).toLocaleString("fr-FR")} · {entry.actor}</span>{entry.granted.length > 0 && <p>Accordées : {entry.granted.map(id => PERMISSIONS.find(p => p.id === id)?.label ?? id).join(", ")}</p>}{entry.revoked.length > 0 && <p>Retirées : {entry.revoked.map(id => PERMISSIONS.find(p => p.id === id)?.label ?? id).join(", ")}</p>}</li>)}</ul>}</details>}

                {mayManage && !selected.archived && <button type="button" onClick={() => {  setEditId(selected.id); }} className="clinical-touch min-h-[40px] mt-3 rounded-full bg-[#eef1f5] px-3 py-2 text-[13px] font-semibold">Modifier la fiche</button>}
                {mayManage && selected.archived && <button type="button" onClick={() => { dispatch({type: "restoreMember", id: selected.id}); setSelectedId(null); }} className="clinical-touch min-h-[40px] mt-3 rounded-full bg-navy px-3 py-2 text-[13px] text-white">Réactiver le membre</button>}
                {mayManage && !selected.archived && !selected.principal && selected.id !== signedInId && (
                  <>
                    <p className="mt-[13px] font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]">
                      Équipe
                    </p>
                    {confirmId === selected.id ? (
                      <div className="mt-[7px] flex flex-wrap gap-[6px]">
                        <button
                          type="button"
                          onClick={() =>
                            (dispatch({ type: "removeMember", id: selected.id }), setSelectedId(null), setConfirmId(null))
                          }
                          className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-[#b4232a] px-[11px] py-[6px] font-text text-[12px] font-semibold leading-none text-white transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b4232a]"
                        >
                          Confirmer l’archivage
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          className="clinical-touch min-h-[40px] cursor-pointer rounded-full bg-[#f1f4f8] px-[11px] py-[6px] font-text text-[12px] font-semibold leading-none text-[#232c44] transition-colors hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmId(selected.id)}
                        className="clinical-touch mt-[7px] min-h-[40px] w-full cursor-pointer rounded-full bg-white px-[11px] py-[6px] font-text text-[12px] font-semibold leading-none text-[#b4232a] ring-1 ring-[#f0c9c9] transition-colors hover:bg-[#ffe9e9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b4232a]"
                      >
                        Archiver le membre
                      </button>
                    )}
                    <p className="mt-[6px] font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
                      Le membre sera masqué de l’équipe active ; son historique et ses attributions seront conservés.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <p className="font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c6571]">
                Sélectionnez un membre de la liste pour afficher sa fiche.
              </p>
            )}
          </aside>
        )}

      </section>
    </div>
  );
}
