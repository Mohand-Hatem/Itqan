import * as React from "react";
import { cn } from "@/lib/utils";

// docs/11-design.md §5: .input (itqan.css). Focus: ink border + sun-tint ring; invalid (aria-invalid): coral border + coral-tint ring.
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "min-h-13.5 w-full min-w-0 rounded-ctl border-2 border-line bg-paper px-4.5 text-base text-ink caret-coral transition-[border-color,box-shadow,background-color] duration-180 outline-none placeholder:text-ink-3 hover:border-[#d9c69a] focus:border-ink focus:bg-white focus:shadow-[0_0_0_4px_var(--sun-tint)] aria-invalid:border-coral aria-invalid:shadow-[0_0_0_4px_var(--coral-tint)] disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
