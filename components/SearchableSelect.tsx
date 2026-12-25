"use client";

import { useState } from "react";
import { matchesSearchFields, normalizeSearchTerm, medicineSearchScore } from "@/lib/search-normalization";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

export type SearchableOption = { id: string; label: string; meta?: string; note?: string; keywords?: string; searchBrand?: string; searchFields?: string[] };

/** Sélection recherchable shadcn : Popover + Command, avec libellés et résultats complets. */
export function SearchableSelect({ id, label, placeholder, options, onSelect, selected = [], valueLabel, allowCreate = false, keepOpen = false, disabled = false, searchOnly = false, maxResults, protocolChoices, onProtocol }: {
  id: string; label: string; placeholder: string; options: SearchableOption[]; onSelect: (id: string) => void; selected?: string[]; valueLabel?: string; allowCreate?: boolean; keepOpen?: boolean; disabled?: boolean; searchOnly?: boolean; maxResults?: number; protocolChoices?: (id: string) => SearchableOption[]; onProtocol?: (medicineId: string, protocolId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [protocolMedicine, setProtocolMedicine] = useState<string | null>(null);
  const protocolOptions = protocolMedicine ? protocolChoices?.(protocolMedicine) ?? [] : [];
  const text = normalizeSearchTerm(query.trim());
  const matches = text ? options.map((option, index) => ({option, index, score: option.searchFields && option.searchBrand !== undefined ? medicineSearchScore(query, option.searchBrand, option.searchFields) : matchesSearchFields(query, [option.label, option.meta, option.note, option.keywords]) ? 5 : null})).filter((item): item is typeof item & {score: number} => item.score !== null).sort((a, b) => a.score - b.score || a.index - b.index).map(item => item.option) : options;
  const shown = searchOnly && text.length < 2 ? [] : maxResults ? matches.slice(0, maxResults) : matches;
  const canCreate = allowCreate && query.trim().length > 0 && matches.length === 0;
  const choose = (value: string) => {
    if (protocolChoices && protocolChoices(value).length) { setProtocolMedicine(value); return; }
    onSelect(value);
    setQuery("");
    if (!keepOpen) setOpen(false);
  };
  return <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) { setQuery(""); setProtocolMedicine(null); } }}>
    <PopoverTrigger asChild><Button id={id} type="button" variant="outline" size={null} role="combobox" aria-label={label} aria-expanded={open} disabled={disabled} className="clinical-touch min-h-[40px] w-full justify-between rounded-[10px] border-[#75808f] bg-white px-[10px] py-2 text-left text-[13px] font-normal text-[#0b1020] shadow-none hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]">
      <span className="min-w-0 whitespace-normal break-words">{valueLabel || placeholder}</span><ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-[#59626e]" />
    </Button></PopoverTrigger>
    <PopoverContent aria-label={label} align="start" collisionPadding={8} className="w-[var(--radix-popover-trigger-width)] p-0" onEscapeKeyDown={event => event.stopPropagation()} onOpenAutoFocus={event => event.preventDefault()}>
      <Command shouldFilter={false}>
        {!protocolMedicine && <CommandInput aria-label={label} placeholder={placeholder} value={query} onValueChange={setQuery} autoFocus />}
        <CommandList>
          {protocolMedicine ? <><div className="px-3 py-2 text-[12px] font-semibold text-[#40536e]">Protocoles disponibles · vérifiez et adaptez au patient</div>{protocolOptions.map(option => <CommandItem key={option.id} value={option.id} onSelect={() => { onProtocol?.(protocolMedicine, option.id); setProtocolMedicine(null); setQuery(""); }}><span className="min-w-0 whitespace-normal break-words"><strong className="block">{option.label}</strong>{option.meta && <span className="block text-[12px] text-[#59626e]">{option.meta}</span>}</span></CommandItem>)}<CommandItem value="manual-entry" onSelect={() => {onSelect(protocolMedicine); setProtocolMedicine(null); setQuery(""); setOpen(false);}}>Saisie manuelle…</CommandItem><CommandItem value="back-to-medicines" onSelect={() => setProtocolMedicine(null)}>Retour à la recherche</CommandItem></> : <>
          <CommandEmpty>{searchOnly && text.length < 2 ? "Saisissez au moins deux caractères." : "Aucun résultat correspondant."}</CommandEmpty>
          {shown.map(option => <CommandItem key={option.id} value={option.id} onSelect={() => choose(option.id)}>
            <span className="min-w-0 flex-1 whitespace-normal break-words"><span className="block font-semibold">{option.label}</span>{option.meta && <span className="block text-[12px] leading-[1.4] text-[#5c6571]">{option.meta}</span>}{option.note && <span className="block text-[12px] leading-[1.4] text-[#5c6571]">{option.note}</span>}</span>
            {selected.includes(option.id) && <Check aria-label="Sélectionné" className="size-4 shrink-0" />}
          </CommandItem>)}
          {maxResults && shown.length < matches.length && (!searchOnly || text.length >= 2) && <p className="px-3 py-2 text-[12px] text-[#59626e]">Affichage limité à {maxResults} résultats. Précisez la recherche.</p>}
          {canCreate && <CommandItem value={`create:${encodeURIComponent(query.trim())}`} onSelect={choose}><span className="whitespace-normal break-words">Créer « {query.trim()} »</span></CommandItem>}</>}
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>;
}
