import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProfileView } from "@/components/learn/profile-view";
import { loadSite, siteTitle } from "@/lib/load-site";
import { redirectPathFor } from "@/lib/sign-in";
import { loadStudent } from "@/lib/student-session";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("profile");
  return { title: siteTitle(t("title"), loaded.site.name) };
}

export default async function StudentProfilePage() {
  const student = await loadStudent();
  if (student.kind !== "ok") redirect(redirectPathFor(student));
  return <ProfileView initialMe={student.me} />;
}
