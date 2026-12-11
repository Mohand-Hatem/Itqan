import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth/auth-shell";
import { RedeemForm } from "@/components/auth/redeem-form";
import { localeOf } from "@/i18n/locales";
import { loadSite, siteTitle } from "@/lib/load-site";
import { loadStudent } from "@/lib/student-session";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("redeem");
  return { title: siteTitle(t("title"), loaded.site.name) };
}

export default async function RedeemPage() {
  const loaded = await loadSite();
  if (loaded.status === "not_found") notFound();

  const student = await loadStudent().catch(() => null);
  if (student?.kind === "ok") redirect("/learn");

  const locale = localeOf(await getLocale());
  return (
    <AuthShell site={loaded.site} locale={locale} board="code">
      <RedeemForm />
    </AuthShell>
  );
}
