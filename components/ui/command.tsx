"use client";

import * as React from "react";
import { Command as CommandPrimitive } from "cmdk";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>) {
  return <CommandPrimitive data-slot="command" className={cn("flex w-full flex-col overflow-hidden rounded-md bg-white text-[#232c44]", className)} {...props} />;
}
function CommandInput({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Input>) {
  return <div className="border-b border-[#e8edf3] p-2">
    <div data-slot="command-search" className="flex min-w-0 items-center gap-2 rounded-[10px] border border-[#c5cfdb] bg-[#f8fafc] px-3 transition-colors focus-within:border-[#315477] focus-within:bg-white">
      <Search aria-hidden="true" className="size-4 shrink-0 text-[#59697c]" />
      <CommandPrimitive.Input data-slot="command-input" className={cn("clinical-touch h-10 min-w-0 w-full bg-transparent text-[16px] text-[#17233b] outline-none placeholder:text-[#59697c] sm:text-sm", className)} {...props} />
    </div>
  </div>;
}
function CommandList({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.List>) {
  return <CommandPrimitive.List data-slot="command-list" className={cn("max-h-[min(240px,var(--radix-popover-content-available-height))] overflow-y-auto overscroll-contain p-1", className)} {...props} />;
}
function CommandEmpty({ children, className, ...props }: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return <CommandPrimitive.Empty className={cn("px-3 py-4 text-sm text-[#59626e]", className)} {...props}><div role="option" aria-disabled="true" aria-selected="false" aria-live="polite">{children}</div></CommandPrimitive.Empty>;
}
function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return <CommandPrimitive.Item data-slot="command-item" className={cn("clinical-touch flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm outline-none data-[selected=true]:bg-[#eef4fb] data-[selected=true]:text-[#1e3d8f]", className)} {...props}/>;
}
export { Command, CommandInput, CommandList, CommandEmpty, CommandItem };
