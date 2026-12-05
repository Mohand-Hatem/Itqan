import { OverviewPageView } from "@/components/overview/overview-page";
import { pageTitle } from "@/components/shell/page-title";

export const generateMetadata = pageTitle("/");

export default function OverviewPage() {
  return <OverviewPageView />;
}
