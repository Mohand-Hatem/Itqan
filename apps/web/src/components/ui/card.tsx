import * as React from "react";
import { cn } from "@/lib/utils";

// docs/11-design.md §5: .panel, .panel-head, its h3 and .sub (dash.css). Anything after the title in the header sits at the far end.
function Card({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      data-slot="card"
      className={cn("min-w-0 rounded-card bg-paper px-5.5 py-5 text-ink shadow-card", className)}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-header" className={cn("mb-3.5 flex flex-wrap items-center gap-2.5", className)} {...props} />;
}

function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 data-slot="card-title" className={cn("me-auto text-lg font-bold", className)} {...props} />;
}

function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="card-description" className={cn("-mt-1.5 w-full text-[13.5px] text-ink-2", className)} {...props} />;
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={className} {...props} />;
}

export { Card, CardHeader, CardTitle, CardDescription, CardContent };
