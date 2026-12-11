// Step 11.2.3a (ADR-018 §2): registry of public-page templates for teacher sites.
// Unknown template ids fall back safely to "classic" so an academy never crashes on an unknown value.
import { SITE_TEMPLATE_DEFAULT } from "@itqan/shared";

export const TEMPLATE_IDS = ["classic", "al-awal"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export type TemplateMeta = {
  id: TemplateId;
  kind: "shared" | "bespoke";
  labelAr: string;
  labelEn: string;
};

export const REGISTERED_TEMPLATES: Record<TemplateId, TemplateMeta> = {
  classic: {
    id: "classic",
    kind: "shared",
    labelAr: "القالب الكلاسيكي",
    labelEn: "Classic template",
  },
  "al-awal": {
    id: "al-awal",
    kind: "bespoke",
    labelAr: "الأول في الرياضيات",
    labelEn: "Al-Awal Mathematics",
  },
};

export function resolveTemplateId(id: string | null | undefined): TemplateId {
  if (id && (TEMPLATE_IDS as readonly string[]).includes(id)) {
    return id as TemplateId;
  }
  return SITE_TEMPLATE_DEFAULT as TemplateId;
}

export function getTemplateMeta(id: string | null | undefined): TemplateMeta {
  return REGISTERED_TEMPLATES[resolveTemplateId(id)];
}
