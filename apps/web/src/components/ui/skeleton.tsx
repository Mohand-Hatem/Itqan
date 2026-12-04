import { cn } from "@/lib/utils";

// docs/11-design.md §6: loading blocks in --line with a slow pulse, in place of the real content.
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" aria-hidden className={cn("animate-pulse rounded-ctl bg-line", className)} {...props} />;
}

export { Skeleton };
