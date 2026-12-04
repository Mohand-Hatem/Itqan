"use client";

import * as React from "react";
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

// docs/11-design.md §5: .seg (dash.css), tabs inside a page. One choice is always on.
function Segmented({
  className,
  value,
  onValueChange,
  ...props
}: Omit<React.ComponentProps<typeof ToggleGroupPrimitive.Root>, "type" | "value" | "onValueChange" | "defaultValue"> & {
  value: string;
  onValueChange: (value: string) => void;
}) {
  return (
    <ToggleGroupPrimitive.Root
      data-slot="segmented"
      type="single"
      value={value}
      // Radix sends "" when the pressed item is clicked again; a segmented control keeps its choice.
      onValueChange={(v) => v && onValueChange(v)}
      className={cn("inline-flex gap-[3px] rounded-xl bg-[#F3EBDA] p-[3px]", className)}
      {...props}
    />
  );
}

function SegmentedItem({ className, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  return (
    <ToggleGroupPrimitive.Item
      data-slot="segmented-item"
      className={cn(
        "inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[9px] px-3.5 text-sm text-ink-2 outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue data-[state=on]:bg-paper data-[state=on]:font-semibold data-[state=on]:text-ink data-[state=on]:shadow-[0_1px_3px_rgba(122,82,0,.2)] [&_svg]:size-4",
        className,
      )}
      {...props}
    />
  );
}

export { Segmented, SegmentedItem };
