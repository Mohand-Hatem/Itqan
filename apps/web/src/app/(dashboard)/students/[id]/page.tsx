import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { pageTitle } from "@/components/shell/page-title";
import { StudentPage } from "@/components/students/student-page";
import { getFromApi } from "@/lib/api";
import type { StudentDetail } from "@/lib/students";

// student.html (docs/11-design.md §13, step 6.8b).
export const generateMetadata = pageTitle("/students/[id]");

export default async function StudentsItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await headers();
  const res = await getFromApi(`/students/${encodeURIComponent(id)}`, { host: h.get("host"), cookie: h.get("cookie") });
  // 400 (not a uuid) and 404 (not a student of this academy) are both "not found".
  if (res.status === 400 || res.status === 404) notFound();
  if (res.status !== 200) throw new Error(`GET /students/:id answered ${res.status}`);
  return <StudentPage initial={res.body as StudentDetail} />;
}
