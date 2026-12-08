import { pageTitle } from "@/components/shell/page-title";
import { type NewStudentTab, NewStudentTabs } from "@/components/students/new-student-tabs";

export const generateMetadata = pageTitle("/students/new");

const TABS: readonly NewStudentTab[] = ["codes", "invites", "students"];

export default async function StudentsNewPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { tab } = await searchParams;
  return <NewStudentTabs tab={TABS.includes(tab as NewStudentTab) ? (tab as NewStudentTab) : "codes"} />;
}
