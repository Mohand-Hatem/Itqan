import {
  type TenantSettingsPatch,
  TenantSettingsPatchSchema,
  type TenantSettingsResponse,
} from "@itqan/shared";

// The academy settings form on /profile (step 7.12): stored settings ↔ form values, the save bar's patch,
// per-field errors and the colour preview.

export const INK = "#1A1712";

/** The form's values: plain strings for colours and links ("" = none), the About pages as plain text. */
export type SettingsDraft = {
  name: string;
  branding: {
    logoAssetId: string | null;
    faviconAssetId: string | null;
    primaryColor: string;
    secondaryColor: string;
  };
  hero: TenantSettingsResponse["hero"];
  pages: { about: string; howItWorks: string };
  contact: TenantSettingsResponse["contact"];
  social: Record<keyof TenantSettingsResponse["social"], string>;
  locale: TenantSettingsResponse["locale"];
  timezone: string;
  defaultMaxDevices: number;
};

const orEmpty = <T extends Record<string, string | null>>(o: T) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v ?? ""])) as Record<keyof T, string>;
const orNull = <T extends Record<string, string>>(o: T) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.trim() || null])) as Record<
    keyof T,
    string | null
  >;

export function toDraft(s: TenantSettingsResponse): SettingsDraft {
  return {
    name: s.name,
    branding: {
      ...s.branding,
      primaryColor: s.branding.primaryColor ?? "",
      secondaryColor: s.branding.secondaryColor ?? "",
    },
    hero: { ...s.hero },
    pages: { about: htmlToText(s.pages.aboutHtml), howItWorks: htmlToText(s.pages.howItWorksHtml) },
    contact: { ...s.contact },
    social: orEmpty(s.social),
    locale: s.locale,
    timezone: s.timezone,
    defaultMaxDevices: s.defaultMaxDevices,
  };
}

/** Every part of the draft as the API takes it. */
function toPatch(d: SettingsDraft) {
  return {
    name: d.name.trim(),
    branding: {
      ...d.branding,
      primaryColor: d.branding.primaryColor.trim() || null,
      secondaryColor: d.branding.secondaryColor.trim() || null,
    },
    hero: d.hero,
    pages: { aboutHtml: textToHtml(d.pages.about), howItWorksHtml: textToHtml(d.pages.howItWorks) },
    contact: d.contact,
    social: orNull(d.social),
    locale: d.locale,
    timezone: d.timezone,
    defaultMaxDevices: d.defaultMaxDevices,
  } satisfies TenantSettingsPatch;
}

/** The save bar's PATCH body: only the parts that changed (each whole, as the API replaces whole parts), or null. */
export function settingsPatch(
  before: SettingsDraft,
  draft: SettingsDraft,
): TenantSettingsPatch | null {
  const was = toPatch(before);
  const now = toPatch(draft);
  const changed = Object.fromEntries(
    Object.entries(now).filter(
      ([key, value]) => JSON.stringify(value) !== JSON.stringify(was[key as keyof typeof was]),
    ),
  );
  return Object.keys(changed).length ? changed : null;
}

/** The fields the API would refuse, as "part.field" paths (or "name", "timezone"…). */
export function draftErrors(draft: SettingsDraft): Set<string> {
  const parsed = TenantSettingsPatchSchema.safeParse(toPatch(draft));
  return new Set(
    parsed.success ? [] : parsed.error.issues.map((i) => i.path.slice(0, 2).join(".")),
  );
}

// About pages: the teacher writes plain text; blank lines make paragraphs, "1." lines a numbered list, "-" lines a bullet list.

const OL = /^\s*[0-9٠-٩]+[.)]\s+/;
const UL = /^\s*[-•*]\s+/;
const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const linked = (s: string) =>
  escape(s).replace(
    /(https?:\/\/[^\s]+?)([.,!?؟،:;)]*)(?=\s|$)/g,
    (_, url: string, tail: string) => `<a href="${url}">${url}</a>${tail}`,
  );

export function textToHtml(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const lines = block.split("\n").map((l) => l.trim());
      const list = (tag: string, marker: RegExp) =>
        `<${tag}>${lines.map((l) => `<li>${linked(l.replace(marker, ""))}</li>`).join("")}</${tag}>`;
      if (lines.every((l) => OL.test(l))) return list("ol", OL);
      if (lines.every((l) => UL.test(l))) return list("ul", UL);
      return `<p>${lines.map(linked).join("<br>")}</p>`;
    })
    .join("");
}

const decode = (s: string) =>
  s.replace(
    /&(amp|lt|gt|quot|#39|nbsp);/g,
    (_, e: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " })[e]!,
  );
const strip = (s: string) => s.replace(/<[^>]+>/g, "");

/** One block's text: links as "text (url)" unless the text is the url, line breaks kept, other tags dropped. */
const inline = (html: string) =>
  decode(
    strip(
      html
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(
          /<a\b[^>]*?href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi,
          (_, href: string, inner: string) =>
            decode(strip(inner)) === decode(href) ? href : `${strip(inner)} (${href})`,
        ),
    ),
  ).trim();

/**
 * Stored page HTML (cleaned by the API) back to the plain text the form shows.
 * shortcut: a list inside a list item reads as one line; fine while the form only writes flat lists.
 */
export function htmlToText(html: string): string {
  const blocks: string[] = [];
  const add = (s: string) => s && blocks.push(s);
  let last = 0;
  for (const m of html.matchAll(/<(ol|ul|p|h[1-6]|blockquote|div)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    add(inline(html.slice(last, m.index)));
    const tag = m[1]!.toLowerCase();
    if (tag === "ol" || tag === "ul") {
      const items = [...m[2]!.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)];
      add(items.map((li, i) => `${tag === "ol" ? `${i + 1}.` : "-"} ${inline(li[1]!)}`).join("\n"));
    } else add(inline(m[2]!));
    last = m.index + m[0].length;
  }
  add(inline(html.slice(last)));
  return blocks.join("\n\n");
}

// Colour preview: WCAG contrast of the dark text (INK) or white on a colour.

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

/** The main colour fills buttons with dark text on them; it must reach 4.5:1. */
export const darkTextReads = (hex: string) => contrast(hex, INK) >= 4.5;

/** The text colour for a fill of `hex`: dark or white, whichever reads better. */
export const textOn = (hex: string) =>
  contrast(hex, INK) >= contrast(hex, "#FFFFFF") ? INK : "#FFFFFF";
