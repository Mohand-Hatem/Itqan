"use client";

import * as React from "react";
import { Avatar as AvatarPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

// docs/11-design.md §5: .avatar and the role drawings (dash.css, shared/avatars → public/avatars).
// The initial letter is the fallback while the drawing loads or when there is none.
export type AvatarKind = "teacher" | "assistant" | "student";

function Avatar({
  className,
  kind,
  initial,
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Root> & { kind?: AvatarKind; initial: string }) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      className={cn(
        "relative grid size-[42px] shrink-0 place-items-center overflow-hidden rounded-full border-2 border-ink bg-sun font-display text-lg leading-none font-extrabold select-none",
        className,
      )}
      {...props}
    >
      {kind && <AvatarPrimitive.Image src={`/avatars/${kind}.svg`} alt="" className="size-full bg-paper object-cover" />}
      <AvatarPrimitive.Fallback delayMs={kind ? 300 : 0}>{initial}</AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}

export { Avatar };
