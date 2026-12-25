"use client";

import { useEffect } from "react";

/** Une erreur de rendu ne doit jamais laisser un écran blanc : on explique et on propose de reprendre. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Journal minimal : la trace reste dans la console du navigateur, sans donnée patient.
    console.error("Erreur d’affichage :", error.message);
  }, [error]);
  return (
    <main id="main-content" className="grid h-[100dvh] place-items-center bg-[#edeff3] p-4">
      <section role="alert" aria-labelledby="app-error-title" className="w-full max-w-[520px] rounded-[14px] bg-white p-[20px] ring-1 ring-inset ring-[#e4e9f0]">
        <h1 id="app-error-title" className="font-display text-[17px] font-medium leading-tight text-[#050616]">
          La fenêtre n’a pas pu s’afficher
        </h1>
        <p className="mt-[8px] font-text text-label leading-[1.5] text-ink-soft">
          Une erreur est survenue dans cette session de démonstration. Aucune donnée patient n’a été envoyée : les informations restent dans cet onglet et sont perdues au rechargement.
        </p>
        <div className="mt-[14px] flex flex-wrap gap-[8px]">
          <button type="button" onClick={reset} className="clinical-touch min-h-[40px] rounded-full bg-navy px-[14px] py-[8px] font-text text-label font-semibold text-white hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">
            Réessayer
          </button>
          <a href="/" className="clinical-touch inline-flex min-h-[40px] items-center rounded-full bg-[#f1f4f8] px-[14px] font-text text-label font-semibold text-navy hover:bg-[#e6ebf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">
            Revenir à l’agenda
          </a>
        </div>
      </section>
    </main>
  );
}
