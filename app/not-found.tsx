import { PILL_BASE, PILL_TONE } from "@/components/ui/pill";
export default function NotFound() {
  return (
    <main id="main-content" className="grid h-[100dvh] place-items-center bg-[#edeff3] p-4">
      <section aria-labelledby="not-found-title" className="w-full max-w-[520px] rounded-panel bg-white p-[20px] ring-1 ring-inset ring-[#e4e9f0]">
        <h1 id="not-found-title" className="font-display text-[17px] font-medium leading-tight text-[#050616]">
          Cette page n’existe pas
        </h1>
        <p className="mt-[8px] font-text text-label leading-[1.5] text-ink-soft">
          L’adresse demandée ne correspond à aucun écran de cette démonstration. L’application s’ouvre sur l’agenda du cabinet.
        </p>
        <a href="/" className={`${PILL_BASE} ${PILL_TONE.primary} mt-[14px] inline-flex min-h-[40px] items-center px-[14px] font-text text-label`}>
          Ouvrir l’agenda
        </a>
      </section>
    </main>
  );
}
