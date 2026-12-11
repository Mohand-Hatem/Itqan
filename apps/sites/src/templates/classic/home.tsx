import Link from "next/link";
import type { PublicSettingsResponse } from "@itqan/shared";
import { ArrowRight, KeyRound, Mail, MapPin, Phone, PlayCircle, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { safeHttpUrl, whatsappHref } from "@/templates/shared/whatsapp-href";

export function ClassicHome({ site }: { site: PublicSettingsResponse }) {
  const t = useTranslations("classic");
  const tCommon = useTranslations("common");
  const tPublic = useTranslations("public");

  const heroTitle = site.hero.title || site.name;
  const heroSubtitle = site.hero.subtitle || t("heroFallbackSubtitle");
  const hasContact = Boolean(
    site.contact.whatsapp || site.contact.email || site.contact.phone || site.contact.address,
  );
  const socialEntries = Object.entries(site.social).flatMap(([network, url]) => {
    const safe = safeHttpUrl(url);
    return safe ? ([[network, safe]] as [string, string][]) : [];
  });

  const steps = [
    { icon: KeyRound, num: "1", title: t("step1Title"), body: t("step1Body") },
    { icon: ShieldCheck, num: "2", title: t("step2Title"), body: t("step2Body") },
    { icon: PlayCircle, num: "3", title: t("step3Title"), body: t("step3Body") },
  ];

  return (
    <main id="main-content">
      {/* Hero */}
      <section className="graph-paper border-b border-border">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-[72px]">
          <div className={site.hero.imageUrl ? "flex flex-col gap-5 lg:col-span-7" : "flex flex-col gap-5 lg:col-span-9"}>
            <h1 className="font-display text-[30px] leading-[40px] font-bold text-primary sm:text-[40px] sm:leading-[54px]">
              <bdi>{heroTitle}</bdi>
            </h1>
            <p className="max-w-[60ch] text-[16px] leading-[28px] text-muted-foreground">
              <bdi>{heroSubtitle}</bdi>
            </p>
            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href="/redeem"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-accent px-6 text-[15px] font-semibold text-on-accent shadow-sm transition duration-150 hover:bg-accent-strong"
              >
                <span>{tCommon("activateCode")}</span>
                <ArrowRight className="flip-rtl size-[18px]" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-control-border bg-surface px-6 text-[15px] font-medium text-primary transition-colors duration-150 hover:bg-surface-low"
              >
                {tCommon("signIn")}
              </Link>
            </div>
          </div>

          {site.hero.imageUrl ? (
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
                <img
                  src={site.hero.imageUrl}
                  alt={site.name}
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* How to start */}
      <section className="bg-background py-12 lg:py-[72px]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-[26px] leading-[38px] font-semibold text-primary sm:text-[32px] sm:leading-[44px]">
                {t("startHeading")}
              </h2>
              <p className="text-[16px] text-muted-foreground">{t("startSub")}</p>
            </div>
            <Link
              href="/how-it-works"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-semibold text-primary hover:underline underline-offset-4"
            >
              <span>{tPublic("navHow")}</span>
              <ArrowRight className="flip-rtl size-[18px]" aria-hidden="true" />
            </Link>
          </div>
          <ol className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.num}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-6 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-10 items-center justify-center rounded-lg bg-primary text-on-primary">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="font-code text-[14px] text-accent-text nums">{step.num}</span>
                  </div>
                  <h3 className="font-display text-[20px] font-semibold text-foreground">{step.title}</h3>
                  <p className="text-[15px] leading-[25px] text-muted-foreground">{step.body}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Contact & social */}
      <section className="border-t border-border bg-surface py-12 lg:py-16">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="flex flex-col gap-2 md:col-span-5">
              <h2 className="font-display text-[24px] leading-[34px] font-semibold text-primary">
                {t("contactHeading")}
              </h2>
              <p className="text-[15px] leading-[26px] text-muted-foreground">{t("contactSub")}</p>
            </div>

            <div className="flex flex-col gap-4 md:col-span-7">
              {hasContact ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {site.contact.whatsapp ? (
                    <a
                      href={whatsappHref(site.contact.whatsapp, tCommon("whatsappDefaultMessage"))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[52px] items-center gap-3 rounded-lg border border-border bg-background px-4 py-3 text-[15px] font-medium text-primary hover:bg-surface-low"
                    >
                      <img src="/templates/al-awal/whatsapp.svg" width={20} height={20} alt="" />
                      <span>{tCommon("whatsappCta")}</span>
                    </a>
                  ) : null}
                  {site.contact.email ? (
                    <a
                      href={`mailto:${site.contact.email}`}
                      className="inline-flex min-h-[52px] items-center gap-3 rounded-lg border border-border bg-background px-4 py-3 text-[15px] text-foreground hover:bg-surface-low"
                    >
                      <Mail className="size-5 shrink-0 text-primary" aria-hidden="true" />
                      <span dir="ltr" className="truncate font-code text-[14px]">
                        {site.contact.email}
                      </span>
                    </a>
                  ) : null}
                  {site.contact.phone ? (
                    <div className="inline-flex min-h-[52px] items-center gap-3 rounded-lg border border-border bg-background px-4 py-3 text-[15px] text-foreground">
                      <Phone className="size-5 shrink-0 text-primary" aria-hidden="true" />
                      <span dir="ltr" className="font-code text-[14px]">
                        {site.contact.phone}
                      </span>
                    </div>
                  ) : null}
                  {site.contact.address ? (
                    <div className="inline-flex min-h-[52px] items-center gap-3 rounded-lg border border-border bg-background px-4 py-3 text-[15px] text-foreground">
                      <MapPin className="size-5 shrink-0 text-primary" aria-hidden="true" />
                      <span>
                        <bdi>{site.contact.address}</bdi>
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="text-[15px] text-muted-foreground">{t("noContact")}</p>
              )}

              {socialEntries.length > 0 ? (
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <span className="text-[14px] font-medium text-muted-foreground">{tPublic("socialTitle")}:</span>
                  {socialEntries.map(([network, url]) => (
                    <a
                      key={network}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center rounded-full border border-border bg-background px-4 text-[14px] font-medium capitalize text-primary hover:bg-surface-low"
                    >
                      {network}
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
