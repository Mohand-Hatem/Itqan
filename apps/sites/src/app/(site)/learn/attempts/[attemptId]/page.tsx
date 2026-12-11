import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ExamRunner } from "@/components/learn/exams/exam-runner";
import { loadSite, siteTitle } from "@/lib/load-site";
import { redirectPathFor } from "@/lib/sign-in";
import { loadStudent } from "@/lib/student-session";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("exams");
  return { title: siteTitle(t("kicker"), loaded.site.name) };
}

export default async function StudentAttemptPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const student = await loadStudent();
  if (student.kind !== "ok") redirect(redirectPathFor(student));
  const { attemptId } = await params;
  return <ExamRunner attemptId={attemptId} />;
}
