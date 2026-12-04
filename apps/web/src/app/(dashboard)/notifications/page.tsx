import { NotificationsInbox } from "@/components/notifications/inbox";
import { pageTitle } from "@/components/shell/page-title";

// notifications.html (docs/11-design.md §13): the inbox (step 9.3). The activity log tab comes with 9.10b.
export const generateMetadata = pageTitle("/notifications");

export default function NotificationsPage() {
  return <NotificationsInbox />;
}
