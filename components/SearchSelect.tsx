"use client";

import { Children, Fragment, isValidElement, useId, useRef, useState, type ReactNode, type SelectHTMLAttributes } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { matchesSearchFields } from "@/lib/search-normalization";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string; group?: string; disabled?: boolean; keywords?: string };
function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{children?: ReactNode}>(node)) return textOf(node.props.children);
  return "";
}
function extract(node: ReactNode, group?: string): Option[] {
  return Children.toArray(node).flatMap(child => {
    if (!isValidElement<{children?: ReactNode; value?: string | number; label?: string; disabled?: boolean; "data-search"?: string}>(child)) return [];
    if (child.type === Fragment) return extract(child.props.children, group);
    if (child.type === "optgroup") return extract(child.props.children, child.props.label);
    if (child.type !== "option") return [];
    const label = textOf(child.props.children).trim();
    return [{value:String(child.props.value ?? label), label, group, disabled:child.props.disabled, keywords:child.props["data-search"]}];
  });
}
/** Select recherché shadcn : conserve les valeurs et options existantes sans changer les données. */
export function SearchSelect({ children, value, onChange, disabled, required, className, id, name, searchable = true, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { searchable?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const listId = useId();
  const [searchLabel, setSearchLabel] = useState("");
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const options = extract(children);
  const selected = options.find(option => option.value === String(value ?? ""));
  const matches = query.trim() ? options.filter(option => matchesSearchFields(query, [option.label, option.group, option.keywords])) : options;
  const label = props["aria-label"];
  return <Popover open={open} onOpenChange={next => { if (next) { setContainer(trigger.current?.closest<HTMLElement>('[role="dialog"]') ?? null); setSearchLabel(props["aria-label"] || trigger.current?.labels?.[0]?.textContent?.trim() || "options"); } else setQuery(""); setOpen(next); }}>
    <PopoverTrigger asChild><button ref={trigger} id={id} type="button" role="combobox" disabled={disabled} aria-required={required || undefined} aria-expanded={open} aria-haspopup="listbox" aria-controls={open ? listId : undefined} aria-label={label} aria-labelledby={props["aria-labelledby"]} aria-describedby={props["aria-describedby"]} aria-invalid={props["aria-invalid"]} data-autofocus={props["data-autofocus" as keyof typeof props] as boolean | undefined} className={cn("clinical-touch flex min-h-[40px] w-full min-w-0 items-center justify-between gap-2 rounded-[10px] border border-[#75808f] bg-white px-[10px] py-2 text-left text-[16px] font-normal normal-case tracking-normal text-[#0b1020] shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44] disabled:opacity-50 sm:text-[14px]", className)}><span className="min-w-0 break-words">{selected?.label ?? "Sélectionner…"}</span><ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-[#59626e]" /></button></PopoverTrigger>
    <PopoverContent container={container} aria-label={searchLabel || label || "Options"} aria-labelledby={!label ? props["aria-labelledby"] : undefined} align="start" collisionPadding={8} className="w-[var(--radix-popover-trigger-width)] min-w-[180px] p-0" onEscapeKeyDown={event => event.stopPropagation()} onOpenAutoFocus={event => {event.preventDefault();if (searchable) input.current?.focus(); else list.current?.focus();}}>
      <Command shouldFilter={false}>{searchable && <CommandInput ref={input} aria-label={`Rechercher : ${searchLabel || "options"}`} placeholder="Rechercher…" value={query} onValueChange={setQuery} />}<CommandList ref={list} tabIndex={searchable ? undefined : 0} aria-label={!searchable ? (searchLabel || "Options") : undefined} id={listId}><CommandEmpty>Aucun résultat correspondant.</CommandEmpty>{matches.map((option,index) => <CommandItem key={`${option.value}-${index}`} value={`option-${index}`} disabled={option.disabled} onSelect={() => {onChange?.({target:{value:option.value}, currentTarget:{value:option.value}} as React.ChangeEvent<HTMLSelectElement>);setOpen(false);setQuery("");}}><span className="min-w-0 flex-1 whitespace-normal break-words">{option.label}{option.group && <span className="block text-[12px] text-[#59626e]">{option.group}</span>}</span>{option.value === String(value ?? "") && <Check aria-label="Sélectionné" className="size-4" />}</CommandItem>)}</CommandList></Command>
    </PopoverContent>
    {name && <input type="hidden" name={name} value={String(value ?? "")} />}
  </Popover>;
}
