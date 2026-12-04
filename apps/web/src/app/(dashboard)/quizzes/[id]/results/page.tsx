import { QuizResults } from "@/components/quizzes/quiz-results";
import { pageTitle } from "@/components/shell/page-title";

// quizzes.html "Attempts and results" (docs/11-design.md §13).
export const generateMetadata = pageTitle("/quizzes/[id]/results");

export default async function QuizResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <QuizResults id={id} />;
}
