import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { CourseEditor } from "@/components/courses/course-editor";
import { pageTitle } from "@/components/shell/page-title";
import { getFromApi } from "@/lib/api";
import type { Course } from "@/lib/courses";

// courses.html view 2 (docs/11-design.md §13): the course header (6.2) and its content tree editor (7.5).
export const generateMetadata = pageTitle("/courses/[id]");

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await headers();
  const res = await getFromApi(`/courses/${encodeURIComponent(id)}`, { host: h.get("host"), cookie: h.get("cookie") });
  // 400 (not a uuid) and 404 (no such course in this academy) are both "not found".
  if (res.status === 400 || res.status === 404) notFound();
  if (res.status !== 200) throw new Error(`GET /courses/:id answered ${res.status}`);
  return <CourseEditor initial={res.body as Course} />;
}
