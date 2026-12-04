import { QuizBuilder } from "@/components/quizzes/quiz-builder";
import { pageTitle } from "@/components/shell/page-title";

// quizzes.html, the builder for a new quiz: nothing is saved until "Save as draft".
export const generateMetadata = pageTitle("/quizzes/[id]");

export default function NewQuizPage() {
  return <QuizBuilder id={null} />;
}
