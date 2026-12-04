import { type AccountTab, AccountsTabs } from "@/components/accounts/accounts-tabs";
import { pageTitle } from "@/components/shell/page-title";

// accounts.html (docs/11-design.md §13). The tab is in `?tab=`; Students is the default.
export const generateMetadata = pageTitle("/accounts");

// Here, not in the client file: a server page cannot read a client module's values.
const TABS: readonly AccountTab[] = ["students", "staff", "invites", "codes"];

export default async function AccountsPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const { tab } = await searchParams;
  return <AccountsTabs tab={TABS.includes(tab as AccountTab) ? (tab as AccountTab) : "students"} />;
}
