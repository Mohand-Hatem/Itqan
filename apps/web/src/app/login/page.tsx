import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthArt } from "@/components/auth/auth-art";
import { AuthPage } from "@/components/auth/auth-page";
import { LoginForm } from "@/components/auth/login-form";
import { loadShell } from "@/lib/load-shell";
import { bannerFromUrl } from "@/lib/sign-in";

// Step 4.5, screens/dashboard/login.html. `?reason=` comes from the dashboard layout (lib/sign-in.ts).
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("login"))("title") };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string | string[] }> }) {
  if (await loadShell()) redirect("/"); // already signed in
  const [{ reason }, t] = await Promise.all([searchParams, getTranslations("login.art")]);
  return (
    <AuthPage skipTo="form" art={<AuthArt say={t("say")} noteTitle={t("noteTitle")} noteBody={t("noteBody")} />}>
      <LoginForm initialBanner={bannerFromUrl(reason)} />
    </AuthPage>
  );
}
