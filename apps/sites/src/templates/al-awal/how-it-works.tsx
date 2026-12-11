import type { CSSProperties } from "react";
import Link from "next/link";
import type { PublicSettingsResponse } from "@itqan/shared";
import {
  ArrowRight,
  ClipboardCheck,
  KeyRound,
  Lock,
  Mail,
  MonitorSmartphone,
  Save,
  Timer,
  Wifi,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { whatsappHref } from "@/templates/shared/whatsapp-href";

export function AlAwalHowItWorks({ site }: { site: PublicSettingsResponse }) {
  const t = useTranslations("alAwal");
  const tCommon = useTranslations("common");
  const waUrl = whatsappHref(site.contact.whatsapp, tCommon("whatsappDefaultMessage"));

  const pathSteps = [
    { num: "1", title: t("how.p1Title"), body: t("how.p1Body"), final: false },
    { num: "2", title: t("how.p2Title"), body: t("how.p2Body"), final: false },
    { num: "3", title: t("how.p3Title"), body: t("how.p3Body"), final: false },
    { num: "4", title: t("how.p4Title"), body: t("how.p4Body"), final: false },
    { num: "5", title: t("how.p5Title"), body: t("how.p5Body"), final: false },
    { num: "6", title: t("how.p6Title"), body: t("how.p6Body"), final: false },
    { num: "7", title: t("how.p7Title"), body: t("how.p7Body"), final: true },
  ];

  const quizRules = [
    { icon: Wifi, text: t("how.quizItem1") },
    { icon: Save, text: t("how.quizItem2") },
    { icon: Timer, text: t("how.quizItem3") },
    { icon: Lock, text: t("how.quizItem4") },
  ];

  const dotDelay = (delay: string): CSSProperties => ({ "--d": delay } as CSSProperties);

  return (
    <main id="main-content">
      {/* Hero with rising 7-step curve */}
      <section className="graph-paper border-b border-border">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 py-10 sm:px-6 md:grid-cols-12 lg:py-[72px]">
          <div className="flex flex-col gap-2 md:col-span-7">
            <h1 className="font-display text-[30px] leading-[40px] font-bold text-primary sm:text-[40px] sm:leading-[54px]">
              {t("how.heroTitle")}
            </h1>
            <p className="font-display text-[18px] leading-[28px] font-semibold text-muted-foreground sm:text-[20px]">
              {t("how.heroSub")}
            </p>
          </div>
          <div className="md:col-span-5">
            <svg viewBox="0 0 320 150" className="block h-auto w-full" fill="none" role="img" aria-label={t("how.curveAria")}>
              <path d="M8 135 H312" stroke="#C1C8CA" strokeWidth="1" />
              <path
                data-draw=""
                pathLength={1}
                d="M295 115 C225 110 165 70 35 28"
                stroke="var(--site-primary)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <g fill="var(--site-primary)">
                <circle data-draw-dot="" style={dotDelay(".25s")} cx="295" cy="115" r="5.5" />
                <circle data-draw-dot="" style={dotDelay(".45s")} cx="260.5" cy="109.7" r="5.5" />
                <circle data-draw-dot="" style={dotDelay(".65s")} cx="225.4" cy="99.6" r="5.5" />
                <circle data-draw-dot="" style={dotDelay(".85s")} cx="187.5" cy="85.4" r="5.5" />
                <circle data-draw-dot="" style={dotDelay("1.05s")} cx="144.6" cy="68.1" r="5.5" />
                <circle data-draw-dot="" style={dotDelay("1.25s")} cx="94.5" cy="48.7" r="5.5" />
                <circle data-draw-dot="" style={dotDelay("1.45s")} cx="35" cy="28" r="8" fill="var(--site-accent)" />
              </g>
              <g fontFamily="var(--f-code), monospace" fontSize="11" fill="#41484A" textAnchor="middle" aria-hidden="true">
                <text x="295" y="133">1</text>
                <text x="260.5" y="128">2</text>
                <text x="225.4" y="118">3</text>
                <text x="187.5" y="104">4</text>
                <text x="144.6" y="87">5</text>
                <text x="94.5" y="68">6</text>
                <text x="35" y="52" fill="#92400E">7</text>
              </g>
            </svg>
          </div>
        </div>
      </section>

      {/* Two ways in */}
      <section id="start" className="scroll-mt-[76px] bg-background pt-10 pb-6 lg:pt-[72px]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 sm:px-6">
          <h2 className="font-display text-[26px] leading-[38px] font-semibold text-primary sm:text-[32px] sm:leading-[44px]">
            {t("how.waysHeading")}
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6">
              <div className="flex items-center gap-2.5">
                <Mail className="size-6 text-primary" aria-hidden="true" />
                <h3 className="font-display text-[22px] font-semibold text-primary sm:text-[24px]">
                  {t("how.wayATitle")}
                </h3>
              </div>
              <p className="text-[16px] leading-[28px] text-muted-foreground">{t("how.wayABody")}</p>
              <p className="text-[15px] leading-[25px] text-muted-foreground">{t("how.wayANote")}</p>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface p-6">
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="size-6 text-accent-text" aria-hidden="true" />
                  <h3 className="font-display text-[22px] font-semibold text-primary sm:text-[24px]">
                    {t("how.wayBTitle")}
                  </h3>
                </div>
                <p className="text-[16px] leading-[28px] text-muted-foreground">
                  {t("how.wayBPrefix")}{" "}
                  <span dir="ltr" className="whitespace-nowrap rounded-sm bg-surface-low px-2 py-0.5 font-code text-[14px] text-primary">
                    XXXX-XXXX-XXXX
                  </span>
                  {t("how.wayBSuffix")}
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href="/redeem"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-accent px-6 text-[15px] font-semibold text-on-accent shadow-sm transition duration-150 hover:-translate-y-px hover:bg-accent-strong hover:shadow-md active:translate-y-0"
                >
                  <span>{t("how.wayBRegister")}</span>
                  <ArrowRight className="flip-rtl size-[18px]" aria-hidden="true" />
                </Link>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-control-border bg-surface px-4 text-[15px] font-medium text-primary transition-colors duration-150 hover:bg-surface-low"
                >
                  <img src="/templates/al-awal/whatsapp.svg" width={20} height={20} alt="" />
                  <span>{t("how.wayBWhatsapp")}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Seven student steps */}
      <section id="steps" className="scroll-mt-[76px] bg-background py-6">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 sm:px-6">
          <h2 className="font-display text-[26px] leading-[38px] font-semibold text-primary sm:text-[32px] sm:leading-[44px]">
            {t("how.pathHeading")}
          </h2>
          <ol className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {pathSteps.map((step) => (
              <li
                key={step.num}
                className={
                  step.final
                    ? "flex gap-4 rounded-lg border border-accent/50 bg-surface p-4 sm:p-6 md:col-span-2"
                    : "flex gap-4 rounded-lg border border-border bg-surface p-4 sm:p-6"
                }
              >
                <span
                  aria-hidden="true"
                  className={
                    step.final
                      ? "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent font-code text-[14px] font-semibold text-on-accent nums"
                      : "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary font-code text-[14px] font-semibold text-on-primary nums"
                  }
                >
                  {step.num}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="font-display text-[20px] leading-[30px] font-semibold text-foreground">{step.title}</h3>
                  <p className="text-[15px] leading-[25px] text-muted-foreground">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Rules (2 boxes: one device + before the quiz; guardian consent omitted per ADR-017) */}
      <section className="bg-background pt-6 pb-10 lg:pb-[72px]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 sm:px-6">
          <h2 className="font-display text-[26px] leading-[38px] font-semibold text-primary sm:text-[32px] sm:leading-[44px]">
            {t("how.rulesHeading")}
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div
              id="device"
              className="scroll-mt-[92px] flex flex-col gap-4 rounded-lg border border-accent/40 bg-warning-bg p-6"
            >
              <div className="flex items-center gap-2.5 text-warning-text">
                <MonitorSmartphone className="size-6" aria-hidden="true" />
                <h3 className="font-display text-[22px] font-semibold sm:text-[24px]">{t("how.deviceTitle")}</h3>
              </div>
              <p className="text-[16px] leading-[28px] text-foreground">{t("how.deviceBody1")}</p>
              <p className="text-[15px] leading-[25px] text-foreground">{t("how.deviceBody2")}</p>
              <Link
                href="/login"
                className="group inline-flex min-h-[44px] items-center gap-1.5 self-start text-[15px] font-semibold text-warning-text"
              >
                <span className="underline-offset-4 group-hover:underline">{t("how.deviceLink")}</span>
                <ArrowRight className="flip-rtl size-[18px]" aria-hidden="true" />
              </Link>
            </div>

            <div
              id="quiz"
              className="scroll-mt-[92px] flex flex-col gap-4 rounded-lg border border-primary/40 bg-surface p-6"
            >
              <div className="flex items-center gap-2.5 text-primary">
                <ClipboardCheck className="size-6" aria-hidden="true" />
                <h3 className="font-display text-[22px] font-semibold sm:text-[24px]">{t("how.quizTitle")}</h3>
              </div>
              <ul className="flex flex-col gap-3 text-[16px] leading-[28px] text-foreground">
                {quizRules.map((rule) => {
                  const Icon = rule.icon;
                  return (
                    <li key={rule.text} className="flex items-start gap-2.5">
                      <Icon className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
                      <span>{rule.text}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
