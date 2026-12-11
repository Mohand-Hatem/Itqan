import { parseHost } from "@itqan/shared";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

// Step 11.8 defense-in-depth: even if proxy normalization is ever bypassed, every /admin/* route
// (including /admin/login) verifies the request arrived on admin.<root>.
export default async function AdminRootLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const root = process.env["PLATFORM_ROOT_DOMAIN"] || "localhost";
  const target = parseHost(h.get("host") ?? undefined, root);
  if (target.kind !== "admin") {
    notFound();
  }
  return <>{children}</>;
}
