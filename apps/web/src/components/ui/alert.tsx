import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// docs/11-design.md §5: .banner and .banner.danger (itqan.css). An optional leading icon is 40px; a button goes inside AlertDescription.
const alertVariants = cva(
  "grid w-full items-start gap-y-0.5 rounded-card border-2 px-4.5 py-4 text-start has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-3.5 *:[svg]:row-span-2 *:[svg:not([class*='size-'])]:size-10 animate-in fade-in-0 zoom-in-96 duration-400 ease-brand",
  {
    variants: {
      variant: {
        default: "border-ink bg-paper",
        danger: "border-coral bg-[#FFF1EC]",
        // login.html `.banner.ok`
        ok: "border-mint bg-mint-tint",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

function Alert({ className, variant, ...props }: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return <div data-slot="alert" role="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-title" className={cn("font-display text-[17px] leading-snug font-bold", className)} {...props} />;
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn("text-[14.5px] text-ink-2 [&_[data-slot=button]]:mt-3", className)}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription };
