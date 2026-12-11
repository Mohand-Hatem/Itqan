import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ExamReview } from "@/components/learn/exams/exam-review";
import { loadSite, siteTitle } from "@/lib/load-site";
import { redirectPathFor } from "@/lib/sign-in";
import { loadStudent } from "@/lib/student-session";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("exams.review");
  return { title: siteTitle(t("kicker"), loaded.site.name) };
}

export default async function StudentAttemptReviewPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const student = await loadStudent();
  if (student.kind !== "ok") redirect(redirectPathFor(student));
  const { attemptId } = await params;
  return <ExamReview attemptId={attemptId} />;
}
