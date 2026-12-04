import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * docs/11-design.md §6, the screens' `.empty` panel (analytics.html): icon bubble, title, one line of text,
 * and the next action ("add your first course"). Each page passes its own words and action.
 */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid justify-items-center gap-2.5 px-3 py-7 text-center", className)}>
      <span className="grid size-14 place-items-center rounded-full bg-sun-tint">
        <Icon aria-hidden className="size-[26px]" />
      </span>
      <b className="font-display text-lg">{title}</b>
      {children && <p className="max-w-[40ch] text-sm text-ink-2">{children}</p>}
      {action}
    </div>
  );
}
