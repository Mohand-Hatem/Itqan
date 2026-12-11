import Link from "next/link";
import type { PublicSettingsResponse } from "@itqan/shared";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  FileText,
  MessageSquare,
  MonitorPlay,
  PlayCircle,
  Rotate3d,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { whatsappHref } from "@/templates/shared/whatsapp-href";
import { SubjectViz, SurfaceCanvas, type SubjectVizKind } from "./math-visuals";

export function AlAwalHome({ site }: { site: PublicSettingsResponse }) {
  const t = useTranslations("alAwal");
  const tCommon = useTranslations("common");
  const waUrl = whatsappHref(site.contact.whatsapp, tCommon("whatsappDefaultMessage"));

  const heroTitle = site.hero.title || t("hero.title");
  const heroSubtitle = site.hero.subtitle || t("hero.subtitle");

  const subjects: Array<{
    kind: SubjectVizKind;
    title: string;
    body: string;
    aria: string;
    formula: string;
  }> = [
    {
      kind: "calc",
      title: t("subjects.calcTitle"),
      body: t("subjects.calcBody"),
      aria: t("subjects.calcAria"),
      formula: "∫₀¹ 3x² dx = 1",
    },
    {
      kind: "linalg",
      title: t("subjects.linalgTitle"),
      body: t("subjects.linalgBody"),
      aria: t("subjects.linalgAria"),
      formula: "Av = λv",
    },
    {
      kind: "ode",
      title: t("subjects.odeTitle"),
      body: t("subjects.odeBody"),
      aria: t("subjects.odeAria"),
      formula: "y″ + ω²y = 0",
    },
    {
      kind: "stats",
      title: t("subjects.statsTitle"),
      body: t("subjects.statsBody"),
      aria: t("subjects.statsAria"),
      formula: "P(A|B) = P(A∩B) / P(B)",
    },
  ];

  const tools = [
    { icon: MonitorPlay, title: t("tools.videoTitle"), body: t("tools.videoBody") },
    { icon: BookOpen, title: t("tools.pdfTitle"), body: t("tools.pdfBody") },
    { icon: ClipboardCheck, title: t("tools.quizTitle"), body: t("tools.quizBody") },
    { icon: MessageSquare, title: t("tools.qaTitle"), body: t("tools.qaBody") },
  ];

  const steps = [
    { num: "1", title: t("steps.s1Title"), body: t("steps.s1Body") },
    { num: "2", title: t("steps.s2Title"), body: t("steps.s2Body") },
    { num: "3", title: t("steps.s3Title"), body: t("steps.s3Body") },
    { num: "4", title: t("steps.s4Title"), body: t("steps.s4Body") },
  ];

  return (
    <main id="main-content">
      {/* Hero */}
      <section className="graph-paper border-b border-border">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:py-[72px]">
          <div className="flex flex-col gap-6 lg:col-span-6">
            <h1 className="font-display text-[30px] leading-[40px] font-bold text-primary sm:text-[40px] sm:leading-[54px]">
              <bdi>{heroTitle}</bdi>
            </h1>
            <p className="max-w-[60ch] text-[16px] leading-[28px] text-muted-foreground">
              <bdi>{heroSubtitle}</bdi>
            </p>
            <ul className="flex flex-wrap items-center gap-2" aria-label={t("hero.highlightsLabel")}>
              <li className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-1 text-[14px] font-medium text-foreground">
                <PlayCircle className="size-[18px] text-accent-text" aria-hidden="true" />
                <span>{t("hero.chipVideo")}</span>
              </li>
              <li className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-1 text-[14px] font-medium text-foreground">
                <FileText className="size-[18px] text-primary" aria-hidden="true" />
                <span>{t("hero.chipPdf")}</span>
              </li>
              <li className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-1 text-[14px] font-medium text-foreground">
                <CheckCircle2 className="size-[18px] text-success" aria-hidden="true" />
                <span>{t("hero.chipQuiz")}</span>
              </li>
            </ul>
            <div className="flex flex-col gap-4 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href="/redeem"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-accent px-6 text-[15px] font-semibold text-on-accent shadow-sm transition duration-150 hover:-translate-y-px hover:bg-accent-strong hover:shadow-md active:translate-y-0"
              >
                <span>{t("hero.ctaPrimary")}</span>
                <ArrowRight className="flip-rtl size-[18px]" aria-hidden="true" />
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-control-border bg-surface px-6 text-[15px] font-medium text-primary transition-colors duration-150 hover:bg-surface-low active:translate-y-px"
              >
                {t("hero.ctaSecondary")}
              </Link>
            </div>
          </div>

          {/* Interactive surface board */}
          <div className="lg:col-span-6">
            <div className="flex flex-col gap-4 rounded-xl border border-board-border bg-primary p-4 shadow-md sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-board-border pb-2">
                <span className="text-[14px] font-medium text-accent-on-board">{t("hero.boardLabel")}</span>
                <span dir="ltr" className="whitespace-nowrap font-code text-[13px] text-on-primary sm:text-[14px]">
                  f(x, y) = x² − y² + sin(xy)
                </span>
              </div>
              <div className="overflow-hidden rounded-lg border border-board-border bg-board-deep">
                <SurfaceCanvas ariaLabel={t("hero.boardAria")} />
              </div>
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <span dir="ltr" className="text-left font-code text-[12px] leading-[20px] text-accent-on-board sm:text-[14px]">
                  <span className="inline-block whitespace-nowrap">∇f(x, y) = (2x + y cos(xy),</span>{" "}
                  <span className="inline-block whitespace-nowrap">−2y + x cos(xy))</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[13px] text-on-primary/80">
                  <Rotate3d className="size-4" aria-hidden="true" />
                  <span>{t("hero.dragHint")}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Informational subject areas (FR-T10: static template subjects, never a public DB course catalog) */}
      <section id="subjects" className="scroll-mt-[76px] bg-background py-10 lg:py-[72px]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 sm:px-6">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-[26px] leading-[38px] font-semibold text-primary sm:text-[32px] sm:leading-[44px]">
              {t("subjects.heading")}
            </h2>
            <p className="text-[16px] leading-[28px] text-muted-foreground">{t("subjects.sub")}</p>
          </div>
          <div className="grid grid-cols-1 items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {subjects.map((sub) => (
              <article
                key={sub.kind}
                className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface p-6 shadow-sm"
              >
                <div className="flex flex-col gap-4">
                  <div className="rounded-md border border-board-border bg-primary p-2">
                    <SubjectViz kind={sub.kind} ariaLabel={sub.aria} />
                  </div>
                  <h3 className="font-display text-[20px] leading-[30px] font-semibold text-foreground">{sub.title}</h3>
                  <p className="text-[15px] leading-[25px] text-muted-foreground">{sub.body}</p>
                </div>
                <span dir="ltr" className="self-start rounded-sm bg-surface-low px-2 py-1 font-code text-[14px] text-primary">
                  {sub.formula}
                </span>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Lecturer strip */}
      <section id="lecturer" className="scroll-mt-[76px] border-y border-border bg-surface py-10 lg:py-[72px]">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 sm:px-6 md:grid-cols-12">
          <div className="flex justify-center md:col-span-4">
            <div className="size-48 overflow-hidden rounded-full border-2 border-primary bg-surface-low shadow-sm ring-4 ring-accent/20 sm:size-56">
              <img
                src="/templates/al-awal/main.png"
                width={224}
                height={224}
                loading="lazy"
                decoding="async"
                alt={t("lecturer.photoAlt")}
                className="size-full object-cover object-[50%_25%]"
              />
            </div>
          </div>
          <div className="flex flex-col gap-4 md:col-span-8">
            <h2 className="font-display text-[26px] leading-[38px] font-semibold text-primary sm:text-[32px] sm:leading-[44px]">
              {t("lecturer.heading")}
            </h2>
            <div className="flex flex-col gap-1">
              <p className="font-display text-[20px] font-semibold text-foreground">{t("lecturer.name")}</p>
              <p className="text-[15px] text-muted-foreground">{t("lecturer.role")}</p>
            </div>
            <p className="max-w-[65ch] text-[16px] leading-[28px] text-foreground">{t("lecturer.summary")}</p>
            <div>
              <Link
                href="/about"
                className="group inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-semibold text-primary hover:text-primary-hover"
              >
                <span className="underline-offset-4 group-hover:underline">{t("lecturer.readMore")}</span>
                <ArrowRight className="flip-rtl size-[18px] transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Study tools */}
      <section className="bg-background py-10 lg:py-[72px]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 sm:px-6">
          <h2 className="font-display text-[26px] leading-[38px] font-semibold text-primary sm:text-[32px] sm:leading-[44px]">
            {t("tools.heading")}
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {tools.map((tool) => {
              const Icon = tool.icon;
              return (
                <div key={tool.title} className="flex items-start gap-4 rounded-lg border border-border bg-surface p-6">
                  <Icon className="size-7 shrink-0 text-primary" aria-hidden="true" />
                  <div className="flex flex-col gap-1">
                    <h3 className="font-display text-[20px] leading-[30px] font-semibold text-foreground">{tool.title}</h3>
                    <p className="text-[15px] leading-[25px] text-muted-foreground">{tool.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Steps band */}
      <section className="bg-primary py-10 text-on-primary lg:py-[72px]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-[26px] leading-[38px] font-semibold text-on-primary sm:text-[32px] sm:leading-[44px]">
              {t("steps.heading")}
            </h2>
            <Link
              href="/how-it-works"
              className="group inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-accent-on-board transition-colors duration-150 hover:text-on-primary"
            >
              <span>{t("steps.detailsLink")}</span>
              <ArrowRight className="flip-rtl size-[18px]" aria-hidden="true" />
            </Link>
          </div>
          <ol className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => (
              <li
                key={step.num}
                className="flex flex-col gap-2 rounded-lg border border-board-border bg-board-deep p-6"
              >
                <span className="font-code text-[14px] text-accent-on-board nums" aria-hidden="true">
                  {step.num}
                </span>
                <h3 className="font-display text-[20px] leading-[30px] font-semibold text-on-primary">{step.title}</h3>
                <p className="text-[15px] leading-[25px] text-on-primary/80">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FAQ (5 questions — under-18 guardian consent omitted per ADR-017) */}
      <section id="faq" className="scroll-mt-[76px] bg-background py-10 lg:py-[72px]">
        <div className="mx-auto flex max-w-[900px] flex-col gap-4 px-4 sm:px-6">
          <h2 className="mb-2 font-display text-[26px] leading-[38px] font-semibold text-primary sm:text-[32px] sm:leading-[44px]">
            {t("faq.heading")}
          </h2>

          <details name="faq" open className="group rounded-lg border border-border bg-surface">
            <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-6 py-4 font-display text-[18px] leading-[28px] font-semibold text-foreground transition-colors duration-150 hover:bg-surface-low sm:text-[20px] [&::-webkit-details-marker]:hidden">
              <span>{t("faq.q1")}</span>
              <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="px-6 pb-6 text-[16px] leading-[28px] text-muted-foreground">{t("faq.a1")}</p>
          </details>

          <details name="faq" className="group rounded-lg border border-border bg-surface">
            <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-6 py-4 font-display text-[18px] leading-[28px] font-semibold text-foreground transition-colors duration-150 hover:bg-surface-low sm:text-[20px] [&::-webkit-details-marker]:hidden">
              <span>{t("faq.q2")}</span>
              <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="px-6 pb-6 text-[16px] leading-[28px] text-muted-foreground">
              {t("faq.a2Prefix")}{" "}
              <span dir="ltr" className="whitespace-nowrap font-code text-[14px] text-foreground">
                XXXX-XXXX-XXXX
              </span>
              {t("faq.a2Suffix")}
            </p>
          </details>

          <details name="faq" className="group rounded-lg border border-border bg-surface">
            <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-6 py-4 font-display text-[18px] leading-[28px] font-semibold text-foreground transition-colors duration-150 hover:bg-surface-low sm:text-[20px] [&::-webkit-details-marker]:hidden">
              <span>{t("faq.q3")}</span>
              <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="flex flex-col items-start gap-4 px-6 pb-6">
              <p className="text-[16px] leading-[28px] text-muted-foreground">{t("faq.a3")}</p>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-control-border bg-surface px-4 text-[15px] font-medium text-primary transition-colors duration-150 hover:bg-surface-low"
              >
                <img src="/templates/al-awal/whatsapp.svg" width={20} height={20} alt="" />
                <span>{tCommon("whatsappCta")}</span>
              </a>
            </div>
          </details>

          <details name="faq" className="group rounded-lg border border-border bg-surface">
            <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-6 py-4 font-display text-[18px] leading-[28px] font-semibold text-foreground transition-colors duration-150 hover:bg-surface-low sm:text-[20px] [&::-webkit-details-marker]:hidden">
              <span>{t("faq.q4")}</span>
              <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="px-6 pb-6 text-[16px] leading-[28px] text-muted-foreground">{t("faq.a4")}</p>
          </details>

          <details name="faq" className="group rounded-lg border border-border bg-surface">
            <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-6 py-4 font-display text-[18px] leading-[28px] font-semibold text-foreground transition-colors duration-150 hover:bg-surface-low sm:text-[20px] [&::-webkit-details-marker]:hidden">
              <span>{t("faq.q5")}</span>
              <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="px-6 pb-6 text-[16px] leading-[28px] text-muted-foreground">
              {t("faq.a5Prefix")}
              <Link
                href="/forgot-password"
                className="text-primary underline decoration-accent/60 underline-offset-4 hover:decoration-accent"
              >
                {t("faq.a5Link")}
              </Link>
              {t("faq.a5Suffix")}
            </p>
          </details>
        </div>
      </section>
    </main>
  );
}
