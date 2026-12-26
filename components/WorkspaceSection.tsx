"use client";

import { Mail, Phone, ShieldCheck, UserRound } from "lucide-react";

import { dashboard, ROLE_LABEL } from "@/lib/mock-data";
import { PERMISSIONS } from "@/lib/team";
import { useDashboard } from "@/lib/dashboard-context";
import { memberFullName } from "@/lib/member-display";
import { initials } from "@/lib/format";
import { PageHeader } from "./ui/page-header";
import { StatCard } from "./ui/stat-card";

/**
 * « Mon espace » — la page que la référence ouvre sous ce nom
 * (`doctor/src/features/mon-espace/MonEspacePage.jsx`) : identité du compte connecté et ce qu’il
 * a le droit de faire.
 *
 * Écart assumé : la source y range aussi « vos actes à facturer » et des réglages personnels
 * enregistrés par API. Le dépôt n’a pas d’état de préférences personnelles ; la page se limite
 * donc à ce qui existe vraiment — l’identité, les coordonnées et les autorisations effectives,
 * plus les raccourcis vers les écrans accessibles.
 */
export function WorkspaceSection() {
  const { state, dispatch, me, can } = useDashboard();

  const granted = PERMISSIONS.filter(permission => can(permission.id));
  const groups = [...new Set(PERMISSIONS.map(permission => permission.group))];

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col px-[15px] pb-[15px]">
      <section
        role="region"
        aria-label="Mon espace"
        tabIndex={0}
        className="scroll-thin flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto rounded-surface border border-line-soft bg-white px-[16px] py-[12px] shadow-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
      >
        <PageHeader
          icon={<UserRound className="size-[18px]" strokeWidth={1.75} />}
          title="Mon espace"
          subtitle="Vos actes à facturer, paramètres et préférences personnels"
        />

        <div className="mt-[12px] grid shrink-0 grid-cols-2 gap-[12px] lg:grid-cols-4">
          <StatCard label="Autorisations" value={granted.length} sub={`sur ${PERMISSIONS.length}`} tone="text-primary" icon={<ShieldCheck className="size-[15px]" strokeWidth={1.75} />} />
          <StatCard label="Profil" value={me ? ROLE_LABEL[me.role] : "—"} sub={me?.unit ?? ""} tone="text-ink-strong" icon={<UserRound className="size-[15px]" strokeWidth={1.75} />} />
          <StatCard label="Patients" value={state.patients.filter(patient => !patient.archived).length} sub="dossiers actifs" tone="text-success-ink" icon={<UserRound className="size-[15px]" strokeWidth={1.75} />} />
          <StatCard label="Réglages" value={can("settings.manage") ? "Oui" : "Non"} sub="accès aux paramètres" tone="text-ink-muted" muted icon={<ShieldCheck className="size-[15px]" strokeWidth={1.75} />} />
        </div>

        <div className="mt-[12px] grid min-w-0 grid-cols-1 gap-[12px] lg:grid-cols-2">
          <div className="min-w-0 rounded-card border border-line bg-white px-[16px] py-[14px]">
            <div className="flex min-w-0 items-center gap-[12px]">
              <span aria-hidden="true" className="grid size-[44px] shrink-0 place-items-center rounded-full bg-primary-soft font-display text-[15px] font-extrabold text-primary">
                {me ? initials(memberFullName(me)) : "—"}
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-[15px] font-bold leading-tight tracking-[-0.02em] text-ink-strong">{me ? memberFullName(me, state.signedInId) : "Compte inconnu"}</p>
                <p className="mt-[2px] truncate font-text text-meta leading-tight text-ink-muted">
                  {me ? `${ROLE_LABEL[me.role]} · ${me.unit}` : ""}
                  {me?.ordre ? ` · n° ${me.ordre}` : ""}
                </p>
              </div>
            </div>
            <dl className="mt-[12px] flex min-w-0 flex-col gap-[8px]">
              <div className="flex min-w-0 items-center gap-[8px] font-text text-meta text-text-secondary">
                <dt className="shrink-0"><Mail aria-hidden="true" className="size-[14px]" strokeWidth={1.75} /><span className="sr-only">Courriel</span></dt>
                <dd className="min-w-0 truncate">{me?.email ?? "—"}</dd>
              </div>
              <div className="flex min-w-0 items-center gap-[8px] font-text text-meta text-text-secondary">
                <dt className="shrink-0"><Phone aria-hidden="true" className="size-[14px]" strokeWidth={1.75} /><span className="sr-only">Téléphone</span></dt>
                <dd className="min-w-0 truncate font-mono">{me?.phone ?? "—"}</dd>
              </div>
            </dl>
            <div className="mt-[12px] flex flex-wrap gap-[8px]">
              {me && (
                <button
                  type="button"
                  onClick={() => dispatch({ type: "profile", id: me.id })}
                  className="clinical-touch flex min-h-[40px] items-center rounded-field border border-line bg-white px-[12px] font-text text-meta font-semibold text-text-secondary hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Mon dossier
                </button>
              )}
              {can("settings.manage") && (
                <button
                  type="button"
                  onClick={() => dispatch({ type: "nav", index: dashboard.nav.findIndex(item => item.label === "Settings") })}
                  className="clinical-touch flex min-h-[40px] items-center rounded-field border border-line bg-white px-[12px] font-text text-meta font-semibold text-text-secondary hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Paramètres du cabinet
                </button>
              )}
            </div>
          </div>

          <div className="min-w-0 rounded-card border border-line bg-white px-[16px] py-[14px]">
            <h2 className="font-display text-[15px] font-bold leading-tight tracking-[-0.02em] text-ink-strong">Autorisations effectives</h2>
            <p className="mt-[2px] font-text text-meta leading-[1.4] text-ink-muted">Ce que ce compte peut faire, groupe par groupe.</p>
            <div className="mt-[10px] flex flex-col gap-[10px]">
              {groups.map(group => {
                const items = PERMISSIONS.filter(permission => permission.group === group);
                const allowed = items.filter(permission => can(permission.id));
                return (
                  <div key={group} className="min-w-0">
                    <p className="font-text text-[10.5px] font-extrabold uppercase leading-none tracking-[0.06em] text-ink-muted">
                      {group} <span className="tabular-nums opacity-70">{allowed.length}/{items.length}</span>
                    </p>
                    <div className="mt-[6px] flex flex-wrap gap-[4px]">
                      {allowed.length === 0 ? (
                        <span className="font-text text-meta text-ink-muted">Aucune</span>
                      ) : (
                        allowed.map(permission => (
                          <span key={permission.id} className="inline-flex max-w-full items-center truncate rounded-full bg-surface-hover px-[8px] py-[3px] font-text text-[10.5px] font-semibold leading-none text-text-secondary">
                            {permission.label}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
