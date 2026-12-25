"use client";

/** Compact switch for a binary clinical follow-up state; the text keeps the state explicit. */
export function FollowUpToggle({ name, followed, onChange }: { name: string; followed: boolean; onChange: (followed: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={followed}
      aria-label={`Suivi de ${name} : ${followed ? "activé" : "désactivé"}`}
      onClick={() => onChange(!followed)}
      className={`clinical-touch inline-flex min-h-[40px] items-center gap-2 rounded-full px-2.5 py-2 font-text text-[12px] font-semibold leading-none ring-1 ring-inset transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${followed ? "bg-[#edf5e7] text-[#315610] ring-[#d3e3c7] hover:bg-[#e5efdc]" : "bg-white text-[#5c6571] ring-[#e4e9f0] hover:bg-[#f4f6f8]"}`}
    >
      <span aria-hidden="true" className={`relative h-[18px] w-[32px] shrink-0 rounded-full transition-colors ${followed ? "bg-[#4f702b]" : "bg-[#c7ced8]"}`}>
        <span className={`absolute left-[2px] top-[2px] size-[14px] rounded-full bg-white shadow-sm transition-transform ${followed ? "translate-x-[14px]" : "translate-x-0"}`} />
      </span>
      <span>{followed ? "Suivi" : "Non suivi"}</span>
    </button>
  );
}
