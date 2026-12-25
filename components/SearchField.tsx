"use client";

/* The search field used by the list pages: icon, clear button, Esc to clear, live count beside it. */
import { useRef } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

/**
 * A rounded search input. `summary` sits to the right of the field and is announced politely, so
 * filtering feels like something happened rather than a silent re-render.
 */
export function SearchField({
  value,
  onChange,
  label,
  placeholder,
  summary,
  clearLabel = "Effacer la recherche",
  stopEscapePropagation = false,
  width = "w-[260px]",
  touchFriendly = false,
  id,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  /** accessible name of the input, also used for the clear button */
  label: string;
  placeholder: string;
  summary?: React.ReactNode;
  clearLabel?: string;
  stopEscapePropagation?: boolean;
  width?: string;
  touchFriendly?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-wrap items-center gap-[10px]">
      <div
        className={`relative flex h-[32px] ${touchFriendly ? "min-h-[42px] clinical-touch" : ""} ${width} max-w-full items-center rounded-[10px] border border-[#75808f] bg-white transition-[border-color,box-shadow] focus-within:border-[#232c44] focus-within:ring-2 focus-within:ring-[#232c44]`}
      >
        <Search aria-hidden="true" strokeWidth={1.75} className="ml-[10px] size-[12px] shrink-0 text-[#5c6571]" />
        <Input
          ref={input}
          id={id}
          type="search"
          data-composite-search
          aria-label={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            if (stopEscapePropagation) event.stopPropagation();
            onChange("");
            input.current?.blur();
          }}
          placeholder={placeholder}
          className={`h-full w-full rounded-none border-0 bg-transparent px-[8px] py-0 shadow-none focus-visible:ring-0 font-text text-[13px] leading-none tracking-[-0.01em] text-[#0b1020] outline-none [&::-webkit-search-cancel-button]:appearance-none placeholder:text-[#687484] ${touchFriendly ? "min-h-[40px] text-[16px] sm:text-[13px]" : ""}`}
        />
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={clearLabel}
            onClick={() => {
              onChange("");
              input.current?.focus();
            }}
            className={`${touchFriendly ? "clinical-touch header-icon-action !size-[36px] min-w-[36px]" : "size-[16px]"} mr-[7px] flex shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#e6ebf2] font-text text-[13px] leading-none text-[#5c626b] transition-colors hover:bg-[#d9e0ea] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#232c44]`}
          >
            <X aria-hidden="true" className="size-[10px]" strokeWidth={1.75} />
          </Button>
        )}
      </div>

      {summary && (
        <p
          aria-live="polite"
          className="font-text text-[12px] leading-none tracking-[-0.01em] text-[#5c6571]"
        >
          {summary}
        </p>
      )}
    </div>
  );
}
