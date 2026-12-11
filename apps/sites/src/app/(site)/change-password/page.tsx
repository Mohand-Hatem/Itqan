import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth/auth-shell";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { localeOf } from "@/i18n/locales";
import { loadSite, siteTitle } from "@/lib/load-site";
import { redirectPathFor } from "@/lib/sign-in";
import { loadStudent } from "@/lib/student-session";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("changePassword");
  return { title: siteTitle(t("title"), loaded.site.name) };
}

export default async function ChangePasswordPage() {
  const loaded = await loadSite();
  if (loaded.status === "not_found") notFound();

  const student = await loadStudent();
  if (student.kind === "ok") redirect("/learn");
  if (student.kind !== "changePassword") redirect(redirectPathFor(student));

  const locale = localeOf(await getLocale());
  return (
    <AuthShell site={loaded.site} locale={locale} board="password">
      <ChangePasswordForm />
    </AuthShell>
  );
}
