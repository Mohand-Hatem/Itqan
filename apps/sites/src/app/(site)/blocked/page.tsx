import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth/auth-shell";
import { BlockedView } from "@/components/auth/blocked-view";
import { localeOf } from "@/i18n/locales";
import { loadSite, siteTitle } from "@/lib/load-site";
import { blockedFromUrl } from "@/lib/sign-in";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("auth");
  return { title: siteTitle(t("board.blockedChip"), loaded.site.name) };
}

export default async function BlockedPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; email?: string }>;
}) {
  const loaded = await loadSite();
  if (loaded.status === "not_found") notFound();

  const params = await searchParams;
  const kind = blockedFromUrl(params.reason) ?? "deviceLimit";
  const locale = localeOf(await getLocale());

  return (
    <AuthShell site={loaded.site} locale={locale} board="blocked">
      <BlockedView initialKind={kind} initialEmail={params.email ?? ""} />
    </AuthShell>
  );
}
