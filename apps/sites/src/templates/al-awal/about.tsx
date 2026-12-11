import Link from "next/link";
import type { PublicSettingsResponse } from "@itqan/shared";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { whatsappHref } from "@/templates/shared/whatsapp-href";

export function AlAwalAbout({ site }: { site: PublicSettingsResponse }) {
  const t = useTranslations("alAwal");
  const tCommon = useTranslations("common");
  const tPublic = useTranslations("public");
  const waUrl = whatsappHref(site.contact.whatsapp, tCommon("whatsappDefaultMessage"));

  const qualifications = [
    { date: t("about.q1Date"), title: t("about.q1Title"), body: t("about.q1Body"), current: true },
    { date: t("about.q2Date"), title: t("about.q2Title"), body: t("about.q2Body"), current: false },
    { date: t("about.q3Date"), title: t("about.q3Title"), body: t("about.q3Body"), current: false },
    { date: t("about.q4Date"), title: t("about.q4Title"), body: t("about.q4Body"), current: false },
  ];

  const areas = [
    t("about.area1"),
    t("about.area2"),
    t("about.area3"),
    t("about.area4"),
    t("about.area5"),
  ];

  const goals = [t("about.goal1"), t("about.goal2"), t("about.goal3")];

  return (
    <main id="main-content">
      {/* Hero with compass ring portrait */}
      <section className="graph-paper border-b border-border">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 py-10 sm:px-6 md:grid-cols-12 lg:py-[72px]">
          <div className="order-2 flex flex-col gap-4 md:order-1 md:col-span-7">
            <h1 className="font-display text-[30px] leading-[40px] font-bold text-primary sm:text-[40px] sm:leading-[54px]">
              {t("lecturer.name")}
            </h1>
            <p className="font-display text-[18px] leading-[28px] font-semibold text-muted-foreground sm:text-[20px]">
              {t("lecturer.role")}
            </p>
            <p className="max-w-[60ch] text-[16px] leading-[28px] text-foreground">{t("about.heroLead")}</p>
            <div className="flex flex-col gap-4 pt-2 sm:flex-row sm:flex-wrap">
              <Link
                href="/#subjects"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-primary px-6 text-[15px] font-semibold text-on-primary transition-colors duration-150 hover:bg-primary-hover active:translate-y-px"
              >
                <span>{t("about.ctaSubjects")}</span>
                <ArrowRight className="flip-rtl size-[18px]" aria-hidden="true" />
              </Link>
              <a
                href="#contact"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-control-border bg-surface px-6 text-[15px] font-medium text-primary transition-colors duration-150 hover:bg-surface-low active:translate-y-px"
              >
                {t("about.ctaContact")}
              </a>
            </div>
          </div>

          <div className="order-1 flex justify-center md:order-2 md:col-span-5">
            <div className="relative flex size-60 items-center justify-center sm:size-72">
              <svg viewBox="0 0 240 240" className="pointer-events-none absolute inset-0 size-full" fill="none" aria-hidden="true">
                <circle cx="120" cy="120" r="112" stroke="var(--site-primary)" strokeWidth="1.5" />
                <circle cx="120" cy="120" r="100" stroke="var(--site-accent)" strokeWidth="1.2" strokeDasharray="5 5" />
                <path d="M4 120 H236 M120 4 V236" stroke="#C1C8CA" strokeWidth="1" />
                <path d="M40 40 L200 200" stroke="#C1C8CA" strokeWidth="1" strokeDasharray="3 3" />
                <circle cx="199" cy="41" r="5" fill="var(--site-accent)" />
              </svg>
              <div className="relative size-[176px] overflow-hidden rounded-full border-2 border-primary bg-surface shadow-sm sm:size-[212px]">
                <img
                  src="/templates/al-awal/main.png"
                  width={212}
                  height={212}
                  decoding="async"
                  alt={t("lecturer.photoAlt")}
                  className="size-full object-cover object-[50%_25%]"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bio + compass construction */}
      <section className="border-b border-border bg-surface py-10 lg:py-[72px]">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-7">
            <h2 className="font-display text-[26px] leading-[38px] font-semibold text-primary sm:text-[32px] sm:leading-[44px]">
              {t("about.bioHeading")}
            </h2>
            <p className="max-w-[65ch] text-[16px] leading-[28px] text-foreground">{t("about.bioP1")}</p>
            <p className="max-w-[65ch] text-[16px] leading-[28px] text-foreground">{t("about.bioP2")}</p>
          </div>
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-border bg-surface-low p-4 sm:p-6">
              <svg viewBox="0 0 320 210" className="block h-auto w-full" fill="none" role="img" aria-label={t("about.compassAria")}>
                <circle cx="120" cy="115" r="80" stroke="var(--site-primary)" strokeOpacity="0.45" strokeWidth="1.4" />
                <circle cx="200" cy="115" r="80" stroke="var(--site-primary)" strokeOpacity="0.45" strokeWidth="1.4" />
                <path d="M160 18 V212" stroke="#71787B" strokeWidth="1" strokeDasharray="4 4" />
                <path
                  d="M120 115 L200 115 L160 45.72 Z"
                  fill="rgba(217,119,6,.12)"
                  stroke="var(--site-accent)"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path d="M120 115 L160 184.28 L200 115" stroke="var(--site-primary)" strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="3 3" />
                <path d="M153 115 v-7 h7" stroke="#71787B" strokeWidth="1" />
                <circle cx="120" cy="115" r="4" fill="var(--site-primary)" />
                <circle cx="200" cy="115" r="4" fill="var(--site-primary)" />
                <circle cx="160" cy="45.72" r="4.5" fill="var(--site-accent)" />
                <circle cx="160" cy="184.28" r="3.5" fill="var(--site-primary)" fillOpacity="0.5" />
                <g fontFamily="var(--f-code), monospace" fontSize="13" fill="#1B1C1A">
                  <text x="104" y="132">A</text>
                  <text x="207" y="132">B</text>
                  <text x="166" y="40">C</text>
                  <text x="166" y="200" fill="#71787B">D</text>
                </g>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* Qualifications timeline */}
      <section className="bg-background py-10 lg:py-[72px]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 sm:px-6">
          <h2 className="font-display text-[26px] leading-[38px] font-semibold text-primary sm:text-[32px] sm:leading-[44px]">
            {t("about.qualHeading")}
          </h2>
          <ol className="relative flex flex-col gap-4 ps-6 before:absolute before:inset-y-2 before:start-[7px] before:w-0.5 before:rounded-full before:bg-primary sm:ps-10 sm:before:start-[11px]">
            {qualifications.map((item) => (
              <li
                key={item.title}
                className="relative flex flex-col gap-1 rounded-lg border border-border bg-surface p-4 sm:p-6"
              >
                <span
                  aria-hidden="true"
                  className={
                    item.current
                      ? "absolute top-6 -start-[24px] size-4 rounded-full bg-accent ring-4 ring-background sm:-start-[36px]"
                      : "absolute top-6 -start-[24px] size-4 rounded-full border-2 border-primary bg-surface ring-4 ring-background sm:-start-[36px]"
                  }
                />
                <span className="self-start font-code text-[14px] text-accent-text">{item.date}</span>
                <h3 className="font-display text-[20px] leading-[30px] font-semibold text-foreground">{item.title}</h3>
                <p className="text-[15px] leading-[25px] text-muted-foreground">{item.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Teaching philosophy — three theorems */}
      <section className="bg-primary py-10 text-on-primary lg:py-[72px]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 sm:px-6">
          <h2 className="font-display text-[26px] leading-[38px] font-semibold text-on-primary sm:text-[32px] sm:leading-[44px]">
            {t("about.philHeading")}
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <article className="flex flex-col gap-4 rounded-lg border border-board-border bg-board-deep p-6">
              <svg viewBox="0 0 120 50" className="h-12 w-28" fill="none" aria-hidden="true">
                <path d="M8 42 Q45 6 112 18" stroke="#FDBA74" strokeWidth="1.8" />
                <path d="M20 42 L92 6" stroke="#FAF8F5" strokeOpacity="0.7" strokeWidth="1.4" strokeDasharray="4 3" />
                <circle cx="55" cy="22.5" r="4" fill="#D97706" />
              </svg>
              <span className="text-[14px] font-medium text-accent-on-board">{t("about.t1Label")}</span>
              <h3 className="font-display text-[20px] font-semibold text-on-primary">{t("about.t1Title")}</h3>
              <p className="text-[15px] leading-[25px] text-on-primary/85">{t("about.t1Body")}</p>
            </article>

            <article className="flex flex-col gap-4 rounded-lg border border-board-border bg-board-deep p-6">
              <svg viewBox="0 0 120 50" className="h-12 w-28" fill="none" aria-hidden="true">
                <path d="M8 42 H38 V30 H72 V18 H112" stroke="#FAF8F5" strokeWidth="1.8" />
                <circle cx="112" cy="18" r="4" fill="#D97706" />
              </svg>
              <span className="text-[14px] font-medium text-accent-on-board">{t("about.t2Label")}</span>
              <h3 className="font-display text-[20px] font-semibold text-on-primary">{t("about.t2Title")}</h3>
              <p className="text-[15px] leading-[25px] text-on-primary/85">{t("about.t2Body")}</p>
            </article>

            <article className="flex flex-col gap-4 rounded-lg border border-board-border bg-board-deep p-6">
              <svg viewBox="0 0 120 50" className="h-12 w-28" fill="none" aria-hidden="true">
                <circle cx="32" cy="25" r="14" stroke="#FAF8F5" strokeWidth="1.8" />
                <path d="M52 25 H88" stroke="#D97706" strokeWidth="1.8" strokeDasharray="4 3" />
                <circle cx="96" cy="25" r="6" fill="#D97706" />
              </svg>
              <span className="text-[14px] font-medium text-accent-on-board">{t("about.t3Label")}</span>
              <h3 className="font-display text-[20px] font-semibold text-on-primary">{t("about.t3Title")}</h3>
              <p className="text-[15px] leading-[25px] text-on-primary/85">{t("about.t3Body")}</p>
            </article>
          </div>
        </div>
      </section>

      {/* Teaching areas, goals & contact card */}
      <section id="contact" className="scroll-mt-[76px] bg-background py-10 lg:py-[72px]">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="flex flex-col gap-10 lg:col-span-7">
            <div className="flex flex-col gap-4">
              <h2 className="font-display text-[24px] leading-[34px] font-semibold text-primary">
                {t("about.areasHeading")}
              </h2>
              <ul className="flex flex-wrap gap-2">
                {areas.map((area) => (
                  <li
                    key={area}
                    className="rounded-full border border-border bg-surface px-4 py-2 text-[14px] font-medium text-foreground"
                  >
                    {area}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-4">
              <h2 className="font-display text-[24px] leading-[34px] font-semibold text-primary">
                {t("about.goalsHeading")}
              </h2>
              <ul className="flex flex-col gap-2.5 text-foreground">
                {goals.map((goal) => (
                  <li key={goal} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-1 size-5 shrink-0 text-success" aria-hidden="true" />
                    <span className="text-[16px] leading-[28px]">{goal}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6 shadow-sm">
              <h2 className="font-display text-[24px] leading-[34px] font-semibold text-primary">
                {t("about.contactHeading")}
              </h2>
              <p className="text-[15px] leading-[25px] text-muted-foreground">{t("about.contactBody")}</p>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-primary px-6 text-[15px] font-semibold text-on-primary transition-colors duration-150 hover:bg-primary-hover active:translate-y-px"
              >
                <img src="/templates/al-awal/whatsapp.svg" width={20} height={20} alt="" />
                <span>{tCommon("whatsappCta")}</span>
              </a>
              {site.contact.email ? (
                <div className="flex flex-col gap-1 border-t border-border pt-4">
                  <span className="text-[13px] text-muted-foreground">{tCommon("emailLabel")}</span>
                  <a
                    href={`mailto:${site.contact.email}`}
                    dir="ltr"
                    className="self-start font-code text-[14px] text-foreground underline-offset-4 hover:underline"
                  >
                    {site.contact.email}
                  </a>
                </div>
              ) : null}
              <Link
                href="/support"
                className="group inline-flex min-h-[44px] items-center gap-1.5 self-start text-[15px] font-medium text-primary"
              >
                <span className="underline-offset-4 group-hover:underline">{tPublic("support")}</span>
                <ArrowRight className="flip-rtl size-[18px]" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
