import { QuizBuilder } from "@/components/quizzes/quiz-builder";
import { pageTitle } from "@/components/shell/page-title";

// quizzes.html, the builder (docs/11-design.md §13).
export const generateMetadata = pageTitle("/quizzes/[id]");

export default async function QuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <QuizBuilder id={id} />;
}
