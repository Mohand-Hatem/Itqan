import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SupportView } from "@/components/learn/support-view";
import { loadSite, siteTitle } from "@/lib/load-site";
import { redirectPathFor } from "@/lib/sign-in";
import { loadStudent } from "@/lib/student-session";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("support");
  return { title: siteTitle(t("kicker"), loaded.site.name) };
}

export default async function StudentSupportPage() {
  const loaded = await loadSite();
  if (loaded.status === "not_found") notFound();

  const student = await loadStudent();
  if (student.kind !== "ok") redirect(redirectPathFor(student));

  return <SupportView site={loaded.site} />;
}
