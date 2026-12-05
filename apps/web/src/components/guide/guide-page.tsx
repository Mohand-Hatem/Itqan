"use client";

import {
  Bell,
  BookMarked,
  Check,
  ClipboardCheck,
  Clock3,
  Eye,
  FileText,
  Folder,
  Globe,
  LayoutDashboard,
  LibraryBig,
  ListTree,
  Lock,
  Mail,
  MessageSquare,
  NotebookText,
  Palette,
  RefreshCw,
  Settings,
  ShieldCheck,
  SquarePlay,
  UserRoundPlus,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { ItqanMark } from "@/components/shell/itqan-mark";
import { useShellData } from "@/components/shell/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type RoleKind = "teacher" | "assistant" | "both";

const shotCard = "grid gap-0 rounded-card bg-paper px-[18px] py-3.5 shadow-card";
const miniRow = "flex items-center gap-2.5 border-t border-line py-[11px] text-sm";
const miniBtn =
  "inline-flex min-h-8 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-sun px-2.5 font-display text-[13px] leading-none font-bold text-ink shadow-[0_2px_0_var(--ink)]";
const miniBtnLight =
  "inline-flex min-h-8 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-paper px-2.5 font-display text-[13px] leading-none font-bold text-ink shadow-[0_2px_0_var(--ink)]";

/** guide.html: six-step staff workflow guide, clickable cycle bar, decorative UI slices, and role comparison. */
export function GuidePageView() {
  const t = useTranslations("guide");
  const format = useFormatter();
  const shell = useShellData();
  const isTeacher = shell?.person.role === "teacher";
  const academyName = shell?.academy.name || t("sample.academy");
  const logoUrl = shell?.academy.logoUrl ?? null;

  const cycle = [
    { n: 1, id: "s1", title: t("steps.s1.title"), who: t("cycle.teacherOnce") },
    { n: 2, id: "s2", title: t("steps.s2.title"), who: t("roles.both") },
    { n: 3, id: "s3", title: t("steps.s3.title"), who: t("roles.both") },
    { n: 4, id: "s4", title: t("steps.s4.title"), who: t("roles.both") },
    { n: 5, id: "s5", title: t("steps.s5.title"), who: t("roles.both") },
    { n: 6, id: "s6", title: t("steps.s6.title"), who: t("roles.both") },
  ];

  return (
    <div className="pb-6">
      {/* Intro + Role legend */}
      <section className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-7 gap-y-[18px] max-[680px]:grid-cols-1">
        <div>
          <h2 className="font-display text-[clamp(28px,3vw,38px)] leading-tight font-extrabold">{t("intro.title")}</h2>
          <p className="mt-2 max-w-[62ch] text-base text-ink-2">{t("intro.lead")}</p>
        </div>
        <div className="flex flex-wrap gap-2" aria-label={t("roles.label")}>
          <RolePill kind="teacher" label={t("roles.teacher")} />
          <RolePill kind="assistant" label={t("roles.assistant")} />
          <RolePill kind="both" label={t("roles.both")} />
        </div>
      </section>

      {/* 6-step clickable cycle */}
      <Card className="mt-[22px] p-[22px]">
        <nav aria-label={t("cycle.label")}>
          <ol className="relative m-0 grid list-none grid-cols-6 gap-2.5 p-0 before:absolute before:inset-x-[8%] before:top-[25px] before:z-0 before:border-t-2 before:border-dashed before:border-[#D9C69A] before:content-[''] max-[1100px]:grid-cols-3 max-[1100px]:gap-y-[18px] max-[1100px]:before:hidden">
            {cycle.map((item) => (
              <li key={item.id} className="relative z-[1]">
                <a
                  href={`#${item.id}`}
                  className="group grid justify-items-center gap-2 rounded-[14px] p-1 text-center text-ink no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue"
                >
                  <span className="grid size-[50px] place-items-center rounded-full border-2 border-ink bg-paper font-display text-xl font-extrabold tabular-nums transition-[background-color,transform] duration-180 ease-brand group-hover:-translate-y-0.5 group-hover:bg-sun">
                    {format.number(item.n)}
                  </span>
                  <b className="text-sm leading-snug font-bold">{item.title}</b>
                  <small className="text-xs text-ink-2">{item.who}</small>
                </a>
              </li>
            ))}
          </ol>
          <p className="mt-3.5 flex items-center justify-center gap-2 text-[13.5px] text-ink-2">
            <RefreshCw aria-hidden className="size-[17px] shrink-0" />
            <span>{t("cycle.loop")}</span>
          </p>
        </nav>
      </Card>

      {/* Steps 1 to 6 */}
      <div className="mt-3 grid">
        {/* Step 1 */}
        <StepSection
          id="s1"
          number={1}
          title={t("steps.s1.title")}
          role="teacher"
          roleLabel={t("roles.teacherOnly")}
          lead={t("steps.s1.lead")}
          items={[
            { text: t("steps.s1.t1") },
            { text: t("steps.s1.t2") },
            { text: t("steps.s1.t3") },
            { text: t("steps.s1.t4") },
          ]}
          actions={
            isTeacher ? (
              <>
                <Button asChild size="sm" className="min-h-[46px] text-[15.5px]">
                  <Link href="/profile#academy">
                    <Palette aria-hidden />
                    {t("steps.s1.ctaSettings")}
                  </Link>
                </Button>
                <Button asChild variant="light" size="sm" className="min-h-[46px] text-[15.5px]">
                  <Link href="/accounts?tab=staff">
                    <UserRoundPlus aria-hidden />
                    {t("steps.s1.ctaAssistant")}
                  </Link>
                </Button>
              </>
            ) : null
          }
          preview={
            <div className={shotCard} aria-hidden="true">
              <ShotCap icon={Globe} label={t("steps.s1.preview.cap")} />
              <div className="grid gap-0 border-t border-line py-[11px] pb-3 text-sm">
                <div className="flex items-center gap-2 pb-2.5 font-display font-extrabold">
                  {logoUrl ? (
                    <img src={logoUrl} alt="" className="size-7 rounded-lg object-cover" />
                  ) : (
                    <ItqanMark className="size-7 shrink-0" />
                  )}
                  <bdi>{academyName}</bdi>
                </div>
                <div className="rounded-xl bg-sun p-4 font-display text-lg font-extrabold text-ink">
                  {t("steps.s1.preview.hero")}
                </div>
              </div>
              <div className={miniRow}>
                <Avatar kind="assistant" initial={t("sample.assistantInitial")} className="size-8 bg-paper text-sm" />
                <div className="min-w-0 flex-1">
                  <b className="block font-semibold">{t("sample.assistantName")}</b>
                  <small className="block text-xs text-ink-2">{t("steps.s1.preview.assistantSub")}</small>
                </div>
                <Badge variant="warn" className="min-h-[22px] text-[11.5px]">
                  {t("steps.s1.preview.newChip")}
                </Badge>
              </div>
            </div>
          }
        />

        {/* Step 2 */}
        <StepSection
          id="s2"
          number={2}
          even
          title={t("steps.s2.title")}
          role="both"
          roleLabel={t("roles.both")}
          lead={t("steps.s2.lead")}
          items={[
            { text: t("steps.s2.t1") },
            { text: t("steps.s2.t2") },
            { text: t("steps.s2.t3") },
            { text: t("steps.s2.t4") },
          ]}
          rule={{ icon: Eye, text: t("steps.s2.rule") }}
          actions={
            <Button asChild size="sm" className="min-h-[46px] text-[15.5px]">
              <Link href="/courses">
                <LibraryBig aria-hidden />
                {t("steps.s2.cta")}
              </Link>
            </Button>
          }
          preview={
            <div className={shotCard} aria-hidden="true">
              <ShotCap icon={ListTree} label={t("steps.s2.preview.cap")} />
              <div className={miniRow}>
                <KindBox tone="ch" icon={BookMarked} />
                <div className="min-w-0 flex-1">
                  <b className="font-semibold">{t("steps.s2.preview.ch1")}</b>
                </div>
                <MiniSwitch on />
              </div>
              <div className={cn(miniRow, "ps-7")}>
                <KindBox tone="le" icon={NotebookText} />
                <div className="min-w-0 flex-1">
                  <b className="font-semibold">{t("steps.s2.preview.lec1")}</b>
                </div>
                <MiniSwitch on />
              </div>
              <div className={cn(miniRow, "ps-14 max-[680px]:ps-7")}>
                <KindBox tone="vi" icon={SquarePlay} />
                <div className="min-w-0 flex-1">
                  <b className="block font-semibold">{t("steps.s2.preview.vid")}</b>
                  <small className="block text-xs text-ink-2">{t("steps.s2.preview.vidSub")}</small>
                </div>
                <MiniSwitch on />
              </div>
              <div className={cn(miniRow, "ps-14 max-[680px]:ps-7")}>
                <KindBox tone="fi" icon={FileText} />
                <div className="min-w-0 flex-1">
                  <b className="block font-semibold">{t("steps.s2.preview.pdf")}</b>
                  <small className="block text-xs text-ink-2">PDF</small>
                </div>
                <Badge variant="off" className="min-h-[22px] text-[11.5px]">
                  {t("steps.s2.preview.viewOnly")}
                </Badge>
                <MiniSwitch on />
              </div>
              <div className={cn(miniRow, "ps-7")}>
                <KindBox tone="le" icon={Folder} />
                <div className="min-w-0 flex-1">
                  <b className="block font-semibold">{t("steps.s2.preview.folder")}</b>
                  <small className="block text-xs text-ink-2">{t("steps.s2.preview.folderSub")}</small>
                </div>
                <MiniSwitch on={false} />
              </div>
            </div>
          }
        />

        {/* Step 3 */}
        <StepSection
          id="s3"
          number={3}
          title={t("steps.s3.title")}
          role="both"
          roleLabel={t("roles.both")}
          lead={t("steps.s3.lead")}
          items={[
            { text: t("steps.s3.t1") },
            { text: t("steps.s3.t2") },
            { text: t("steps.s3.t3") },
            { text: t("steps.s3.t4") },
          ]}
          rule={{ icon: Lock, text: t("steps.s3.rule") }}
          actions={
            <Button asChild size="sm" className="min-h-[46px] text-[15.5px]">
              <Link href="/quizzes">
                <ClipboardCheck aria-hidden />
                {t("steps.s3.cta")}
              </Link>
            </Button>
          }
          preview={
            <div className={shotCard} aria-hidden="true">
              <ShotCap icon={Settings} label={t("steps.s3.preview.cap")} />
              <div className={miniRow}>
                <KindBox tone="ch" icon={ClipboardCheck} />
                <div className="min-w-0 flex-1">
                  <b className="block font-semibold">{t("steps.s3.preview.quizTitle")}</b>
                  <small className="block text-xs text-ink-2">{t("steps.s3.preview.quizSub")}</small>
                </div>
                <Badge variant="info" className="min-h-[22px] text-[11.5px]">
                  {t("steps.s3.preview.scheduled")}
                </Badge>
              </div>
              <div className={miniRow}>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="off" className="min-h-[22px] text-[11.5px]">{t("steps.s3.preview.c1")}</Badge>
                  <Badge variant="off" className="min-h-[22px] text-[11.5px]">{t("steps.s3.preview.c2")}</Badge>
                  <Badge variant="off" className="min-h-[22px] text-[11.5px]">{t("steps.s3.preview.c3")}</Badge>
                  <Badge variant="off" className="min-h-[22px] text-[11.5px]">{t("steps.s3.preview.c4")}</Badge>
                  <Badge variant="ok" className="min-h-[22px] text-[11.5px]">{t("steps.s3.preview.c5")}</Badge>
                  <Badge variant="ok" className="min-h-[22px] text-[11.5px]">{t("steps.s3.preview.c6")}</Badge>
                </div>
              </div>
            </div>
          }
        />

        {/* Step 4 (ADR-017: guardian consent removed) */}
        <StepSection
          id="s4"
          number={4}
          even
          title={t("steps.s4.title")}
          role="both"
          roleLabel={t("roles.both")}
          lead={t("steps.s4.lead")}
          items={[
            { text: t("steps.s4.t1"), tag: t("roles.teacher") },
            { text: t("steps.s4.t2") },
            { text: t("steps.s4.t3") },
          ]}
          actions={
            <>
              <Button asChild size="sm" className="min-h-[46px] text-[15.5px]">
                <Link href="/students/new">
                  <UserRoundPlus aria-hidden />
                  {t("steps.s4.ctaNew")}
                </Link>
              </Button>
              <Button asChild variant="light" size="sm" className="min-h-[46px] text-[15.5px]">
                <Link href="/accounts?tab=codes">
                  <Lock aria-hidden />
                  {t("steps.s4.ctaCodes")}
                </Link>
              </Button>
            </>
          }
          preview={
            <div className={shotCard} aria-hidden="true">
              <ShotCap icon={UsersRound} label={t("steps.s4.preview.cap")} />
              <div className="grid grid-cols-3 border-t border-line max-[680px]:grid-cols-1">
                <div className="flex flex-col items-center gap-1.5 px-2 py-3.5 text-center text-sm">
                  <KindBox tone="ch" icon={Lock} />
                  <b className="font-semibold">{t("steps.s4.preview.wayCode")}</b>
                  <small className="text-[11.5px] text-ink-2">{t("steps.s4.preview.wayCodeSub")}</small>
                </div>
                <div className="flex flex-col items-center gap-1.5 border-s border-line px-2 py-3.5 text-center text-sm max-[680px]:border-s-0 max-[680px]:border-t">
                  <KindBox tone="vi" icon={Mail} />
                  <b className="font-semibold">{t("steps.s4.preview.wayInvite")}</b>
                  <small className="text-[11.5px] text-ink-2">{t("steps.s4.preview.wayInviteSub")}</small>
                </div>
                <div className="flex flex-col items-center gap-1.5 border-s border-line px-2 py-3.5 text-center text-sm max-[680px]:border-s-0 max-[680px]:border-t">
                  <KindBox tone="fi" icon={UserRoundPlus} />
                  <b className="font-semibold">{t("steps.s4.preview.wayDirect")}</b>
                  <small className="text-[11.5px] text-ink-2">{t("steps.s4.preview.wayDirectSub")}</small>
                </div>
              </div>
              <div className={miniRow}>
                <Avatar kind="student" initial={t("sample.studentOmarInitial")} className="size-8 bg-paper text-sm" />
                <div className="min-w-0 flex-1">
                  <b className="block font-semibold">{t("sample.studentOmar")}</b>
                  <small className="block text-xs text-ink-2">{t("steps.s4.preview.activeSub")}</small>
                </div>
                <Badge variant="ok" className="min-h-[22px] text-[11.5px]">
                  {t("steps.s4.preview.activeChip")}
                </Badge>
              </div>
            </div>
          }
        />

        {/* Step 5 */}
        <StepSection
          id="s5"
          number={5}
          title={t("steps.s5.title")}
          role="both"
          roleLabel={t("roles.both")}
          lead={t("steps.s5.lead")}
          items={[
            { text: t("steps.s5.t1") },
            { text: t("steps.s5.t2") },
            { text: t("steps.s5.t3") },
          ]}
          actions={
            <>
              <Button asChild size="sm" className="min-h-[46px] text-[15.5px]">
                <Link href="/notifications">
                  <Bell aria-hidden />
                  {t("steps.s5.ctaNotifications")}
                </Link>
              </Button>
              <Button asChild variant="light" size="sm" className="min-h-[46px] text-[15.5px]">
                <Link href="/">
                  <LayoutDashboard aria-hidden />
                  {t("steps.s5.ctaOverview")}
                </Link>
              </Button>
            </>
          }
          preview={
            <div className={shotCard} aria-hidden="true">
              <ShotCap icon={Bell} label={t("steps.s5.preview.cap")} />
              <div className={miniRow}>
                <Avatar kind="student" initial={t("sample.studentYoussefInitial")} className="size-8 bg-paper text-sm" />
                <div className="min-w-0 flex-1">
                  <b className="block font-semibold">{t("sample.studentYoussef")}</b>
                  <small className="block text-xs text-ink-2">{t("steps.s5.preview.req1")}</small>
                </div>
                <span className={miniBtn}>{t("steps.s5.preview.approve")}</span>
              </div>
              <div className={miniRow}>
                <Avatar kind="student" initial={t("sample.studentMariamInitial")} className="size-8 bg-paper text-sm" />
                <div className="min-w-0 flex-1">
                  <b className="block font-semibold">{t("sample.studentMariam")}</b>
                  <small className="block text-xs text-ink-2">{t("steps.s5.preview.req2")}</small>
                </div>
                <span className={miniBtn}>{t("steps.s5.preview.approve")}</span>
              </div>
              <div className={miniRow}>
                <KindBox tone="fi" icon={MessageSquare} />
                <div className="min-w-0 flex-1">
                  <b className="block font-semibold">{t("steps.s5.preview.qTitle")}</b>
                  <small className="block text-xs text-ink-2">{t("steps.s5.preview.qBody")}</small>
                </div>
              </div>
            </div>
          }
        />

        {/* Step 6 */}
        <StepSection
          id="s6"
          number={6}
          even
          last
          title={t("steps.s6.title")}
          role="both"
          roleLabel={t("roles.both")}
          lead={t("steps.s6.lead")}
          items={[
            { text: t("steps.s6.t1") },
            { text: t("steps.s6.t2") },
            { text: t("steps.s6.t3") },
          ]}
          rule={{ icon: ShieldCheck, text: t("steps.s6.rule") }}
          actions={
            <>
              <Button asChild size="sm" className="min-h-[46px] text-[15.5px]">
                <Link href="/quizzes">
                  <UsersRound aria-hidden />
                  {t("steps.s6.ctaResults")}
                </Link>
              </Button>
              {isTeacher && (
                <Button asChild variant="light" size="sm" className="min-h-[46px] text-[15.5px]">
                  <Link href="/notifications?tab=log">
                    <ShieldCheck aria-hidden />
                    {t("steps.s6.ctaLog")}
                  </Link>
                </Button>
              )}
            </>
          }
          preview={
            <div className={shotCard} aria-hidden="true">
              <ShotCap icon={Clock3} label={t("steps.s6.preview.cap")} />
              <div className={miniRow}>
                <Avatar kind="student" initial={t("sample.studentMariamInitial")} className="size-8 bg-paper text-sm" />
                <div className="min-w-0 flex-1">
                  <b className="block font-semibold">{t("sample.studentMariam")}</b>
                  <small className="block text-xs text-ink-2">{t("steps.s6.preview.inProgress")}</small>
                </div>
                <span className="font-bold text-[#B8341A] tabular-nums">{t("steps.s6.preview.timeLeft")}</span>
                <span className={miniBtnLight}>{t("steps.s6.preview.help")}</span>
              </div>
              <div className={miniRow}>
                <Avatar kind="student" initial={t("sample.studentOmarInitial")} className="size-8 bg-paper text-sm" />
                <div className="min-w-0 flex-1">
                  <b className="block font-semibold">{t("sample.studentOmar")}</b>
                  <small className="block text-xs text-ink-2">{t("steps.s6.preview.submitted")}</small>
                </div>
                <b className="font-bold tabular-nums">{t("steps.s6.preview.score")}</b>
              </div>
              <div className={miniRow}>
                <KindBox tone="ch" icon={Eye} />
                <div className="min-w-0 flex-1">
                  <b className="block font-semibold">{t("steps.s6.preview.examTitle")}</b>
                  <small className="block text-xs text-ink-2">{t("steps.s6.preview.examSub")}</small>
                </div>
                <span className={miniBtn}>{t("steps.s6.preview.release")}</span>
              </div>
            </div>
          }
        />
      </div>

      {/* Closing role comparison */}
      <div className="mt-[18px] grid grid-cols-2 gap-[18px] max-[680px]:grid-cols-1">
        <Card>
          <h3 className="flex items-center gap-2.5 font-display text-lg font-extrabold">
            <Avatar kind="assistant" initial={t("sample.assistantInitial")} className="size-9 bg-paper text-[15px]" />
            <span>{t("closing.assistantTitle")}</span>
          </h3>
          <ul className="mt-3 grid list-none gap-2 p-0 text-[14.5px]">
            <li className="flex items-start gap-2">
              <Check aria-hidden className="mt-1 size-[17px] shrink-0 text-[#22694F]" />
              <span>{t("closing.assistant1")}</span>
            </li>
            <li className="flex items-start gap-2">
              <Check aria-hidden className="mt-1 size-[17px] shrink-0 text-[#22694F]" />
              <span>{t("closing.assistant2")}</span>
            </li>
          </ul>
        </Card>

        <Card>
          <h3 className="flex items-center gap-2.5 font-display text-lg font-extrabold">
            <Avatar kind="teacher" initial={t("sample.teacherInitial")} className="size-9 bg-paper text-[15px]" />
            <span>{t("closing.teacherTitle")}</span>
          </h3>
          <ul className="mt-3 grid list-none gap-2 p-0 text-[14.5px]">
            <li className="flex items-start gap-2">
              <X aria-hidden className="mt-1 size-[17px] shrink-0 text-[#B8341A]" />
              <span>{t("closing.teacher1")}</span>
            </li>
            <li className="flex items-start gap-2">
              <X aria-hidden className="mt-1 size-[17px] shrink-0 text-[#B8341A]" />
              <span>{t("closing.teacher2")}</span>
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}

function RolePill({ kind, label }: { kind: RoleKind; label: string }) {
  const t = useTranslations("guide.sample");
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-paper py-1 ps-1 pe-3 text-[13.5px] font-semibold shadow-card">
      {kind === "both" ? (
        <span className="inline-flex items-center">
          <Avatar kind="teacher" initial={t("teacherInitial")} className="size-7 border-[1.5px] bg-paper text-xs" />
          <Avatar kind="assistant" initial={t("assistantInitial")} className="-ms-2.5 size-7 border-[1.5px] bg-paper text-xs" />
        </span>
      ) : (
        <Avatar
          kind={kind}
          initial={kind === "teacher" ? t("teacherInitial") : t("assistantInitial")}
          className="size-7 border-[1.5px] bg-paper text-xs"
        />
      )}
      <span>{label}</span>
    </span>
  );
}

function StepSection({
  id,
  number,
  even = false,
  last = false,
  title,
  role,
  roleLabel,
  lead,
  items,
  rule,
  actions,
  preview,
}: {
  id: string;
  number: number;
  even?: boolean;
  last?: boolean;
  title: string;
  role: RoleKind;
  roleLabel: string;
  lead: string;
  items: { text: string; tag?: string }[];
  rule?: { icon: LucideIcon; text: string };
  actions?: React.ReactNode;
  preview: React.ReactNode;
}) {
  const format = useFormatter();
  const RuleIcon = rule?.icon;

  return (
    <section
      id={id}
      aria-labelledby={`h-${id}`}
      className={cn(
        "grid scroll-mt-4 grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] items-center gap-9 px-1 py-[34px] max-[1100px]:grid-cols-1 max-[680px]:px-0 max-[680px]:py-[26px]",
        !last && "border-b-2 border-dashed border-[#E3D3AE]",
      )}
    >
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ink font-display text-[19px] font-extrabold text-sun tabular-nums">
            {format.number(number)}
          </span>
          <h3 id={`h-${id}`} className="font-display text-[23px] font-extrabold">
            {title}
          </h3>
          <RolePill kind={role} label={roleLabel} />
        </div>

        <p className="mt-3 mb-3.5 max-w-[56ch] text-[15.5px] text-ink-2">{lead}</p>

        <ul className="m-0 grid list-none gap-2.5 p-0">
          {items.map((item, i) => (
            <li key={i} className="flex items-start gap-2.5 text-[15px] leading-relaxed">
              <span className="mt-[3px] grid size-[26px] shrink-0 place-items-center rounded-full bg-mint-tint text-[#22694F]">
                <Check aria-hidden className="size-4" />
              </span>
              <span>
                {item.text}
                {item.tag && (
                  <span className="ms-1.5 inline-block rounded-full bg-sun-tint px-2 py-0.5 align-[2px] text-[11.5px] font-semibold text-[#7A5200]">
                    {item.tag}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>

        {rule && RuleIcon && (
          <p className="mt-4 flex items-start gap-2.5 rounded-xl bg-blue-tint px-3.5 py-3 text-sm leading-relaxed text-[#183A8C]">
            <RuleIcon aria-hidden className="mt-0.5 size-[18px] shrink-0" />
            <span>{rule.text}</span>
          </p>
        )}

        {actions && <div className="mt-[18px] flex flex-wrap gap-2.5">{actions}</div>}
      </div>

      <div className={cn(even && "min-[1101px]:order-first")}>{preview}</div>
    </section>
  );
}

function ShotCap({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <span className="flex items-center gap-1.5 pb-2 text-[12.5px] text-ink-2">
      <Icon aria-hidden className="size-[15px] shrink-0" />
      <span>{label}</span>
    </span>
  );
}

function KindBox({ tone, icon: Icon }: { tone: "ch" | "le" | "vi" | "fi"; icon: LucideIcon }) {
  const styles = {
    ch: "bg-ink text-sun",
    le: "bg-[#F3EBDA] text-ink",
    vi: "bg-blue-tint text-[#1F47B0]",
    fi: "bg-mint-tint text-[#22694F]",
  }[tone];
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center rounded-[9px]", styles)}>
      <Icon aria-hidden className="size-[17px]" />
    </span>
  );
}

function MiniSwitch({ on }: { on: boolean }) {
  return (
    <span
      className={cn(
        "relative block h-[22px] w-[38px] shrink-0 rounded-full border-2 border-ink",
        on ? "bg-sun" : "bg-paper",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 size-3.5 rounded-full bg-ink",
          on ? "end-0.5" : "start-0.5",
        )}
      />
    </span>
  );
}
