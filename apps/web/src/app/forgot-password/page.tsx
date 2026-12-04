import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthArt } from "@/components/auth/auth-art";
import { AuthPage } from "@/components/auth/auth-page";
import { ForgotForm } from "@/components/auth/forgot-form";

// Step 4.5, screens/dashboard/forgot-password.html, steps 1 and 2 (ask for the link, link sent).
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("forgot"))("title") };
}

export default async function ForgotPasswordPage() {
  const t = await getTranslations("forgot.art");
  return (
    <AuthPage skipTo="main" art={<AuthArt say={t("say")} noteTitle={t("noteTitle")} noteBody={t("noteBody")} />}>
      <ForgotForm />
    </AuthPage>
  );
}
