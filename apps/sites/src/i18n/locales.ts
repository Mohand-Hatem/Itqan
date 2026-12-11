// Step 11.2.3a (docs/11-design.md §12.3): Arabic first, English second. Stored in NEXT_LOCALE cookie.
export const LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ar";
export const LOCALE_COOKIE = "NEXT_LOCALE";

/** Any value we don't support (missing, tampered, "fr") falls back to Arabic. */
export function resolveLocale(value: string | undefined): Locale {
  return (LOCALES as readonly string[]).includes(value ?? "") ? (value as Locale) : DEFAULT_LOCALE;
}

/** Arabic formats with Arabic-Indic digits (٠–٩) per docs/11-design.md §7 & §12.3. */
export function intlLocale(locale: Locale): string {
  return locale === "ar" ? "ar-u-nu-arab" : locale;
}

export function localeOf(tag: string): Locale {
  return resolveLocale(new Intl.Locale(tag).language);
}

export function directionOf(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}
