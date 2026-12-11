import type { PublicSettingsResponse } from "@itqan/shared";
import { NextIntlClientProvider } from "next-intl";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { intlLocale, type Locale } from "@/i18n/locales";
import { AlAwalAbout } from "./al-awal/about";
import { AlAwalHome } from "./al-awal/home";
import { AlAwalHowItWorks } from "./al-awal/how-it-works";
import { ClassicAbout } from "./classic/about";
import { ClassicHome } from "./classic/home";
import { ClassicHowItWorks } from "./classic/how-it-works";
import { whatsappHref } from "./shared/whatsapp-href";

const sampleSite: PublicSettingsResponse = {
  name: "الأول في الرياضيات",
  branding: {
    logoUrl: null,
    faviconUrl: null,
    primaryColor: "#0D3B46",
    secondaryColor: "#D97706",
  },
  hero: { title: "", subtitle: "", imageUrl: null },
  pages: {
    aboutHtml: "<p>Welcome to our <strong>academy</strong>.</p>",
    howItWorksHtml: "<p>Redeem your code to begin.</p>",
  },
  contact: {
    email: "hello@al-awal.example",
    phone: "+966500000000",
    whatsapp: "+966 50 000 0000",
    address: "Riyadh",
  },
  social: {
    facebook: null,
    youtube: "https://youtube.com/@example",
    instagram: null,
    telegram: null,
    tiktok: null,
    x: null,
  },
  locale: "ar",
  timezone: "Africa/Cairo",
  site: { template: "al-awal" },
};

function renderWithIntl(locale: Locale, node: React.ReactElement): string {
  return renderToStaticMarkup(
    createElement(NextIntlClientProvider, {
      locale: intlLocale(locale),
      timeZone: "UTC",
      messages: locale === "ar" ? ar : en,
      children: node,
    }),
  );
}

describe("public site templates (step 11.2.3b)", () => {
  it("renders al-awal Home, About, and How It Works in AR and EN without guardian consent (ADR-017)", () => {
    for (const locale of ["ar", "en"] as const) {
      const home = renderWithIntl(locale, createElement(AlAwalHome, { site: sampleSite }));
      const about = renderWithIntl(locale, createElement(AlAwalAbout, { site: sampleSite }));
      const how = renderWithIntl(locale, createElement(AlAwalHowItWorks, { site: sampleSite }));

      for (const html of [home, about, how]) {
        expect(html).not.toContain("ولي أمر");
        expect(html).not.toContain("guardian");
        expect(html).not.toContain("أقل من 18");
      }

      expect(home).toContain("f(x, y) = x² − y² + sin(xy)");
      expect(home).toContain("wa.me/966500000000");
      expect(about).toContain("hello@al-awal.example");
      expect(how).toContain("XXXX-XXXX-XXXX");
    }
  });

  it("renders classic fallback driven purely by GET /public/settings", () => {
    const classicSite: PublicSettingsResponse = {
      ...sampleSite,
      name: "Physics Academy",
      hero: { title: "Master Physics", subtitle: "Structured lessons", imageUrl: null },
      site: { template: "classic" },
    };
    const home = renderWithIntl("en", createElement(ClassicHome, { site: classicSite }));
    const about = renderWithIntl("en", createElement(ClassicAbout, { site: classicSite }));
    const how = renderWithIntl("en", createElement(ClassicHowItWorks, { site: classicSite }));

    expect(home).toContain("Master Physics");
    expect(home).toContain("Structured lessons");
    expect(home).toContain("https://youtube.com/@example");
    expect(about).toContain('<strong class="font-semibold">academy</strong>');
    expect(how).toContain("Redeem your code to begin.");
  });

  it("formats WhatsApp links safely", () => {
    expect(whatsappHref("+966 55-123-4567", "Hi")).toBe("https://wa.me/966551234567?text=Hi");
    expect(whatsappHref("", "Hi")).toBe("https://wa.me/?text=Hi");
  });
});
