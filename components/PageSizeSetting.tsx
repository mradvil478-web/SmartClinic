"use client";

/* Mon profil : nombre de lignes affichées dans les listes de la session. */
import { Button } from "@/components/ui/button";
import { ListOrdered } from "lucide-react";
import { useDashboard } from "@/lib/dashboard-context";

/** Nombres de lignes proposés pour l’affichage paginé. */
export const PAGE_SIZES = [10, 15, 20] as const;

/** Produit une plage telle que « 1–8 sur 24 », ou « Aucun résultat ». */
function spread(size: number, total: number) {
  return total === 0 ? "Aucun résultat" : `1–${Math.min(size, total)} sur ${total}`;
}

export function PageSizeSetting() {
  const { state, dispatch, patients, can } = useDashboard();
  const size = state.pageSize;
  const mayManage = can("settings.manage");

  return (
    <div className="rounded-[10px] bg-[#f7f9fb] px-[12px] py-[11px]">
      <div className="flex flex-wrap items-center gap-[10px]">
        <span className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-white font-text text-[13px] font-semibold text-[#232c44] ring-inset ring-1 ring-[#e4e9f0]">
          <ListOrdered aria-hidden="true" className="size-[16px]" strokeWidth={1.75} />
        </span>
        <span className="min-w-[150px] flex-1">
          <span className="block font-text text-[14px] font-semibold leading-[1.3] tracking-[-0.02em] text-[#050515]">
            Lignes par page
          </span>
          <span className="mt-[4px] block font-text text-[13px] leading-[1.4] tracking-[-0.01em] text-[#5c6571]">
            Patients, équipe et catalogues du profil
          </span>
        </span>

        <div
          role="group"
          aria-label="Lignes par page"
          className="ml-auto flex items-center gap-[1px] rounded-full bg-white p-[2px] ring-inset ring-1 ring-[#e4e9f0]"
        >
          {PAGE_SIZES.map((option) => (
            <Button variant={null} size={null}
              key={option}
              type="button"
              aria-pressed={size === option}
              aria-label={`${option} lignes par page`}
              disabled={!mayManage}
              onClick={() => dispatch({ type: "pageSize", size: option })}
              className={`clinical-touch flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full px-[8px] font-text text-[12px] font-semibold leading-none tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${
                size === option
                  ? "bg-navy text-[#e6eff9] shadow-[0_1px_2px_rgba(11,16,32,0.25)]"
                  : "text-[#5c626b] hover:bg-[#f1f4f8] hover:text-[#232c44]"
              }`}
            >
              {option}
            </Button>
          ))}
        </div>
      </div>

      {!mayManage && <p className="mt-2 text-[12px] leading-[1.4] text-[#59626e]">L’autorisation de gérer les paramètres est nécessaire pour modifier ce réglage commun.</p>}
      <p
        aria-live="polite"
        className="mt-[8px] font-text text-[12px] leading-[1.45] tracking-[-0.01em] text-[#5c6571]"
      >
        {size} lignes par page{can("records.view") ? ` · Affichage des patients : ${spread(size, patients.length)}` : ""}. Ce réglage est commun à la session.
      </p>
    </div>
  );
}
