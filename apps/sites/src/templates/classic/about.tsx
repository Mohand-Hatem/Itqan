import type { PublicSettingsResponse } from "@itqan/shared";
import { useTranslations } from "next-intl";
import { SafePageHtml } from "@/lib/safe-html";

export function ClassicAbout({ site }: { site: PublicSettingsResponse }) {
  const t = useTranslations("classic");
  const tPublic = useTranslations("public");
  const aboutHtml = site.pages.aboutHtml.trim();

  return (
    <main id="main-content" className="bg-background">
      <section className="graph-paper border-b border-border py-10 lg:py-16">
        <div className="mx-auto max-w-[900px] px-4 sm:px-6">
          <h1 className="font-display text-[30px] leading-[40px] font-bold text-primary sm:text-[38px] sm:leading-[50px]">
            {tPublic("navAboutClassic")} · <bdi>{site.name}</bdi>
          </h1>
        </div>
      </section>

      <section className="py-10 lg:py-14">
        <div className="mx-auto max-w-[900px] px-4 sm:px-6">
          <div className="rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-10">
            {aboutHtml ? (
              <SafePageHtml html={aboutHtml} />
            ) : (
              <p className="text-[16px] leading-[28px] text-muted-foreground">{t("aboutEmpty")}</p>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
