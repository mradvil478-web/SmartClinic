import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { STATUS_TONE_CLASS, type StatusTone } from "@/lib/ui-status";
import { cn } from "@/lib/utils";

/** Consistent text and colour for domain statuses, including those outside a list. */
export function StatusBadge({ tone, children, className }: { tone: StatusTone; children: ReactNode; className?: string }) {
  return <Badge variant="outline" className={cn("max-w-full whitespace-normal break-words rounded-full border-0 px-[8px] py-[4px] text-[12px] font-semibold leading-[1.2]", STATUS_TONE_CLASS[tone], className)}>{children}</Badge>;
}
