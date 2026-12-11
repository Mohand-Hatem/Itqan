import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { localeOf } from "@/i18n/locales";
import { loadSite, siteTitle } from "@/lib/load-site";
import { bannerFromUrl } from "@/lib/sign-in";
import { loadStudent } from "@/lib/student-session";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("login");
  return { title: siteTitle(t("title"), loaded.site.name) };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const loaded = await loadSite();
  if (loaded.status === "not_found") notFound();

  const student = await loadStudent().catch(() => null);
  if (student?.kind === "ok") redirect("/learn");
  if (student?.kind === "changePassword") redirect("/change-password");

  const params = await searchParams;
  const locale = localeOf(await getLocale());

  return (
    <AuthShell site={loaded.site} locale={locale} board="signin">
      <LoginForm initialBanner={bannerFromUrl(params.reason)} />
    </AuthShell>
  );
}
