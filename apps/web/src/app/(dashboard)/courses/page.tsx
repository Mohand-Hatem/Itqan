import { CoursesList } from "@/components/courses/courses-list";
import { pageTitle } from "@/components/shell/page-title";

// courses.html view 1 (docs/11-design.md §13): the academy's courses (step 6.2).
export const generateMetadata = pageTitle("/courses");

export default function CoursesPage() {
  return <CoursesList />;
}
