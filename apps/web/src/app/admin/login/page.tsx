import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { AuthArt } from "@/components/auth/auth-art";
import { AuthPage } from "@/components/auth/auth-page";
import { adminBannerFromUrl } from "@/lib/admin-auth";
import { loadAdmin } from "@/lib/load-admin";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("admin.login"))("title") };
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string | string[] }>;
}) {
  if (await loadAdmin()) redirect("/");
  const [{ reason }, t] = await Promise.all([searchParams, getTranslations("admin.login.art")]);
  return (
    <AuthPage skipTo="form" art={<AuthArt say={t("say")} noteTitle={t("noteTitle")} noteBody={t("noteBody")} />}>
      <AdminLoginForm initialBanner={adminBannerFromUrl(reason)} />
    </AuthPage>
  );
}
