import { GuidePageView } from "@/components/guide/guide-page";
import { pageTitle } from "@/components/shell/page-title";

// guide.html (docs/11-design.md §13, 11.2 part 1).
export const generateMetadata = pageTitle("/guide");

export default function GuidePage() {
  return <GuidePageView />;
}
