import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { loadSite } from "@/lib/load-site";

export const dynamic = "force-dynamic";

export default async function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const loaded = await loadSite();
  if (loaded.status === "not_found") {
    notFound();
  }

  const t = await getTranslations("common");
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary"
      >
        {t("skipToContent")}
      </a>
      {children}
    </>
  );
}
