import { QuizzesList } from "@/components/quizzes/quizzes-list";
import { pageTitle } from "@/components/shell/page-title";

// quizzes.html, the quiz list (docs/11-design.md §13).
export const generateMetadata = pageTitle("/quizzes");

export default function QuizzesPage() {
  return <QuizzesList />;
}
