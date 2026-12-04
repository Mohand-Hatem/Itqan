import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

// docs/11-design.md §5: .btn, .btn-light, .btn-ghost, .btn-sm (itqan.css); .ibtn, .round (dash.css); .icon-btn (itqan.css).
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2.5 whitespace-nowrap no-underline select-none transition-[transform,box-shadow,background-color,color] duration-180 ease-brand disabled:cursor-progress disabled:opacity-85 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "min-h-13 rounded-ctl border-2 border-ink bg-sun px-6.5 font-display text-lg leading-none font-bold text-ink shadow-[0_3px_0_var(--ink)] not-disabled:hover:-translate-y-0.5 not-disabled:hover:bg-honey not-disabled:hover:shadow-[0_5px_0_var(--ink)] not-disabled:active:translate-y-0.5 not-disabled:active:shadow-[0_1px_0_var(--ink)] active:duration-60 [&_svg:not([class*='size-'])]:size-[19px]",
        light:
          "min-h-13 rounded-ctl border-2 border-ink bg-paper px-6.5 font-display text-lg leading-none font-bold text-ink shadow-[0_3px_0_var(--ink)] not-disabled:hover:-translate-y-0.5 not-disabled:hover:bg-sun-tint not-disabled:hover:shadow-[0_5px_0_var(--ink)] not-disabled:active:translate-y-0.5 not-disabled:active:shadow-[0_1px_0_var(--ink)] active:duration-60 [&_svg:not([class*='size-'])]:size-[19px]",
        // .btn-danger.solid (code-batch.html): the confirm button of a destructive dialog.
        danger:
          "min-h-13 rounded-ctl border-2 border-ink bg-[#B8341A] px-6.5 font-display text-lg leading-none font-bold text-white shadow-[0_3px_0_var(--ink)] not-disabled:hover:-translate-y-0.5 not-disabled:hover:bg-[#A02C15] not-disabled:hover:shadow-[0_5px_0_var(--ink)] not-disabled:active:translate-y-0.5 not-disabled:active:shadow-[0_1px_0_var(--ink)] active:duration-60 [&_svg:not([class*='size-'])]:size-[19px]",
        ghost:
          "min-h-13 rounded-ctl border-2 border-transparent px-3.5 font-display text-base leading-none font-bold text-ink underline decoration-2 underline-offset-6 not-disabled:hover:bg-sun-tint [&_svg:not([class*='size-'])]:size-[19px]",
        // Icon-only buttons: each needs an aria-label.
        icon: "size-10 rounded-[10px] text-ink-2 not-disabled:hover:bg-sun-tint not-disabled:hover:text-ink aria-expanded:bg-sun-tint aria-expanded:text-ink [&_svg:not([class*='size-'])]:size-[19px]",
        round:
          "relative size-12 rounded-full bg-paper text-ink shadow-card not-disabled:hover:bg-sun-tint [&_svg:not([class*='size-'])]:size-[21px]",
        mint: "size-11 rounded-xl bg-mint text-white not-disabled:hover:-translate-y-0.5 not-disabled:hover:bg-[#348a6b] [&_svg:not([class*='size-'])]:size-[22px]",
      },
      size: {
        default: "",
        // Only for primary, light and ghost.
        sm: "min-h-11 rounded-xl px-4 text-[15.5px]",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  busy = false,
  disabled,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** Shows the spinner and blocks clicks while a request runs. */
    busy?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={busy || disabled}
      aria-busy={busy || undefined}
      {...props}
    >
      {/* asChild: Slot takes exactly one child, so no spinner beside it. */}
      {asChild ? (
        children
      ) : (
        <>
          {busy && <span aria-hidden className="size-[18px] animate-spin rounded-full border-[2.5px] border-ink border-e-transparent" />}
          {children}
        </>
      )}
    </Comp>
  );
}

export { Button, buttonVariants };
