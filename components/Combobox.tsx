"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { LABEL } from "./form";
import { matchesSearchFields, normalizeSearchTerm } from "@/lib/search-normalization";
import { cn } from "@/lib/utils";

export type ComboOption = { id: string; label: string; meta?: string; note?: string; noteStyle?: "badge" | "plain"; keywords?: string };

/** Sélecteur recherchable shadcn partagé : les identifiants restent distincts des libellés. */
export function Combobox({ id, label, value, options, onChange, onInputEdit, placeholder = "Rechercher…", emptyLabel = "Aucun résultat correspondant", autoFocus = false, openOnFocus = false, searchOnly = false, keepOpenOnSelect = false, preserveQueryOnDismiss = false, allowCreate = false, createMeta = "Nouvel élément", createNote, overlay = false, panelWidth, selectedPanel, hint, invalid = false, maxHeight = 224, resetQueryKey, fieldClassName, labelClassName = LABEL, fieldGapClassName = "mt-[5px]", disabled = false, clearable = true, ariaLabel, required = false, initialOptionIds, initialOptionsLabel }: {
  id: string; label: string; value: string; options: ComboOption[]; onChange: (id: string) => void;
  initialOptionIds?: string[]; initialOptionsLabel?: string;
  onInputEdit?: (text: string) => void; placeholder?: string; emptyLabel?: string; autoFocus?: boolean;
  openOnFocus?: boolean; searchOnly?: boolean; keepOpenOnSelect?: boolean; preserveQueryOnDismiss?: boolean;
  allowCreate?: boolean; createMeta?: string; createNote?: string; overlay?: boolean; maxHeight?: number;
  panelWidth?: number; selectedPanel?: React.ReactNode; resetQueryKey?: number; fieldClassName?: string;
  labelClassName?: string; fieldGapClassName?: string; hint?: React.ReactNode; invalid?: boolean; disabled?: boolean; clearable?: boolean; ariaLabel?: string; required?: boolean;
}) {
  const hintId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const focusOpened = useRef(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [container, setContainer] = useState<HTMLElement | null>(null);
  useEffect(() => { setQuery(""); }, [resetQueryKey]);
  let customName = "";
  if (allowCreate && value.startsWith("create:")) {
    try { customName = decodeURIComponent(value.slice(7)); } catch { /* valeur historique invalide */ }
  }
  const selected = options.find(option => option.id === value);
  const selectedLabel = selected?.label ?? customName;
  const text = normalizeSearchTerm(query.trim());
  const matches = searchOnly && !text ? (initialOptionIds ?? []).flatMap(id => { const option = options.find(item => item.id === id); return option ? [option] : []; }) : text ? options.filter(option => matchesSearchFields(query, [option.label, option.meta, option.note, option.keywords])) : options;
  const canCreate = allowCreate && !!text && matches.length === 0;
  const choose = (next: string) => {
    onChange(next);
    setQuery("");
    setOpen(keepOpenOnSelect);
  };
  const changeOpen = (next: boolean) => {
    if (next) setContainer(trigger.current?.closest<HTMLElement>('[role="dialog"]') ?? null);
    else if (!preserveQueryOnDismiss) { if (query && !value) onInputEdit?.(""); setQuery(""); }
    setOpen(next);
  };
  return <div>
    <label className={labelClassName} htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
    <div className={`flex items-start gap-1 ${fieldGapClassName}`}>
      <Popover open={open} onOpenChange={changeOpen}>
        <PopoverTrigger asChild>
          <Button ref={trigger} id={id} type="button" variant="outline" size={null} role="combobox" aria-required={required || undefined} disabled={disabled} aria-label={ariaLabel ?? label} aria-expanded={open} aria-invalid={invalid || undefined} aria-describedby={hint ? hintId : undefined} data-autofocus={autoFocus || undefined} onFocus={() => { if (openOnFocus && !focusOpened.current && !disabled) { focusOpened.current = true; changeOpen(true); } }} onBlur={() => { focusOpened.current = false; }} className={cn("clinical-touch min-h-[40px] min-w-0 flex-1 justify-between rounded-card border-[#75808f] bg-white px-[10px] py-2 text-left text-label font-normal text-[#0b1020] shadow-none hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy", fieldClassName)}>
            <span className="min-w-0 whitespace-normal break-words">{selectedLabel || (preserveQueryOnDismiss && query ? query : placeholder)}</span><ChevronsUpDown aria-hidden="true" className="ml-2 size-4 shrink-0 text-ink-soft" />
          </Button>
        </PopoverTrigger>
        <PopoverContent container={container} aria-label={ariaLabel ?? label} align="start" collisionPadding={8} className={cn(overlay ? "w-[min(100vw-32px,480px)]" : "w-[var(--radix-popover-trigger-width)]", "p-0")} style={panelWidth ? { width: `min(${panelWidth}px, calc(100vw - 32px))` } : undefined} onEscapeKeyDown={event => event.stopPropagation()} onOpenAutoFocus={event => { event.preventDefault(); input.current?.focus(); }}>
          <Command shouldFilter={false}>
            <CommandInput ref={input} aria-label={`Rechercher : ${label}`} placeholder={placeholder} value={query} onValueChange={next => { setQuery(next); onInputEdit?.(next); }} />
            <CommandList style={{maxHeight: `min(${maxHeight}px, var(--radix-popover-content-available-height))`}}>
              {selectedPanel && <div className="px-3 py-2">{selectedPanel}</div>}
              {searchOnly && !text ? (matches.length ? (initialOptionsLabel === "" ? null : <p className="px-3 pb-1 pt-2 text-meta font-semibold text-ink-soft">{initialOptionsLabel ?? "Suggestions"}</p>) : <CommandEmpty>Saisissez une recherche.</CommandEmpty>) : <CommandEmpty>{emptyLabel}.</CommandEmpty>}
              {matches.map(option => <CommandItem key={option.id} value={option.id} onSelect={() => choose(option.id)}>
                <span className="min-w-0 flex-1 whitespace-normal break-words"><span className="block font-semibold">{option.label}</span>{option.meta && <span className="block text-meta leading-[1.4] text-muted-foreground">{option.meta}</span>}{option.note && <span className={option.noteStyle === "badge" ? "mt-1 inline-block rounded-full bg-[#eef2f7] px-2 py-0.5 text-meta leading-[1.4] text-[#34415a]" : "block text-meta leading-[1.4] text-muted-foreground"}>{option.note}</span>}</span>
                {option.id === value && <Check aria-label="Sélectionné" className="size-4 shrink-0" />}
              </CommandItem>)}
              {canCreate && <CommandItem value={`create:${encodeURIComponent(query.trim())}`} onSelect={choose}><span className="whitespace-normal break-words">Créer « {query.trim()} » <span className="text-muted-foreground">· {createMeta}</span>{createNote && <span className="mt-1 block text-meta text-muted-foreground">{createNote}</span>}</span></CommandItem>}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {clearable && !disabled && (value || query) && <Button type="button" variant="outline" size={null} aria-label={`Effacer le champ ${label.toLocaleLowerCase()}`} className="clinical-touch min-h-[40px] min-w-[44px] rounded-card border-[#75808f] bg-white p-2" onClick={() => { onChange(""); onInputEdit?.(""); setQuery(""); setOpen(false); trigger.current?.focus(); }}><X aria-hidden="true" className="size-4" /></Button>}
    </div>
    {hint && <p id={hintId} className="mt-[6px] font-text text-meta leading-[1.4] tracking-[-0.01em] text-muted-foreground">{hint}</p>}
  </div>;
}
