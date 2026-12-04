import { pageTitle } from "@/components/shell/page-title";
import { RequestsInbox } from "@/components/requests/requests-inbox";

// requests.html (docs/11-design.md §13): device, sign-out and general requests (steps 5.8b, 9.8b).
export const generateMetadata = pageTitle("/requests");

export default function RequestsPage() {
  return <RequestsInbox />;
}
