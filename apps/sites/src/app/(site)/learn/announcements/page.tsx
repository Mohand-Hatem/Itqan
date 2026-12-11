import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AnnouncementsList } from "@/components/learn/announcements-list";
import { loadSite, siteTitle } from "@/lib/load-site";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("announcements");
  return { title: siteTitle(t("title"), loaded.site.name) };
}

export default function AnnouncementsPage() {
  return <AnnouncementsList />;
}
