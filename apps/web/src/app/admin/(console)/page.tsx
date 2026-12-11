import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AcademiesView } from "@/components/admin/academies-view";
import { adminPublicHostBase } from "@/lib/load-admin";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: `${t("titles.academies")} · ${t("brand")}` };
}

export default async function AdminAcademiesPage() {
  const { rootHost, protocol } = await adminPublicHostBase();
  return <AcademiesView rootHost={rootHost} protocol={protocol} />;
}
