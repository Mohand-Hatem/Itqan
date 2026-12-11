import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { loadSite, siteTitle } from "@/lib/load-site";
import { AlAwalHowItWorks } from "@/templates/al-awal/how-it-works";
import { ClassicHowItWorks } from "@/templates/classic/how-it-works";
import { resolveTemplateId } from "@/templates/registry";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("public");
  return { title: siteTitle(t("navHow"), loaded.site.name) };
}

export default async function HowItWorksPage() {
  const loaded = await loadSite();
  if (loaded.status === "not_found") notFound();

  const template = resolveTemplateId(loaded.site.site.template);
  return template === "al-awal" ? (
    <AlAwalHowItWorks site={loaded.site} />
  ) : (
    <ClassicHowItWorks site={loaded.site} />
  );
}
