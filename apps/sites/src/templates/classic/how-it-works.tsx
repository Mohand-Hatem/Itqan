import Link from "next/link";
import type { PublicSettingsResponse } from "@itqan/shared";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { SafePageHtml } from "@/lib/safe-html";

export function ClassicHowItWorks({ site }: { site: PublicSettingsResponse }) {
  const t = useTranslations("classic");
  const tCommon = useTranslations("common");
  const tPublic = useTranslations("public");
  const howHtml = site.pages.howItWorksHtml.trim();

  const defaultSteps = [
    { num: "1", title: t("step1Title"), body: t("step1Body") },
    { num: "2", title: t("step2Title"), body: t("step2Body") },
    { num: "3", title: t("step3Title"), body: t("step3Body") },
  ];

  return (
    <main id="main-content" className="bg-background">
      <section className="graph-paper border-b border-border py-10 lg:py-16">
        <div className="mx-auto max-w-[900px] px-4 sm:px-6">
          <h1 className="font-display text-[30px] leading-[40px] font-bold text-primary sm:text-[38px] sm:leading-[50px]">
            {tPublic("navHow")}
          </h1>
        </div>
      </section>

      <section className="py-10 lg:py-14">
        <div className="mx-auto flex max-w-[900px] flex-col gap-6 px-4 sm:px-6">
          <div className="rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-10">
            {howHtml ? (
              <SafePageHtml html={howHtml} />
            ) : (
              <div className="space-y-6">
                <p className="text-[16px] leading-[28px] text-muted-foreground">{t("howEmptyLead")}</p>
                <ol className="space-y-4">
                  {defaultSteps.map((s) => (
                    <li key={s.num} className="flex gap-4 rounded-lg border border-border bg-background p-4">
                      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary font-code text-[14px] font-semibold text-on-primary nums">
                        {s.num}
                      </span>
                      <div className="space-y-1">
                        <h2 className="font-display text-[18px] font-semibold text-foreground">{s.title}</h2>
                        <p className="text-[15px] leading-[25px] text-muted-foreground">{s.body}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-border pt-6">
              <Link
                href="/redeem"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-accent px-5 text-[15px] font-semibold text-on-accent hover:bg-accent-strong"
              >
                <span>{tCommon("activateCode")}</span>
                <ArrowRight className="flip-rtl size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-control-border bg-surface px-5 text-[15px] font-medium text-primary hover:bg-surface-low"
              >
                {tCommon("signIn")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
