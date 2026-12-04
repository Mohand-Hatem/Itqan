"use client";

import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

// docs/11-design.md §5: .switch (dash.css). A 44×26 track with an ink border, sun when on; the thumb slides
// along the reading direction. Pass children for a visible label beside the track, else an aria-label.
function Switch({ className, children, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "group inline-flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg text-sm text-ink outline-none focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-blue disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
      {...props}
    >
      <span className="relative h-[26px] w-11 flex-none rounded-full border-2 border-ink bg-paper transition-colors duration-180 group-data-[state=checked]:bg-sun">
        <SwitchPrimitive.Thumb className="absolute start-[3px] top-[3px] size-4 rounded-full bg-ink transition-[inset-inline-start] duration-200 ease-brand data-[state=checked]:start-[21px]" />
      </span>
      {children}
    </SwitchPrimitive.Root>
  );
}

export { Switch };
