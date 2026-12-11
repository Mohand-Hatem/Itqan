import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { LegalDocument } from "@/components/legal/legal-document";
import { localeOf } from "@/i18n/locales";
import { loadLegalDocument } from "@/lib/legal";
import { loadSite, siteTitle } from "@/lib/load-site";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("legal");
  return { title: siteTitle(t("termsTitle"), loaded.site.name) };
}

export default async function TermsPage() {
  const locale = localeOf(await getLocale());
  const blocks = loadLegalDocument("terms", locale);
  return <LegalDocument kind="terms" blocks={blocks} />;
}
