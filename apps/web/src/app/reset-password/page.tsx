import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthArt } from "@/components/auth/auth-art";
import { AuthPage } from "@/components/auth/auth-page";
import { ResetForm } from "@/components/auth/reset-form";

// Step 4.5, screens/dashboard/forgot-password.html, steps 3 to 5. The emailed link
// (/api/auth/reset-password/:token) lands here with ?token=, or ?error=INVALID_TOKEN.
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("reset"))("title") };
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[]; error?: string | string[] }>;
}) {
  const [{ token, error }, t] = await Promise.all([searchParams, getTranslations("forgot.art")]);
  return (
    <AuthPage skipTo="main" art={<AuthArt say={t("say")} noteTitle={t("noteTitle")} noteBody={t("noteBody")} />}>
      <ResetForm token={!error && typeof token === "string" && token ? token : null} />
    </AuthPage>
  );
}
