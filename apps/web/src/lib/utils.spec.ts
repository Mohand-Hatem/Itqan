// Step 3.4: a className passed to a component replaces the component's own value, including our theme names.
import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("lets the later class win for our radius, shadow and easing names", () => {
    expect(cn("rounded-ctl", "rounded-card")).toBe("rounded-card");
    expect(cn("rounded-full", "rounded-ctl")).toBe("rounded-ctl");
    expect(cn("shadow-card", "shadow-none")).toBe("shadow-none");
    expect(cn("shadow-raised", "shadow-card")).toBe("shadow-card");
    expect(cn("ease-brand", "ease-bounce")).toBe("ease-bounce");
  });

  it("keeps classes that set different things", () => {
    expect(cn("font-display", "font-bold")).toBe("font-display font-bold");
    expect(cn("text-ink", "text-lg")).toBe("text-ink text-lg");
    expect(cn("bg-sun", false, undefined, "px-4")).toBe("bg-sun px-4");
  });
});
