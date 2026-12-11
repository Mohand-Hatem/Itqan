import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { localeOf } from "@/i18n/locales";
import { loadSite } from "@/lib/load-site";
import { resolveTemplateId } from "@/templates/registry";
import { PublicFooter, PublicHeader } from "@/templates/shared/public-chrome";

export default async function PublicSiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const loaded = await loadSite();
  if (loaded.status === "not_found") {
    notFound();
  }

  const locale = localeOf(await getLocale());
  const template = resolveTemplateId(loaded.site.site.template);

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader site={loaded.site} locale={locale} template={template} />
      <div className="flex-1">{children}</div>
      <PublicFooter site={loaded.site} template={template} />
    </div>
  );
}
