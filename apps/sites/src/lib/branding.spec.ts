import { describe, expect, it } from "vitest";
import {
  accessibleTextOn,
  brandTokensOf,
  contrastRatio,
  DEFAULT_BRAND_TOKENS,
  isValidHexColor,
} from "./branding";

describe("academy branding tokens (step 11.2.3a)", () => {
  it("returns exact Round-2 al-awal defaults when academy colors are null or omitted", () => {
    expect(brandTokensOf(null)).toEqual({
      "--site-primary": DEFAULT_BRAND_TOKENS.primary,
      "--site-primary-hover": DEFAULT_BRAND_TOKENS.primaryHover,
      "--site-board-deep": DEFAULT_BRAND_TOKENS.boardDeep,
      "--site-board-border": DEFAULT_BRAND_TOKENS.boardBorder,
      "--site-on-primary": DEFAULT_BRAND_TOKENS.onPrimary,
      "--site-accent": DEFAULT_BRAND_TOKENS.accent,
      "--site-accent-strong": DEFAULT_BRAND_TOKENS.accentStrong,
      "--site-on-accent": DEFAULT_BRAND_TOKENS.onAccent,
    });
  });

  it("enforces WCAG AA contrast (>= 4.5:1) for default primary and accent", () => {
    expect(contrastRatio(DEFAULT_BRAND_TOKENS.primary, DEFAULT_BRAND_TOKENS.onPrimary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(DEFAULT_BRAND_TOKENS.accent, DEFAULT_BRAND_TOKENS.onAccent)).toBeGreaterThanOrEqual(4.5);
    // White on #D97706 fails AA (~3.2:1); dark ink #1B1C1A must be chosen.
    expect(accessibleTextOn("#D97706")).toBe("#1B1C1A");
    expect(accessibleTextOn("#0D3B46")).toBe("#FFFFFF");
  });

  it("derives hover/board tokens and accessible foregrounds for custom academy colors", () => {
    const tokens = brandTokensOf({ primaryColor: "#1e3a8a", secondaryColor: "#ffc22e" });
    expect(tokens["--site-primary"]).toBe("#1E3A8A");
    expect(tokens["--site-on-primary"]).toBe("#FFFFFF");
    expect(tokens["--site-primary-hover"]).not.toBe("#1E3A8A");
    expect(tokens["--site-board-deep"]).not.toBe("#1E3A8A");
    expect(tokens["--site-accent"]).toBe("#FFC22E");
    expect(tokens["--site-on-accent"]).toBe("#1B1C1A");

    const lightPrimary = brandTokensOf({ primaryColor: "#facc15", secondaryColor: "#14532d" });
    expect(lightPrimary["--site-on-primary"]).toBe("#1B1C1A");
    expect(lightPrimary["--site-on-accent"]).toBe("#FFFFFF");
  });

  it("rejects malformed or potentially injectable color values and falls back to defaults", () => {
    for (const bad of ["", "#fff", "red", "#0D3B46; background:url(x)", "rgb(0,0,0)", null, undefined]) {
      expect(isValidHexColor(bad)).toBe(false);
    }
    const tokens = brandTokensOf({ primaryColor: "#000; --x:1", secondaryColor: "not-a-hex" });
    expect(tokens["--site-primary"]).toBe(DEFAULT_BRAND_TOKENS.primary);
    expect(tokens["--site-accent"]).toBe(DEFAULT_BRAND_TOKENS.accent);
  });
});
