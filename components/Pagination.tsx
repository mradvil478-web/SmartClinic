"use client";

/* The page browser used by the list pages. */
import { Tooltip } from "./Tooltip";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** 1 2 3 … 12, and 1 … 5 6 7 … 12 once the reader is in the middle of a long run. */
function pageList(page: number, pages: number): (number | "gap")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1);

  const near = new Set([page - 1, page, page + 1]);
  const edge = pages - 2;
  if (page <= 3) [2, 3].forEach((n) => near.add(n));
  if (page >= edge) [edge, edge + 1].forEach((n) => near.add(n));

  const middle = [...near]
    .filter((n) => n > 1 && n < pages)
    .sort((a, b) => a - b);
  return [
    1,
    ...(middle[0] > 2 ? (["gap"] as const) : []),
    ...middle,
    ...(middle[middle.length - 1] < pages - 1 ? (["gap"] as const) : []),
    pages,
  ];
}

const CONTROL =
  "flex size-[30px] cursor-pointer items-center justify-center rounded-field font-text text-[12.5px] font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/**
 * Page browser: a summary on the left, a segmented control on the right. Numbered pages carry
 * `aria-current`, the arrows carry tooltips, and everything stays a 24 px target so the control does
 * not grow with the roster.
 */
export function Pagination({
  page,
  pages,
  onChange,
  label,
  summary,
  touchFriendly = false,
  showTooltips = true,
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
  /** accessible name of the nav landmark */
  label: string;
  /** e.g. "Showing 1–6 of 24" */
  summary?: React.ReactNode;
  touchFriendly?: boolean;
  showTooltips?: boolean;
}) {
  if (!summary && pages <= 1) return null;
  const control = `${CONTROL} ${touchFriendly ? "clinical-touch header-icon-action min-w-[40px] min-h-[40px]" : ""}`;

  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-[8px]">
      {summary && (
        <p className="font-text text-meta leading-none tracking-[-0.01em] text-muted-foreground">
          {summary}
        </p>
      )}

      {pages > 1 && (
        <div className={`ml-auto flex max-w-full items-center gap-[1px] rounded-full bg-[#f7f9fb] p-[2px] ring-inset ring-1 ring-[#e4e9f0] ${touchFriendly ? "flex-wrap" : ""}`}>
          {showTooltips ? <Tooltip label={page === 1 ? "Première page" : "Page précédente"}>
            <button
              type="button"
              aria-label="Page précédente"
              disabled={page === 1}
              onClick={() => onChange(page - 1)}
              className={`${control} text-[#5c626b] hover:bg-white hover:text-navy disabled:cursor-default disabled:text-[#c9cfd8] disabled:hover:bg-transparent`}
            >
              <ChevronLeft aria-hidden="true" className="size-[11px]" strokeWidth={1.75} />
            </button>
          </Tooltip> : <button type="button" aria-label="Page précédente" disabled={page === 1} onClick={() => onChange(page - 1)} className={`${control} text-[#5c626b] hover:bg-white hover:text-navy disabled:cursor-default disabled:text-[#c9cfd8] disabled:hover:bg-transparent`}><ChevronLeft aria-hidden="true" className="size-[11px]" strokeWidth={1.75} /></button>}

          {pageList(page, pages).map((item, index) =>
            item === "gap" ? (
              <span
                key={`gap-${index}`}
                aria-hidden="true"
                className="flex size-[24px] items-center justify-center font-text text-meta leading-none text-muted-foreground"
              >
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-label={`Page ${item}`}
                aria-current={item === page ? "page" : undefined}
                onClick={() => onChange(item)}
                className={`${control} font-text text-meta font-semibold leading-none ${
                  item === page
                    ? "bg-primary text-white shadow-[0_1px_2px_rgba(11,16,32,0.25)]"
                    : "text-[#5c626b] hover:bg-white hover:text-navy"
                }`}
              >
                {item}
              </button>
            ),
          )}

          {showTooltips ? <Tooltip label={page === pages ? "Dernière page" : "Page suivante"}>
            <button
              type="button"
              aria-label="Page suivante"
              disabled={page === pages}
              onClick={() => onChange(page + 1)}
              className={`${control} text-[#5c626b] hover:bg-white hover:text-navy disabled:cursor-default disabled:text-[#c9cfd8] disabled:hover:bg-transparent`}
            >
              <ChevronRight aria-hidden="true" className="size-[11px]" strokeWidth={1.75} />
            </button>
          </Tooltip> : <button type="button" aria-label="Page suivante" disabled={page === pages} onClick={() => onChange(page + 1)} className={`${control} text-[#5c626b] hover:bg-white hover:text-navy disabled:cursor-default disabled:text-[#c9cfd8] disabled:hover:bg-transparent`}><ChevronRight aria-hidden="true" className="size-[11px]" strokeWidth={1.75} /></button>}
        </div>
      )}
    </nav>
  );
}
