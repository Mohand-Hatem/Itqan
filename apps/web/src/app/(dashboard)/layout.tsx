import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isCollapsed, SIDE_COOKIE } from "@/components/shell/nav";
import { Shell } from "@/components/shell/shell";
import { loadOpenRequests, loadShell, signInPathNow } from "@/lib/load-shell";
import { QueryProvider } from "@/lib/query";

// Every staff dashboard page (docs/11-design.md §4, §13). The person and the academy come from
// GET /api/me with this request's session; the API decides, never the client (ADR-015).
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const data = await loadShell();
  if (!data) redirect(await signInPathNow());
  const [jar, openRequests] = await Promise.all([cookies(), loadOpenRequests()]);
  const initialCollapsed = isCollapsed(jar.get(SIDE_COOKIE)?.value);
  return (
    <QueryProvider>
      <Shell data={data} initialCollapsed={initialCollapsed} initialOpenRequests={openRequests}>
        {children}
      </Shell>
    </QueryProvider>
  );
}
