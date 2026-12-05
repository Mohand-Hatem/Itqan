import { pageTitle } from "@/components/shell/page-title";
import { CreateStudentPageView } from "@/components/students/create-student-page";

export const generateMetadata = pageTitle("/students/new");

export default function StudentsNewPage() {
  return <CreateStudentPageView />;
}
