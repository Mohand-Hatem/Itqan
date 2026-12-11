import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadSite, siteTitle } from "@/lib/load-site";
import { AlAwalHome } from "@/templates/al-awal/home";
import { ClassicHome } from "@/templates/classic/home";
import { resolveTemplateId } from "@/templates/registry";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  return { title: siteTitle(null, loaded.site.name) };
}

export default async function HomePage() {
  const loaded = await loadSite();
  if (loaded.status === "not_found") notFound();

  const template = resolveTemplateId(loaded.site.site.template);
  return template === "al-awal" ? <AlAwalHome site={loaded.site} /> : <ClassicHome site={loaded.site} />;
}
