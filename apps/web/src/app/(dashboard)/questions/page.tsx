import { QuestionsInbox } from "@/components/questions/questions-inbox";
import { pageTitle } from "@/components/shell/page-title";

export const generateMetadata = pageTitle("/questions");

export default function QuestionsPage() {
  return <QuestionsInbox />;
}
