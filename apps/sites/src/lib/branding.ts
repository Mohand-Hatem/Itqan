// Step 11.2.3a (docs/11-design.md §12.2): maps academy branding colors from GET /public/settings
// onto the --site-* CSS custom properties with WCAG AA text contrast calculation.
import type { CSSProperties } from "react";
import type { PublicSettingsResponse } from "@itqan/shared";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const DEFAULT_BRAND_TOKENS = {
  primary: "#0D3B46",
  primaryHover: "#00252D",
  boardDeep: "#07262E",
  boardBorder: "#195361",
  onPrimary: "#FFFFFF",
  accent: "#D97706",
  accentStrong: "#B45309",
  onAccent: "#1B1C1A",
} as const;

const LIGHT_INK = "#FFFFFF";
const DARK_INK = "#1B1C1A";

function parseHex(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((c) => c.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

function mix(hex: string, target: [number, number, number], amount: number): string {
  const [r, g, b] = parseHex(hex);
  return toHex(r + (target[0] - r) * amount, g + (target[1] - g) * amount, b + (target[2] - b) * amount);
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/** Picks #FFFFFF or #1B1C1A, whichever yields higher contrast on `backgroundHex`. */
export function accessibleTextOn(backgroundHex: string): "#FFFFFF" | "#1B1C1A" {
  return contrastRatio(LIGHT_INK, backgroundHex) >= contrastRatio(DARK_INK, backgroundHex) ? LIGHT_INK : DARK_INK;
}

export function isValidHexColor(value: string | null | undefined): value is string {
  return typeof value === "string" && HEX_COLOR_RE.test(value);
}

export type BrandCssVars = Record<
  | "--site-primary"
  | "--site-primary-hover"
  | "--site-board-deep"
  | "--site-board-border"
  | "--site-on-primary"
  | "--site-accent"
  | "--site-accent-strong"
  | "--site-on-accent",
  string
>;

/**
 * Produces the CSS custom property map for an academy's branding.
 * Invalid or null colors fall back to the exact Round-2 defaults (docs/11-design.md §12.2).
 */
export function brandTokensOf(branding?: Partial<PublicSettingsResponse["branding"]> | null): BrandCssVars {
  const hasPrimary = isValidHexColor(branding?.primaryColor);
  const hasSecondary = isValidHexColor(branding?.secondaryColor);

  const primary = hasPrimary ? branding!.primaryColor!.toUpperCase() : DEFAULT_BRAND_TOKENS.primary;
  const primaryHover = hasPrimary ? mix(primary, [0, 0, 0], 0.25) : DEFAULT_BRAND_TOKENS.primaryHover;
  const boardDeep = hasPrimary ? mix(primary, [0, 0, 0], 0.45) : DEFAULT_BRAND_TOKENS.boardDeep;
  const boardBorder = hasPrimary ? mix(primary, [255, 255, 255], 0.12) : DEFAULT_BRAND_TOKENS.boardBorder;
  const onPrimary = hasPrimary ? accessibleTextOn(primary) : DEFAULT_BRAND_TOKENS.onPrimary;

  const accent = hasSecondary ? branding!.secondaryColor!.toUpperCase() : DEFAULT_BRAND_TOKENS.accent;
  const accentStrong = hasSecondary ? mix(accent, [0, 0, 0], 0.18) : DEFAULT_BRAND_TOKENS.accentStrong;
  const onAccent = hasSecondary ? accessibleTextOn(accent) : DEFAULT_BRAND_TOKENS.onAccent;

  return {
    "--site-primary": primary,
    "--site-primary-hover": primaryHover,
    "--site-board-deep": boardDeep,
    "--site-board-border": boardBorder,
    "--site-on-primary": onPrimary,
    "--site-accent": accent,
    "--site-accent-strong": accentStrong,
    "--site-on-accent": onAccent,
  };
}

export function brandStyleOf(branding?: Partial<PublicSettingsResponse["branding"]> | null): CSSProperties {
  return brandTokensOf(branding) as CSSProperties;
}
