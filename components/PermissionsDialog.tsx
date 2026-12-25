"use client";
import { memberDisplayName } from "@/lib/member-display";

/* "Permissions": what one member of staff may do. The list opens on what their role grants, and
   anything changed here is saved against the member, so a nurse can be given the
   access to records, or a doctor lose invoice access, without inventing a new role. */
import { useEffect, useState } from "react";
import { RotateCcw, Save } from "lucide-react";
import { motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/use-safe-reduced-motion";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

import { useDashboard } from "@/lib/dashboard-context";
import {
  PERMISSIONS,
  PERMISSION_GROUPS,
  isRoleDefault,
  permissionRestriction,
  permissionsOf,
} from "@/lib/mock-data";
import type { Member, PermissionId } from "@/lib/mock-data";
import { MemberAvatar } from "./MemberAvatar";
import { Modal } from "./Modal";

const roleLabel = (role: Member["role"]) =>
  role === "doctor" ? "Médecin" : "Infirmier";

const sameSet = (a: PermissionId[], b: PermissionId[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/**
 * The permission list of one member, in five groups. The draft lives here until Save, so closing
 * the dialog with Escape really does discard the ticks — nothing is written on the way out.
 */
export function PermissionsDialog() {
  const { state, dispatch, permissionMember: member } = useDashboard();
  const reduceMotion = useSafeReducedMotion();
  const [draft, setDraft] = useState<PermissionId[]>([]);
  const [saved, setSaved] = useState<PermissionId[]>([]);

  useEffect(() => {
    if (!member) return;
    const current = permissionsOf(member);
    setDraft(current);
    setSaved(current);
  }, [member]);

  if (!member) return null;

  const role = roleLabel(member.role);
  const defaults = PERMISSIONS.filter((p) => isRoleDefault(member, p.id)).map(
    (p) => p.id,
  );
  const changed = !sameSet(draft, saved);
  /* the principal doctor is the cabinet's: every permission is theirs because of that, not because
     someone ticked a box, so the list is shown and not offered */
  const locked = Boolean(member.principal);

  const toggle = (id: PermissionId) => {
    if (locked || permissionRestriction(member, id)) return;
    setDraft((prev) => {
      if (prev.includes(id)) return prev.filter((p) => p !== id && (id !== "records.view" || p !== "records.edit") && (id !== "results.view" || p !== "results.sign") && (id !== "billing.view" || p !== "billing.collect") && (id !== "billing.expenses.view" || p !== "billing.expenses.create") && (id !== "preconsult.view" || p !== "preconsult.take"));
      if (id === "records.edit" && !prev.includes("records.view")) return [...prev, "records.view", id];
      if (id === "results.sign" && !prev.includes("results.view")) return [...prev, "results.view", id];
      if (id === "billing.collect" && !prev.includes("billing.view")) return [...prev, "billing.view", id];
      if (id === "billing.expenses.create" && !prev.includes("billing.expenses.view")) return [...prev, "billing.expenses.view", id];
      if (id === "preconsult.take" && !prev.includes("preconsult.view")) return [...prev, "preconsult.view", id];
      return [...prev, id];
    });
  };

  const close = () => dispatch({ type: "permissionsDialog", id: null });

  return (
    <Modal
      open
      touchClose
      onClose={close}
      labelledBy="permissions-title"
      title="Autorisations"
      subtitle={
        locked
          ? "Toutes les fonctions du cabinet — définies par le poste, et non par une case à cocher."
          : "Autorisations de ce membre — cochez une fonction pour l’accorder ou décochez-la pour la retirer."
      }
      wide
      footer={
        locked ? (
          <>
            <p className="mr-auto font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
              Le médecin responsable gère le cabinet, l’équipe et les autorisations.
              Ces autorisations ne peuvent pas lui être retirées.
            </p>
            <Button
              variant="ghost" size={null}
              type="button"
              onClick={close}
              className="clinical-touch ml-auto min-h-[40px] cursor-pointer rounded-full bg-navy px-[14px] py-[7px] font-text text-[12px] font-semibold leading-none text-[#f5fdff] transition-[filter,transform] hover:brightness-125 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020]"
            >
              Fermer
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="ghost" size={null}
              type="button"
              disabled={sameSet(draft, defaults)}
              onClick={() => setDraft(defaults)}
              className="clinical-touch min-h-[40px] whitespace-normal text-left cursor-pointer rounded-full bg-[#f1f4f8] px-[12px] py-[7px] font-text text-[12px] font-semibold leading-none text-[#232c44] transition-colors hover:bg-[#e6ebf2] disabled:cursor-default disabled:opacity-45 disabled:hover:bg-[#f1f4f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
            >
              <RotateCcw aria-hidden="true" className="size-[12px]" /> Rétablir les autorisations par défaut du profil {role.toLowerCase()}
            </Button>
            <Button
              variant="ghost" size={null}
              type="button"
              onClick={close}
              className="clinical-touch ml-auto min-h-[40px] cursor-pointer rounded-full px-[12px] py-[7px] font-text text-[12px] font-semibold leading-none text-[#59626e] transition-colors hover:bg-[#f1f4f8] hover:text-[#232c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]"
            >
              Annuler
            </Button>
            <Button
              variant="ghost" size={null}
              type="button"
              disabled={!changed}
              onClick={() =>
                dispatch({
                  type: "setPermissions",
                  at: new Date().toISOString(),
                  id: member.id,
                  permissions: draft,
                })
              }
              className="clinical-touch min-h-[40px] whitespace-normal text-left cursor-pointer rounded-full bg-navy px-[14px] py-[7px] font-text text-[12px] font-semibold leading-none text-[#f5fdff] transition-[filter,transform] hover:brightness-125 disabled:cursor-default disabled:brightness-90 disabled:opacity-60 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1020]"
            >
              <Save aria-hidden="true" className="size-[12px]" /> Enregistrer les autorisations
            </Button>
          </>
        )
      }
    >
      <div className="px-[20px] py-[16px]">
        {/* who, and how much they hold */}
        <div className="flex flex-wrap items-center gap-[11px]">
          <MemberAvatar member={member} size={36} className="bg-[#f1f4f8]" />
          <div className="min-w-0">
            <p className="break-words font-display text-[14px] font-medium leading-[1.35] tracking-[-0.004em] text-[#050616]">
              {memberDisplayName(member, state.signedInId)}
            </p>
            <p className="mt-[5px] flex flex-wrap items-center gap-[5px] font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#59626e]">
              {locked && (
                <span className="rounded-full bg-navy px-[6px] py-[2px] font-text text-[10px] font-semibold uppercase leading-none tracking-[0.04em] text-[#e6eff9]">
                  Responsable
                </span>
              )}
              {role} · {member.unit} · depuis {member.since}
            </p>
          </div>
          <motion.span
            aria-live="polite"
            animate={{ opacity: 1 }}
            initial={reduceMotion ? false : { opacity: 0.65 }}
            transition={{ duration: reduceMotion ? 0 : 0.15 }}
            className="rounded-full bg-[#eef1f5] px-[10px] py-[5px] font-text text-[12px] font-semibold leading-none tabular-nums tracking-[-0.01em] text-[#3a4049]"
          >
            {draft.length} sur {PERMISSIONS.length} autorisations
          </motion.span>
        </div>

        <p className="mt-[10px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c6571]">
          {locked ? (
            <>
              Le médecin responsable dispose de toutes les autorisations du cabinet :
              gestion du cabinet, de l’équipe, des dossiers, des ordonnances et des finances.
              Son statut est associé à sa fonction ; les autorisations sont affichées ci-dessous
              à titre informatif et ne peuvent pas être modifiées.
            </>
          ) : (
            <>
              Le profil {role.toLowerCase()} donne accès par défaut aux autorisations cochées ci-dessous.
              Les modifications ne concernent que {member.name.split(" ")[0]} ; son profil reste inchangé.
            </>
          )}
        </p>

        <p className="mt-[8px] font-text text-[12px] leading-[1.45] text-[#5c6571]">Autorisations locales de démonstration : elles ne remplacent pas un contrôle d’accès sécurisé.</p>

        <div className="mt-[12px] grid grid-cols-1 items-start gap-[8px] md:grid-cols-2">
          {PERMISSION_GROUPS.map((group) => {
            const rows = PERMISSIONS.filter((p) => p.group === group);
            const allowed = rows.filter((p) => draft.includes(p.id)).length;
            return (
              <section
                key={group}
                aria-label={group}
                className="rounded-[10px] bg-[#f7f9fb] px-[10px] py-[9px]"
              >
                <div className="flex items-baseline gap-[6px]">
                  <h3 className="font-text text-[12px] font-semibold uppercase leading-none tracking-[0.06em] text-[#5c6571]">
                    {group}
                  </h3>
                  <span className="font-text text-[12px] leading-none tabular-nums tracking-[-0.01em] text-[#5c6571]">
                    {allowed} sur {rows.length}
                  </span>
                </div>

                <div className="mt-[7px] flex flex-col gap-[2px]">
                  {rows.map((permission) => {
                    const sharedRead = permission.id === "records.view";
                    const restriction = permissionRestriction(member, permission.id);
                    const restricted = Boolean(restriction);
                    const on = draft.includes(permission.id);
                    return (
                      <label
                        key={permission.id}
                        htmlFor={`permission-${permission.id}`}
                        className={`grid min-h-[44px] grid-cols-[20px_minmax(0,1fr)] items-start gap-x-[8px] gap-y-[3px] rounded-[7px] px-[6px] py-[7px] transition-colors ${
                          locked || restricted
                            ? "cursor-default"
                            : "cursor-pointer hover:bg-white"
                        }`}
                      >
                        <Checkbox
                          id={`permission-${permission.id}`}
                          data-autofocus={permission.id === PERMISSIONS[0].id && !locked || undefined}
                          checked={on}
                          disabled={locked || restricted}
                          onCheckedChange={() => toggle(permission.id)}
                          className="mt-[2px] size-[20px] shrink-0 rounded-[4px] border-[#d7dde6] bg-white text-white shadow-none data-[state=checked]:border-navy data-[state=checked]:bg-navy data-[state=checked]:text-white [&_svg]:size-[13px]"
                        />
                        <span className="min-w-0 flex-1">
                          <span
                            className={`block break-words font-text text-[13px] font-semibold leading-[1.35] tracking-[-0.02em] ${
                              on ? "text-[#050515]" : "text-[#59626e]"
                            }`}
                          >
                            {permission.label}
                          </span>
                          <span className="mt-[3px] block break-words font-text text-[12px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
                            {sharedRead
                              ? "Accès aux dossiers partagés selon l’autorisation de ce membre"
                              : restriction ?? permission.hint}
                          </span>
                        </span>
                        {isRoleDefault(member, permission.id) ? (
                          <span className="col-start-2 font-text text-[11px] font-medium uppercase leading-[1.3] tracking-[0.04em] text-[#5c6571]">
                            profil
                          </span>
                        ) : (
                          on && (
                            <span className="col-start-2 w-fit rounded-full bg-[#e6eff9] px-[5px] py-[2px] font-text text-[11px] font-medium uppercase leading-[1.3] tracking-[0.04em] text-[#232c44]">
                              accordée
                            </span>
                          )
                        )}
                      </label>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>


      </div>
    </Modal>
  );
}
