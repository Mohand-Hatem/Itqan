import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TenantDetailView } from "@/components/admin/tenant-detail/tenant-detail-view";
import { adminPublicHostBase } from "@/lib/load-admin";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: `${t("titles.tenantDetail")} · ${t("brand")}` };
}

export default async function AdminTenantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { rootHost, protocol }] = await Promise.all([params, adminPublicHostBase()]);
  return <TenantDetailView tenantId={id} rootHost={rootHost} protocol={protocol} />;
}
