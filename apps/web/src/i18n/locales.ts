// Step 3.3 (docs/11-design.md §7): Arabic first, English second. The choice lives in a cookie, not the URL.
export const LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ar";
export const LOCALE_COOKIE = "NEXT_LOCALE";

/** Any value we don't support (missing, tampered, "fr") falls back to Arabic. */
export function resolveLocale(value: string | undefined): Locale {
  return (LOCALES as readonly string[]).includes(value ?? "") ? (value as Locale) : DEFAULT_LOCALE;
}

/**
 * The tag next-intl formats with. Plain "ar" now gives 0–9 in current ICU; the design wants ٠–٩
 * (docs/11-design.md §7), so Arabic asks for the "arab" numbering system explicitly.
 */
export function intlLocale(locale: Locale): string {
  return locale === "ar" ? "ar-u-nu-arab" : locale;
}

/** Back from a formatting tag ("ar-u-nu-arab") to our locale ("ar"). */
export function localeOf(tag: string): Locale {
  return resolveLocale(new Intl.Locale(tag).language);
}

export function directionOf(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}
