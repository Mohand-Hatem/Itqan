// Step 3.3: language choice, direction, matching message files and Arabic-Indic digits.
import { createFormatter } from "next-intl";
import { describe, expect, it } from "vitest";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { DEFAULT_LOCALE, directionOf, intlLocale, localeOf, LOCALES, resolveLocale } from "./locales";

const keys = (o: object, p = ""): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));

describe("i18n (step 3.3)", () => {
  it("defaults to Arabic", () => {
    expect(DEFAULT_LOCALE).toBe("ar");
    expect(LOCALES).toEqual(["ar", "en"]);
  });

  it("keeps a supported cookie value and falls back to Arabic for anything else", () => {
    expect(resolveLocale("en")).toBe("en");
    expect(resolveLocale("ar")).toBe("ar");
    for (const bad of [undefined, "", "fr", "EN", "en-US", "../en", "ar;"]) expect(resolveLocale(bad)).toBe("ar");
  });

  it("sets the direction from the language", () => {
    expect(directionOf("ar")).toBe("rtl");
    expect(directionOf("en")).toBe("ltr");
  });

  it("has the same message keys in Arabic and English, none empty", () => {
    expect(keys(en).sort()).toEqual(keys(ar).sort());
    for (const msgs of [ar, en]) {
      const flat = JSON.stringify(msgs);
      expect(flat).not.toMatch(/:""/);
    }
  });

  it("writes numbers and dates with Arabic-Indic digits in Arabic and 0–9 in English", () => {
    const ar = createFormatter({ locale: intlLocale("ar"), timeZone: "UTC" });
    const en = createFormatter({ locale: intlLocale("en"), timeZone: "UTC" });
    expect(ar.number(312)).toBe("٣١٢");
    expect(en.number(312)).toBe("312");
    expect(ar.dateTime(new Date("2026-12-02T00:00:00Z"), { day: "numeric" })).toBe("٢");
  });

  it("maps the formatting tag back to the app locale", () => {
    expect(localeOf(intlLocale("ar"))).toBe("ar");
    expect(localeOf(intlLocale("en"))).toBe("en");
  });
});
