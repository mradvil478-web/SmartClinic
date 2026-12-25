import type { ReactNode } from "react";
import { CircleAlert, Inbox, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

type EmptyStateProps = {
  kind?: "search" | "empty" | "error";
  title: string;
  description?: ReactNode;
  action?: { label: string; onClick: () => void };
  compact?: boolean;
  className?: string;
};

/** Application-level variants of shadcn/ui Empty; actions never imply permission. */
export function EmptyState({ kind = "empty", title, description, action, compact = false, className = "" }: EmptyStateProps) {
  const Icon = kind === "search" ? SearchX : kind === "error" ? CircleAlert : Inbox;
  return <Empty className={`rounded-card border border-dashed border-[#dce3ec] bg-[#f7f9fb] ${compact ? "gap-3 px-3 py-4 md:p-4" : "gap-4 px-4 py-7 md:p-8"} ${className}`}>
    <EmptyHeader role={kind === "error" ? "alert" : "status"} className="gap-2">
      <EmptyMedia variant="icon" aria-hidden="true" className="mb-0 size-9 rounded-full bg-white text-[#596b82] ring-1 ring-inset ring-[#e1e7ef]"><Icon className="size-[18px]" strokeWidth={1.75} /></EmptyMedia>
      <EmptyTitle className="break-words font-text text-body font-semibold leading-[1.35] text-navy">{title}</EmptyTitle>
      {description && <EmptyDescription className="break-words font-text text-label leading-[1.5] text-ink-soft">{description}</EmptyDescription>}
    </EmptyHeader>
    {action && <EmptyContent><Button type="button" variant={null} size={null} onClick={action.onClick} className="clinical-touch min-h-[40px] rounded-full bg-navy px-4 py-2 font-text text-label font-semibold text-white hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">{action.label}</Button></EmptyContent>}
  </Empty>;
}
