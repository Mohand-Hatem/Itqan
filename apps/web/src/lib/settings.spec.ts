import type { TenantSettingsResponse } from "@itqan/shared";
import { describe, expect, it } from "vitest";
import {
  darkTextReads,
  draftErrors,
  htmlToText,
  INK,
  settingsPatch,
  textOn,
  textToHtml,
  toDraft,
} from "./settings";

const saved: TenantSettingsResponse = {
  name: "الفيزياء مع أ. كريم",
  branding: {
    logoAssetId: null,
    faviconAssetId: null,
    primaryColor: "#FFC22E",
    secondaryColor: null,
  },
  hero: { title: "Physics, step by step", subtitle: "", imageAssetId: null },
  pages: { aboutHtml: "<p>Teaching for 12 years.</p>", howItWorksHtml: "" },
  contact: { email: "", phone: "", whatsapp: "", address: "" },
  social: {
    facebook: "https://facebook.com/k",
    youtube: null,
    instagram: null,
    telegram: null,
    tiktok: null,
    x: null,
  },
  locale: "ar",
  timezone: "Africa/Cairo",
  defaultMaxDevices: 1,
  site: { template: "classic" },
  siteHost: "karim.localhost",
  urls: { logo: null, favicon: null, heroImage: null },
};

describe("toDraft and settingsPatch (the save bar)", () => {
  it("turns the stored settings into form values: empty text for no colour or link, page HTML as plain text", () => {
    const d = toDraft(saved);
    expect(d.branding).toMatchObject({ primaryColor: "#FFC22E", secondaryColor: "" });
    expect(d.social).toMatchObject({ facebook: "https://facebook.com/k", youtube: "" });
    expect(d.pages).toEqual({ about: "Teaching for 12 years.", howItWorks: "" });
  });

  it("sends nothing when nothing changed", () => {
    expect(settingsPatch(toDraft(saved), toDraft(saved))).toBeNull();
  });

  it("sends only the parts that changed, each part whole, with empty values as null", () => {
    const before = toDraft(saved);
    const draft = toDraft(saved);
    draft.name = "  Physics with Karim  ";
    draft.branding.secondaryColor = "#3F9D7B";
    draft.social.facebook = "";
    draft.defaultMaxDevices = 2;
    expect(settingsPatch(before, draft)).toEqual({
      name: "Physics with Karim",
      branding: {
        logoAssetId: null,
        faviconAssetId: null,
        primaryColor: "#FFC22E",
        secondaryColor: "#3F9D7B",
      },
      social: {
        facebook: null,
        youtube: null,
        instagram: null,
        telegram: null,
        tiktok: null,
        x: null,
      },
      defaultMaxDevices: 2,
    });
  });

  it("sends both pages as HTML when one page's text changed", () => {
    const before = toDraft(saved);
    const draft = toDraft(saved);
    draft.pages.howItWorks = "1. Get your code\n2. Sign up";
    expect(settingsPatch(before, draft)).toEqual({
      pages: {
        aboutHtml: "<p>Teaching for 12 years.</p>",
        howItWorksHtml: "<ol><li>Get your code</li><li>Sign up</li></ol>",
      },
    });
  });
});

describe("draftErrors (the API's own checks, per field)", () => {
  it("names each field the API would refuse", () => {
    const d = toDraft(saved);
    d.name = " ";
    d.branding.primaryColor = "#FFF";
    d.social.youtube = "http://youtube.com/k";
    d.contact.email = "not-an-email";
    d.hero.title = "x".repeat(121);
    d.timezone = "Mars/Base";
    expect([...draftErrors(d)].sort()).toEqual([
      "branding.primaryColor",
      "contact.email",
      "hero.title",
      "name",
      "social.youtube",
      "timezone",
    ]);
  });

  it("is empty for good values", () => {
    expect(draftErrors(toDraft(saved)).size).toBe(0);
  });
});

describe("textToHtml and htmlToText (About pages, plain text)", () => {
  it("makes paragraphs from blank-line breaks, keeping single line breaks", () => {
    expect(textToHtml("First line\nsame paragraph\n\nSecond")).toBe(
      "<p>First line<br>same paragraph</p><p>Second</p>",
    );
  });

  it("makes numbered lines (Latin or Arabic digits) an ordered list and dash lines a bullet list", () => {
    expect(textToHtml("١. اشترِ الملزمة\n٢. أنشئ حسابك")).toBe(
      "<ol><li>اشترِ الملزمة</li><li>أنشئ حسابك</li></ol>",
    );
    expect(textToHtml("- one\n• two")).toBe("<ul><li>one</li><li>two</li></ul>");
  });

  it("escapes HTML the teacher types and links web addresses", () => {
    expect(textToHtml("<b>hi</b> & see https://example.com/a?b=1")).toBe(
      '<p>&lt;b&gt;hi&lt;/b&gt; &amp; see <a href="https://example.com/a?b=1">https://example.com/a?b=1</a></p>',
    );
  });

  it("reads stored HTML back as the same text", () => {
    const text =
      "Intro line\nmore\n\n1. one\n2. two\n\n- a\n- b\n\nVisit https://example.com & <more>";
    expect(htmlToText(textToHtml(text))).toBe(text);
  });

  it("reads other kept tags as plain text", () => {
    expect(
      htmlToText(
        '<h2>Title</h2><p><strong>Bold</strong> and <a href="https://x.com" rel="noopener nofollow">site</a></p>',
      ),
    ).toBe("Title\n\nBold and site (https://x.com)");
  });
});

describe("darkTextReads and textOn (colour preview)", () => {
  it("says whether the dark text reads on the main colour (4.5:1)", () => {
    expect(darkTextReads("#FFC22E")).toBe(true);
    expect(darkTextReads("#1F47B0")).toBe(false);
  });

  it("picks white or dark text for the second colour, whichever reads better", () => {
    expect(textOn("#3F9D7B")).toBe(INK);
    expect(textOn("#1F47B0")).toBe("#FFFFFF");
  });
});
