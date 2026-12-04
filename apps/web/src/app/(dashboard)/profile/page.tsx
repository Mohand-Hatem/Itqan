import { ProfilePage } from "@/components/profile/profile-page";
import { pageTitle } from "@/components/shell/page-title";

// profile.html (step 7.12, docs/11-design.md §13); the shell gives it its title.
export const generateMetadata = pageTitle("/profile");

export default function Page() {
  return <ProfilePage />;
}
