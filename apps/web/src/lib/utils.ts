import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Our theme names (globals.css @theme), so a className like `rounded-card` replaces a component's `rounded-ctl`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      radius: ["panel", "card", "ctl"],
      shadow: ["card", "raised"],
      ease: ["brand", "bounce"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
