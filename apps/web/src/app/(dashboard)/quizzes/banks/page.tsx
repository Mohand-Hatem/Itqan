import { BanksPage } from "@/components/quizzes/banks-page";
import { pageTitle } from "@/components/shell/page-title";

// quizzes.html, "Question banks" (docs/11-design.md §13). The picked bank is in `?bank=`.
export const generateMetadata = pageTitle("/quizzes/banks");

export default async function QuizzesBanksPage({ searchParams }: { searchParams: Promise<{ bank?: string | string[] }> }) {
  const { bank } = await searchParams;
  return <BanksPage bankId={typeof bank === "string" ? bank : null} />;
}
