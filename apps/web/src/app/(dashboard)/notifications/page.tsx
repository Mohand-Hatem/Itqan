import {
  type NotificationSection,
  NotificationsTabs,
} from "@/components/notifications/notifications-tabs";
import { pageTitle } from "@/components/shell/page-title";

// notifications.html (docs/11-design.md §13): Notifications inbox (9.3) and teacher-only Activity log (9.10b).
export const generateMetadata = pageTitle("/notifications");

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const initialTab: NotificationSection = tab === "log" ? "log" : "inbox";
  return <NotificationsTabs initialTab={initialTab} />;
}
