import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { NotificationsInbox } from "@/components/learn/notifications-inbox";
import { loadSite, siteTitle } from "@/lib/load-site";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("notifications");
  return { title: siteTitle(t("title"), loaded.site.name) };
}

export default function NotificationsPage() {
  return <NotificationsInbox />;
}
