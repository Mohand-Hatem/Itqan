"use client";

import { ChevronDown, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

// docs/11-design.md §5: the `.dd-btn` filter ("key: value", sun-tint once a filter is set) and the toolbar's
// `.find` search box (requests.html, courses.html).

export function FilterTrigger({ label, value, set, id, className }: { label: string; value: string; set: boolean; id?: string; className?: string }) {
  return (
    <DropdownMenuTrigger
      id={id}
      className={cn(
        "group inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border-2 border-line bg-paper ps-3.5 pe-3 text-sm text-ink outline-none transition-[border-color,background-color,box-shadow] duration-180 hover:border-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue aria-expanded:border-ink aria-expanded:shadow-[0_0_0_4px_var(--sun-tint)]",
        set && "border-ink bg-sun-tint",
        className,
      )}
    >
      {label && <span className="text-ink-2">{label}</span>}
      <span className="font-semibold">{value}</span>
      <ChevronDown aria-hidden className="size-[17px] text-ink-2 transition-[rotate] duration-200 ease-brand group-aria-expanded:rotate-180" />
    </DropdownMenuTrigger>
  );
}

/** The label is 220px wide; the caller says from which width it fills the toolbar's row instead. */
export function FindBox({
  label,
  className,
  ...props
}: { label: string } & Omit<React.ComponentProps<"input">, "type">) {
  return (
    <label className={cn("relative w-[220px]", className)}>
      <span className="sr-only">{label}</span>
      <Search aria-hidden className="pointer-events-none absolute start-3.5 top-1/2 size-[17px] -translate-y-1/2 text-ink-3" />
      <input
        type="search"
        autoComplete="off"
        className="min-h-[42px] w-full rounded-xl border-2 border-line bg-paper ps-10 pe-3.5 text-sm outline-none focus:border-ink"
        {...props}
      />
    </label>
  );
}

/** dash.css `.dd-dot`: a status colour inside a filter or status menu. */
export function StatusDot({ className }: { className: string }) {
  return <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full border-2 border-ink", className)} />;
}

/** Waits `ms` after the last keystroke before searching. */
export function useDebounced<T>(value: T, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}
