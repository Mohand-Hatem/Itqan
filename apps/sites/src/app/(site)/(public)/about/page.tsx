import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { loadSite, siteTitle } from "@/lib/load-site";
import { AlAwalAbout } from "@/templates/al-awal/about";
import { ClassicAbout } from "@/templates/classic/about";
import { resolveTemplateId } from "@/templates/registry";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("public");
  const template = resolveTemplateId(loaded.site.site.template);
  const label = template === "al-awal" ? t("navAbout") : t("navAboutClassic");
  return { title: siteTitle(label, loaded.site.name) };
}

export default async function AboutPage() {
  const loaded = await loadSite();
  if (loaded.status === "not_found") notFound();

  const template = resolveTemplateId(loaded.site.site.template);
  return template === "al-awal" ? <AlAwalAbout site={loaded.site} /> : <ClassicAbout site={loaded.site} />;
}
