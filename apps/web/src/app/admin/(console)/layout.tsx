import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_SIDE_COOKIE, AdminShell } from "@/components/admin/admin-shell";
import { isCollapsed } from "@/components/shell/nav";
import { adminSignInPathNow, loadAdmin } from "@/lib/load-admin";
import { QueryProvider } from "@/lib/query";

// Super Admin Console layout (Step 11.2.2a). Only admits active Super Admins verified by GET /api/me.
export default async function AdminConsoleLayout({ children }: { children: React.ReactNode }) {
  const admin = await loadAdmin();
  if (!admin) redirect(await adminSignInPathNow());
  const jar = await cookies();
  const initialCollapsed = isCollapsed(jar.get(ADMIN_SIDE_COOKIE)?.value);
  return (
    <QueryProvider>
      <AdminShell admin={admin} initialCollapsed={initialCollapsed}>
        {children}
      </AdminShell>
    </QueryProvider>
  );
}
