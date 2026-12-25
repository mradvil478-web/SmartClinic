"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { fr } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// Les dates sont locales : une conversion UTC peut décaler un jour clinique.
function parseDate(value: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1) return undefined;
  const date = new Date(0);
  date.setHours(0, 0, 0, 0);
  date.setFullYear(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : undefined;
}
function dateValue(date: Date) {
  return [String(date.getFullYear()).padStart(4, "0"), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function DatePicker({ id, name, label, value, onChange, min = "0001-01-01", max, required, invalid, describedBy, initialMonth }: {
  id: string; name?: string; label: string; value: string; onChange: (value: string) => void; min?: string; max?: string; required?: boolean; invalid?: boolean; describedBy?: string; initialMonth?: string;
}) {
  const [open, setOpen] = useState(false);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const selected = parseDate(value);
  const minimum = parseDate(min);
  const maximum = max ? parseDate(max) : undefined;
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <button ref={node => { if (node) setContainer(node.closest<HTMLElement>('[role="dialog"]')); }} type="button" id={id} name={name} aria-invalid={invalid || undefined} aria-describedby={[required ? `${id}-required` : null, describedBy].filter(Boolean).join(" ") || undefined}
        className="clinical-touch flex min-h-[40px] w-full items-center justify-between gap-2 rounded-[10px] bg-white px-[10px] text-left font-text text-[14px] text-[#0b1020] border border-[#75808f] focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-[#232c44] aria-[invalid=true]:border-[#c0392b]">
        <span>{selected ? selected.toLocaleDateString("fr-FR") : "Choisir une date"}</span>
        <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-[#5c6571]" />
      </button>
    </PopoverTrigger>
    {required && <span id={`${id}-required`} className="sr-only">Date obligatoire.</span>}
    <PopoverContent container={container} aria-label={`Choisir ${label.toLocaleLowerCase("fr")}`} collisionPadding={12} sideOffset={6} className="scroll-thin max-h-[min(calc(100dvh-24px),var(--radix-popover-content-available-height))] overflow-y-auto overscroll-contain" onEscapeKeyDown={event => event.stopPropagation()}>
      <Calendar mode="single" locale={fr} labels={{ labelNav: () => "Navigation du calendrier", labelPrevious: () => "Mois précédent", labelNext: () => "Mois suivant", labelMonthDropdown: () => "Choisir le mois", labelYearDropdown: () => "Choisir l’année", labelDayButton: (date, modifiers) => `${date.toLocaleDateString("fr-FR", {weekday:"long", year:"numeric", month:"long", day:"numeric"})}${modifiers.today ? " — aujourd’hui" : ""}${modifiers.selected ? " — sélectionné" : ""}` }} formatters={{ formatMonthDropdown: date => date.toLocaleString("fr-FR", { month: "short" }) }} selected={selected} defaultMonth={selected ?? (initialMonth ? parseDate(initialMonth) : undefined) ?? maximum} disabled={[...(minimum ? [{ before: minimum }] : []), ...(maximum ? [{ after: maximum }] : [])]}
        endMonth={maximum} captionLayout="dropdown" startMonth={minimum}
        onSelect={date => { if (date) { onChange(dateValue(date)); setOpen(false); } }} />
    </PopoverContent>
  </Popover>;
}
