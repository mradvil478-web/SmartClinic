"use client";

import * as React from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";

const Popover = PopoverPrimitive.Root;
const PopoverTrigger = PopoverPrimitive.Trigger;

// The container keeps the portal within the owning dialog, but outside its scrolling area.
function PopoverContent({ className, align = "start", sideOffset = 4, container, ...props }: React.ComponentProps<typeof PopoverPrimitive.Content> & {container?: HTMLElement | null}) {
  return <PopoverPrimitive.Portal container={container}><PopoverPrimitive.Content data-slot="popover-content" align={align} sideOffset={sideOffset}
    className={cn("z-[80] w-auto max-w-[calc(100vw-32px)] rounded-xl border border-[#dce3ec] bg-white text-[#232c44] shadow-[0_16px_40px_-12px_rgba(16,24,40,0.35)] outline-none", className)} {...props} /></PopoverPrimitive.Portal>;
}
export { Popover, PopoverTrigger, PopoverContent };
