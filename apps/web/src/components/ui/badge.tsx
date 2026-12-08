import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// docs/11-design.md §5: .chip (dash.css). Always carries a word; the dot alone never means anything (§9).
const badgeVariants = cva(
  "inline-flex min-h-[26px] w-fit max-w-full shrink-0 items-center gap-1.5 overflow-hidden rounded-full px-2.5 py-[3px] text-[12.5px] font-semibold whitespace-nowrap before:size-[7px] before:shrink-0 before:rounded-full before:bg-current before:content-['']",
  {
    variants: {
      variant: {
        ok: "bg-mint-tint text-[#22694F]",
        warn: "bg-sun-tint text-[#7A5200]",
        bad: "bg-coral-strong text-white",
        off: "bg-[#EFE8DA] text-ink-2",
        info: "bg-blue-tint text-[#1F47B0]",
      },
    },
    defaultVariants: { variant: "off" },
  },
);

function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
