"use client";

import { Badge } from "@/components/ui/badge";
import { Info, ShieldAlert, KeyRound } from "lucide-react";
import packageInfo from "@/package.json";

/** Présente uniquement les capacités effectivement disponibles dans le prototype. */
export function SettingsAbout() {
  return (
    <div className="grid gap-[8px] lg:grid-cols-2">
      <section className="rounded-[10px] bg-[#f7f9fb] p-[14px] ring-1 ring-inset ring-[#eef2f7]">
        <div className="flex flex-wrap items-center gap-[10px]">
          <span className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-white text-[#232c44] ring-1 ring-inset ring-[#e4e9f0]"><Info aria-hidden="true" className="size-[17px]" /></span>
          <div className="min-w-0 flex-1"><h3 className="font-text text-[14px] font-semibold text-[#050515]">SmartClinic</h3><p className="font-text text-[13px] leading-[1.4] text-[#5c6571]">Version {packageInfo.version}</p></div>
          <Badge variant="secondary" className="rounded-full border-0 bg-[#e8edf5] px-[10px] py-[5px] text-[12px] font-semibold text-[#34425b]">Démonstration</Badge>
        </div>
        <p className="mt-[10px] font-text text-[13px] leading-[1.5] text-[#5c6571]">Prototype de gestion de cabinet : les modifications sont conservées uniquement pendant la session et sont perdues au rechargement.</p>
      </section>
      <section className="rounded-[10px] bg-[#f7f9fb] p-[14px] ring-1 ring-inset ring-[#eef2f7]">
        <div className="flex items-center gap-[10px]"><span className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-white text-[#232c44] ring-1 ring-inset ring-[#e4e9f0]"><KeyRound aria-hidden="true" className="size-[17px]" /></span><h3 className="font-text text-[14px] font-semibold text-[#050515]">Licence et activation</h3></div>
        <p className="mt-[10px] font-text text-[13px] leading-[1.5] text-[#5c6571]">Aucune vérification de licence ni activation n’est disponible dans cette démonstration. L’état d’un abonnement ne peut pas être vérifié ici.</p>
      </section>
      <section className="rounded-[10px] bg-[#fff8eb] p-[14px] ring-1 ring-inset ring-[#ead8b9] lg:col-span-2">
        <div className="flex items-center gap-[10px]"><ShieldAlert aria-hidden="true" className="size-[20px] shrink-0 text-[#795619]" /><h3 className="font-text text-[14px] font-semibold text-[#523900]">Données et sécurité</h3></div>
        <p className="mt-[8px] font-text text-[13px] leading-[1.5] text-[#5d4a2a]">Cette version ne fournit ni authentification ni stockage médical sécurisé. Ne saisissez pas de véritables données de patients.</p>
      </section>
    </div>
  );
}
