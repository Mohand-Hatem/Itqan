import { createFormatter } from "next-intl";
import { describe, expect, it } from "vitest";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { DEFAULT_LOCALE, directionOf, intlLocale, localeOf, LOCALES, resolveLocale } from "./locales";

const keys = (o: object, p = ""): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));

describe("apps/sites i18n (step 11.2.3a)", () => {
  it("defaults to Arabic and supports ar/en only", () => {
    expect(DEFAULT_LOCALE).toBe("ar");
    expect(LOCALES).toEqual(["ar", "en"]);
    expect(resolveLocale("en")).toBe("en");
    expect(resolveLocale("ar")).toBe("ar");
    for (const bad of [undefined, "", "fr", "EN", "../en"]) expect(resolveLocale(bad)).toBe("ar");
  });

  it("sets direction and formatting tag with Arabic-Indic digits", () => {
    expect(directionOf("ar")).toBe("rtl");
    expect(directionOf("en")).toBe("ltr");
    expect(localeOf(intlLocale("ar"))).toBe("ar");
    expect(localeOf(intlLocale("en"))).toBe("en");

    const arFmt = createFormatter({ locale: intlLocale("ar"), timeZone: "UTC" });
    const enFmt = createFormatter({ locale: intlLocale("en"), timeZone: "UTC" });
    expect(arFmt.number(312)).toBe("٣١٢");
    expect(enFmt.number(312)).toBe("312");
  });

  it("has identical non-empty message keys in Arabic and English", () => {
    expect(keys(en).sort()).toEqual(keys(ar).sort());
    for (const msgs of [ar, en]) {
      expect(JSON.stringify(msgs)).not.toMatch(/:""/);
    }
  });
});
