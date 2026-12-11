import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetForm } from "@/components/auth/reset-form";
import { localeOf } from "@/i18n/locales";
import { loadSite, siteTitle } from "@/lib/load-site";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("reset");
  return { title: siteTitle(t("title"), loaded.site.name) };
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const loaded = await loadSite();
  if (loaded.status === "not_found") notFound();

  const params = await searchParams;
  const token = params.error ? null : (params.token?.trim() || null);
  const locale = localeOf(await getLocale());

  return (
    <AuthShell site={loaded.site} locale={locale} board="password">
      <ResetForm token={token} />
    </AuthShell>
  );
}
