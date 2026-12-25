"use client";

import { Button } from "@/components/ui/button";
import { SLOT_CHOICES } from "@/lib/mock-data";

/** Shared segmented appointment duration control. The caller owns when changes are saved. */
export function SlotDurationSelector({
  minutes,
  onChange,
  disabled = false,
}: {
  minutes: number;
  onChange: (minutes: number) => void;
  disabled?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="Durée du rendez-vous"
      className="ml-auto flex flex-wrap items-center gap-[1px] rounded-full bg-white p-[2px] ring-inset ring-1 ring-[#e4e9f0]"
    >
      {SLOT_CHOICES.map((option) => (
        <Button
          variant="ghost" size={null}
          key={option}
          type="button"
          aria-pressed={minutes === option}
          aria-label={`${option} min — rendez-vous de ${option} minutes`}
          onClick={() => onChange(option)}
          disabled={disabled}
          className={`clinical-touch flex min-h-[40px] cursor-pointer items-center justify-center rounded-full px-[9px] font-text text-[12px] font-semibold leading-none tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] ${minutes === option ? "bg-navy text-[#e6eff9] hover:bg-navy hover:text-[#e6eff9] shadow-[0_1px_2px_rgba(11,16,32,0.25)]" : "text-[#5c626b] hover:bg-[#f1f4f8] hover:text-[#232c44]"}`}
        >
          {option} min
        </Button>
      ))}
    </div>
  );
}
