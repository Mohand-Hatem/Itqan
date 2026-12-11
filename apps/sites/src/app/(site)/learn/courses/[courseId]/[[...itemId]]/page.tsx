import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CourseViewer } from "@/components/learn/course/course-viewer";
import { loadSite, siteTitle } from "@/lib/load-site";
import { redirectPathFor } from "@/lib/sign-in";
import { loadStudent } from "@/lib/student-session";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("courseViewer");
  return { title: siteTitle(t("contentsHeading"), loaded.site.name) };
}

export default async function StudentCourseViewerPage({
  params,
}: {
  params: Promise<{ courseId: string; itemId?: string[] }>;
}) {
  const student = await loadStudent();
  if (student.kind !== "ok") redirect(redirectPathFor(student));

  const { courseId, itemId } = await params;
  const initialItemId = itemId?.[0] ?? null;

  return (
    <CourseViewer
      courseId={courseId}
      initialItemId={initialItemId}
      initialMe={student.me}
    />
  );
}
