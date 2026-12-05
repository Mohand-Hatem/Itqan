import { AnnouncementsPage } from "@/components/announcements/announcements-page";
import { pageTitle } from "@/components/shell/page-title";

export const generateMetadata = pageTitle("/announcements");

export default function Page() {
  return <AnnouncementsPage />;
}
