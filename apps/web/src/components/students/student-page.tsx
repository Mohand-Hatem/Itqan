"use client";

import {
  Archive,
  BookOpen,
  ChevronRight,
  Clock3,
  History as HistoryIcon,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MonitorSmartphone,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Timer,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useState } from "react";
import { useAgo, useDeviceName } from "@/components/requests/request-parts";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  type Enrollment,
  type Grade,
  type HistoryEntry,
  type StudentDetail,
  type StudentDevice,
  clock,
  percentOf,
  releasedAverage,
  useStudent,
  useStudentHistory,
} from "@/lib/students";
import { cn } from "@/lib/utils";
import { AddCourse, DeviceStepper, Line, deviceIcon, lineBtn, useEnrollmentNote, useIsTeacher, useStudentAct } from "./student-parts";

/** student.html: one student's account, courses and progress, quiz results, devices and history (steps 6.8b, 6.8c). */
export function StudentPage({ initial }: { initial: StudentDetail }) {
  const t = useTranslations("students");
  const format = useFormatter();
  const ago = useAgo();
  const now = useNow({ updateInterval: 60_000 });
  const deviceName = useDeviceName();
  const note = useEnrollmentNote();
  const isTeacher = useIsTeacher();
  const data = useStudent(initial.profile.membershipId, initial).data ?? initial;
  const { act, busy, pending } = useStudentAct(initial.profile.membershipId);
  const [resentVerification, setResentVerification] = useState(false);

  const { profile: p, courses, devices, deviceRequest, sessions } = data;
  const suspended = p.status === "suspended";
  const active = courses.filter((c) => c.status === "active");
  const ended = courses.length - active.length;
  const lastDevice = devices
    .filter((d) => d.lastSeenAt)
    .sort((a, b) => Date.parse(b.lastSeenAt!) - Date.parse(a.lastSeenAt!))[0];
  const openSessions = sessions.filter((s) => Date.parse(s.expiresAt) > now.getTime()).length;
  const pendingDevices = devices.filter((d) => d.status === "pending");
  const day = (d: string) => format.dateTime(new Date(d), { day: "numeric", month: "short", year: "numeric" });
  const items = active.reduce((sum, c) => ({ done: sum.done + c.progress.done, total: sum.total + c.progress.total }), { done: 0, total: 0 });
  const average = releasedAverage(data.grades);
  const percent = (n: number) => format.number(n / 100, { style: "percent" });

  return (
    <section aria-labelledby="t-student">
      <nav aria-label={t("page.crumbs")} className="mt-[22px] flex flex-wrap items-center gap-1.5 text-sm text-ink-2">
        <Link href="/accounts" className="inline-flex min-h-8 items-center no-underline hover:text-ink hover:underline">
          {t("page.accounts")}
        </Link>
        <ChevronRight aria-hidden className="size-[15px] rtl:-scale-x-100" />
        <Link href="/accounts" className="inline-flex min-h-8 items-center no-underline hover:text-ink hover:underline">
          {t("title")}
        </Link>
        <ChevronRight aria-hidden className="size-[15px] rtl:-scale-x-100" />
        <bdi aria-current="page" className="font-semibold text-ink">
          {p.name}
        </bdi>
      </nav>

      <div className="mt-2 flex flex-wrap items-center gap-[18px]">
        <Avatar kind="student" initial={p.name.slice(0, 1)} className="size-[76px] border-[2.5px] text-[28px] max-phone:size-15 max-phone:text-[22px]" />
        <div className="min-w-0 flex-[1_1_320px]">
          <h2 id="t-student" className="text-[28px] leading-snug font-extrabold max-phone:text-[23px]">
            <bdi>{p.name}</bdi>
          </h2>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1.5 text-[14.5px] text-ink-2">
            <bdi dir="ltr">{p.email}</bdi>
            {p.phone && <bdi dir="ltr">{p.phone}</bdi>}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Badge variant={suspended ? "bad" : "ok"}>{t(suspended ? "account.suspended" : "account.active")}</Badge>
            <Badge variant={p.emailVerified ? "ok" : "warn"}>{t(p.emailVerified ? "account.verified" : "account.unverified")}</Badge>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5 max-phone:w-full max-phone:*:w-full">
          <Button variant="light" size="sm" className="min-h-[46px]" busy={busy("signOut")} disabled={pending} onClick={() => act({ kind: "signOut" }, "signedOut")}>
            <LogOut aria-hidden />
            {t("actions.signOut")}
          </Button>
          {suspended ? (
            <Button size="sm" className="min-h-[46px]" busy={busy("status")} disabled={pending} onClick={() => act({ kind: "status", status: "active" }, "reactivated")}>
              <RotateCcw aria-hidden />
              {t("actions.reactivateShort")}
            </Button>
          ) : (
            <Button
              variant="light"
              size="sm"
              className="min-h-[46px] border-[#B8341A] text-[#B8341A] shadow-[0_3px_0_#B8341A] not-disabled:hover:bg-[#FFF4F0] not-disabled:hover:shadow-[0_5px_0_#B8341A]"
              busy={busy("status")}
              disabled={pending}
              onClick={() => act({ kind: "status", status: "suspended" }, "suspended")}
            >
              <Lock aria-hidden />
              {t("actions.suspend")}
            </Button>
          )}
        </div>
      </div>
      <p className="mt-3.5 text-sm text-ink-2">{t("page.since", { date: day(p.createdAt) })}</p>

      {deviceRequest && (
        <Notice tone="req" icon={Smartphone} title={t("page.alerts.request", { when: ago(deviceRequest.createdAt) })}>
          {deviceRequest.message && <bdi>{t("devices.quoted", { message: deviceRequest.message })} </bdi>}
          {t("page.alerts.requestBody")}
          <div className="mt-2.5">
            <Button asChild size="sm" className={lineBtn}>
              <Link href="/requests">{t("page.openRequest")}</Link>
            </Button>
          </div>
        </Notice>
      )}
      {suspended && (
        <Notice tone="stop" icon={Lock} title={t("page.alerts.suspended")}>
          {t("page.alerts.suspendedBody")}
        </Notice>
      )}
      {!p.emailVerified && (
        <Notice tone="info" icon={Mail} title={t("page.alerts.unverified")}>
          {p.userStatus === "active" ? t("page.alerts.unverifiedActiveBody") : t("page.alerts.unverifiedBody")}
          {p.userStatus !== "active" && (
            <div className="mt-2.5">
              <Button
                type="button"
                size="sm"
                variant="light"
                className={lineBtn}
                disabled={resentVerification || pending}
                busy={busy("resendVerification")}
                onClick={() => {
                  setResentVerification(true);
                  act({ kind: "resendVerification" }, "verificationSent");
                }}
              >
                {resentVerification ? t("page.alerts.verificationSent") : t("page.alerts.resendVerification")}
              </Button>
            </div>
          )}
        </Notice>
      )}

      <Card aria-label={t("page.summary")} className="mt-[18px] grid grid-cols-4 overflow-hidden p-0 max-[760px]:grid-cols-2">
        <Stat label={t("page.stats.courses")} value={format.number(active.length)} sub={ended ? t("page.stats.ended", { count: ended }) : undefined} />
        <Stat
          label={t("page.stats.progress")}
          value={items.total ? percent(percentOf(items.done, items.total)!) : "—"}
          sub={items.total ? t("page.stats.items", { done: items.done, total: items.total }) : t("page.stats.noItems")}
        />
        <Stat
          label={t("page.stats.average")}
          value={average ? percent(average.percent) : "—"}
          sub={average ? t("page.stats.released", { count: average.count }) : t("page.stats.noGrades")}
        />
        <Stat
          label={t("page.stats.lastActive")}
          value={lastDevice ? ago(lastDevice.lastSeenAt!) : "—"}
          sub={lastDevice ? deviceName(lastDevice.userAgent) : t("table.notYet")}
          small
        />
      </Card>

      <div className="mt-[18px] grid grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)] items-start gap-[18px] max-[1150px]:grid-cols-[minmax(0,1fr)]">
        <div className="grid min-w-0 gap-[18px] max-[1150px]:contents">
          <Card aria-labelledby="h-courses" className="max-[1150px]:order-1">
            <CardHeader>
              <CardTitle id="h-courses">{t("courses.title")}</CardTitle>
              <AddCourse
                variant="light"
                enrolled={courses}
                busy={busy("addCourse")}
                onAdd={(c) => act({ kind: "addCourse", courseId: c.id }, "added", { course: c.title })}
                className="min-h-[38px] px-3.5 text-sm shadow-[0_2px_0_var(--ink)]"
              />
            </CardHeader>
            {courses.length === 0 ? (
              <p className="text-sm text-ink-2">{t("courses.none")}</p>
            ) : (
              // Active courses first, then the ended ones; each newest first as the API sends them.
              [...active, ...courses.filter((c) => c.status !== "active")].map((e) => {
                const isActive = e.status === "active";
                const Icon = isActive ? BookOpen : Archive;
                return (
                  <div
                    key={e.enrollmentId}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1.5 border-t border-line py-3.5 first-of-type:border-t-0 first-of-type:pt-1 max-phone:grid-cols-[auto_minmax(0,1fr)]"
                  >
                    <span className={cn("grid size-[42px] place-items-center self-start rounded-xl", isActive ? "bg-sun-tint" : "bg-[#EFE8DA] opacity-60")}>
                      <Icon aria-hidden className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <b className={cn("text-[15.5px] font-bold", !isActive && "opacity-60")}>
                        <bdi>{e.title}</bdi>
                      </b>
                      <div className="text-[13px] text-ink-2">{note(e)}</div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 max-phone:col-span-full max-phone:justify-start">
                      <Badge variant={isActive ? "ok" : "off"}>{t(isActive ? "courses.active" : "courses.ended")}</Badge>
                      {isActive && isTeacher && (
                        <Button
                          variant="light"
                          size="sm"
                          className={lineBtn}
                          busy={busy("endCourse", e.enrollmentId)}
                          disabled={pending}
                          onClick={() => act({ kind: "endCourse", enrollmentId: e.enrollmentId }, "ended")}
                          aria-label={t("courses.endFor", { course: e.title })}
                        >
                          {t("courses.end")}
                        </Button>
                      )}
                      {!isActive && (
                        <Button
                          variant="light"
                          size="sm"
                          className={lineBtn}
                          busy={busy("addCourse", e.courseId)}
                          disabled={pending}
                          onClick={() => act({ kind: "addCourse", courseId: e.courseId }, "restored")}
                          aria-label={t("courses.restoreFor", { course: e.title })}
                        >
                          {t("courses.restore")}
                        </Button>
                      )}
                    </div>
                    {isActive && e.progress.total > 0 && <Progress p={e.progress} />}
                  </div>
                );
              })
            )}
            {isTeacher && active.length > 0 && <p className="mt-2.5 text-[12.5px] text-ink-2">{t("courses.endHint")}</p>}
          </Card>

          <Card aria-labelledby="h-grades" className="max-[1150px]:order-3">
            <CardHeader>
              <CardTitle id="h-grades">{t("grades.title")}</CardTitle>
            </CardHeader>
            {data.grades.length === 0 ? (
              <p className="text-sm text-ink-2">{t("grades.noneYet")}</p>
            ) : (
              <Grades grades={data.grades} devices={devices} rescue={{ act, busy, pending }} />
            )}
          </Card>

          <History membershipId={p.membershipId} />
        </div>

        <div className="grid min-w-0 gap-[18px] max-[1150px]:contents">
          <Card aria-labelledby="h-dev" className="max-[1150px]:order-2">
            <CardHeader className="mb-2">
              <CardTitle id="h-dev">{t("devices.title")}</CardTitle>
            </CardHeader>
            <div className="mb-3 flex items-center justify-between gap-2.5 text-sm text-ink-2">
              <span>{t("devices.limit")}</span>
              {isTeacher ? (
                <DeviceStepper value={p.maxDevices} busy={pending} onChange={(n) => act({ kind: "maxDevices", maxDevices: n }, "limit", { n })} />
              ) : (
                <b className="text-ink tabular-nums">{t("devices.setByTeacher", { n: p.maxDevices })}</b>
              )}
            </div>
            <div className="grid gap-2">
              {devices.length === 0 && <p className="text-sm text-ink-2">{t("devices.none")}</p>}
              {devices
                .filter((d) => d.status === "active")
                .map((d) => (
                  <Line
                    key={d.id}
                    icon={deviceIcon(d.userAgent)}
                    title={deviceName(d.userAgent)}
                    note={
                      d.lastSeenAt
                        ? t("devices.approvedSince", { date: format.dateTime(new Date(d.createdAt), { day: "numeric", month: "short" }), seen: ago(d.lastSeenAt) })
                        : t("devices.approvedSinceUnused", { date: format.dateTime(new Date(d.createdAt), { day: "numeric", month: "short" }) })
                    }
                  >
                    <Button
                      variant="light"
                      size="sm"
                      className={lineBtn}
                      busy={busy("revokeDevice", d.id)}
                      disabled={pending}
                      onClick={() => act({ kind: "revokeDevice", deviceId: d.id }, "revoked")}
                      aria-label={t("devices.revokeFor", { device: deviceName(d.userAgent) })}
                    >
                      {t("devices.revoke")}
                    </Button>
                  </Line>
                ))}
              {pendingDevices.map((d) => (
                <Line
                  key={d.id}
                  tone="pend"
                  icon={deviceIcon(d.userAgent)}
                  title={deviceName(d.userAgent)}
                  note={t(deviceRequest ? "devices.pendingRequest" : "devices.pending")}
                >
                  {deviceRequest && (
                    <Button asChild size="sm" className={lineBtn}>
                      <Link href="/requests">{t("page.openRequest")}</Link>
                    </Button>
                  )}
                </Line>
              ))}
              {devices
                .filter((d) => d.status === "revoked")
                .map((d) => (
                  <Line
                    key={d.id}
                    tone="gone"
                    icon={deviceIcon(d.userAgent)}
                    title={deviceName(d.userAgent)}
                    note={t("devices.revokedOn", { date: day(d.revokedAt ?? d.createdAt) })}
                  />
                ))}
            </div>
            {openSessions > 0 && (
              <p className="mt-3.5 flex items-start gap-2 border-t border-line pt-3 text-[13.5px] text-ink-2">
                <Clock3 aria-hidden className="mt-[3px] size-4 flex-none" />
                {t("devices.sessions", { count: openSessions })}
              </p>
            )}
          </Card>
        </div>
      </div>
    </section>
  );
}

const TONE = {
  req: "bg-sun-tint",
  stop: "bg-coral-tint [&>svg]:text-[#B8341A]",
  info: "bg-blue-tint [&>svg]:text-blue",
} as const;

/** student.html `.alert`: what staff should know first (a device request, suspended, email not confirmed). */
function Notice({ tone, icon: Icon, title, children }: { tone: keyof typeof TONE; icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <div role="status" className={cn("mt-4 flex items-start gap-3 rounded-2xl px-[18px] py-3.5 text-[14.5px] leading-relaxed", TONE[tone])}>
      <Icon aria-hidden className="mt-px size-[22px] flex-none" />
      <div>
        <b className="block text-[15.5px]">{title}</b>
        {children}
      </div>
    </div>
  );
}

/** student.html `.stat`. */
function Stat({ label, value, sub, small = false }: { label: string; value: string; sub?: string; small?: boolean }) {
  return (
    <div className="grid content-start gap-0.5 border-line px-5 py-4 not-first:border-s max-[760px]:nth-3:border-s-0 max-[760px]:nth-[n+3]:border-t">
      <span className="text-[13.5px] text-ink-2">{label}</span>
      <b className={cn("font-display leading-tight font-extrabold tabular-nums", small ? "text-[22px]" : "text-[30px]")}>{value}</b>
      {sub && <small className="text-[12.5px] text-ink-2">{sub}</small>}
    </div>
  );
}

/** student.html `.prog`: how far the student is in one course, and where they stopped. */
function Progress({ p }: { p: Enrollment["progress"] }) {
  const t = useTranslations("students.progress");
  const format = useFormatter();
  const ago = useAgo();
  const pct = percentOf(p.done, p.total)!;
  const title = (chunk: React.ReactNode) => <bdi>{chunk}</bdi>;
  const where =
    p.done === p.total
      ? t("finished")
      : p.next
        ? p.next.videoPositionSec
          ? t.rich("nextAt", { title: p.next.title, at: clock(p.next.videoPositionSec).replace(/\d/g, (d) => format.number(Number(d))), s: title })
          : t.rich("next", { title: p.next.title, s: title })
        : p.lastOpenedAt
          ? t("lastOpened", { when: ago(p.lastOpenedAt) })
          : t("notStarted");
  return (
    <div className="col-[2/-1] grid gap-1.5 max-phone:col-span-full">
      <div className="flex flex-wrap justify-between gap-x-2.5 text-[13px] text-ink-2">
        <span>{where}</span>
        <b className="text-ink tabular-nums">{t("count", { done: p.done, total: p.total, pct: pct / 100 })}</b>
      </div>
      <span aria-hidden className="h-2 overflow-hidden rounded-full bg-line">
        <i className="block h-full rounded-[inherit] bg-mint" style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}

const th = "border-b-2 border-line px-2 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2";
const td = "border-b border-line px-2 py-[11px] align-middle group-last:border-b-0 max-phone:block max-phone:border-0 max-phone:p-0";
const small = "block text-[12.5px] text-ink-2";
const rescueBtn = "min-h-8 px-2.5 text-[13px] shadow-[0_2px_0_var(--ink)]";

/** student.html `#grades-p`: every attempt, what the student sees, and the rescue buttons on a running one. */
function Grades({
  grades,
  devices,
  rescue: { act, busy, pending },
}: {
  grades: Grade[];
  devices: StudentDevice[];
  rescue: ReturnType<typeof useStudentAct>;
}) {
  const t = useTranslations("students.grades");
  const format = useFormatter();
  const ago = useAgo();
  const now = useNow({ updateInterval: 60_000 });
  const deviceName = useDeviceName();
  const day = (d: string) => format.dateTime(new Date(d), { day: "numeric", month: "short" });
  return (
    <div className="overflow-x-auto">
      <table aria-labelledby="h-grades" className="w-full min-w-[560px] border-collapse text-[14.5px] max-phone:min-w-0">
        <thead className="max-phone:sr-only">
          <tr>
            <th scope="col" className={th}>{t("quiz")}</th>
            <th scope="col" className={th}>{t("scoreHead")}</th>
            <th scope="col" className={th}>{t("when")}</th>
            <th scope="col" className={th}>{t("sees")}</th>
          </tr>
        </thead>
        <tbody>
          {grades.map((g) => {
            const others = devices.filter((d) => d.status === "active" && d.id !== g.deviceId);
            const pct = percentOf(g.score, g.maxScore);
            return (
              <tr
                key={g.attemptId}
                className={cn(
                  "group max-phone:grid max-phone:grid-cols-[minmax(0,1fr)_auto] max-phone:gap-x-3 max-phone:gap-y-1 max-phone:border-b max-phone:border-line max-phone:py-3 max-phone:last:border-b-0",
                  g.live && "bg-[#FFFAEC] max-phone:rounded-xl max-phone:px-2.5",
                )}
              >
                <td className={cn(td, "max-phone:col-span-full")}>
                  <b className="font-bold">
                    <bdi>{g.quizTitle}</bdi>
                  </b>
                  <small className={small}>
                    <bdi>{g.courseTitle}</bdi>
                    {g.live ? ` · ${t("answeringNow")}` : g.attemptNo > 1 ? ` · ${t("attempt", { n: g.attemptNo })}` : ""}
                  </small>
                  {g.live && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Button
                        variant="light"
                        size="sm"
                        className={rescueBtn}
                        busy={busy("extendAttempt", g.attemptId)}
                        disabled={pending}
                        aria-label={t("extendFor", { quiz: g.quizTitle })}
                        onClick={() => act({ kind: "extendAttempt", attemptId: g.attemptId }, "extended")}
                      >
                        {t("extend")}
                      </Button>
                      {others.length > 0 && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="light" size="sm" className={rescueBtn} busy={busy("moveAttempt", g.attemptId)} disabled={pending}>
                              {t("move")}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent aria-label={t("movePick")}>
                            <DropdownMenuLabel>{t("movePick")}</DropdownMenuLabel>
                            {others.map((d) => (
                              <DropdownMenuItem key={d.id} onSelect={() => act({ kind: "moveAttempt", attemptId: g.attemptId, deviceId: d.id }, "moved")}>
                                {deviceName(d.userAgent)}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  )}
                </td>
                <td className={cn(td, "font-bold whitespace-nowrap tabular-nums", (g.live || pct === null) && "font-normal text-ink-2 max-phone:hidden")}>
                  {g.live || pct === null ? (
                    "—"
                  ) : (
                    <>
                      {t("score", { score: g.score!, max: g.maxScore })} <small className="font-medium text-ink-2">· {format.number(pct / 100, { style: "percent" })}</small>
                    </>
                  )}
                </td>
                <td className={cn(td, "max-phone:text-[13px] max-phone:text-ink-2")}>
                  {g.live ? (
                    <>
                      {t("startedAgo", { when: ago(g.startedAt) })}
                      <small className={small}>{t("left", { count: Math.max(1, Math.ceil((Date.parse(g.deadlineAt) - now.getTime()) / 60_000)) })}</small>
                    </>
                  ) : (
                    day(g.submittedAt ?? g.startedAt)
                  )}
                </td>
                <td className={cn(td, "max-phone:col-start-2 max-phone:row-start-2 max-phone:justify-self-end")}>
                  <SeesChip g={g} day={day} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** "He sees it": answering now, released, on a date, or not yet. */
function SeesChip({ g, day }: { g: Grade; day: (d: string) => string }) {
  const t = useTranslations("students.grades");
  const now = useNow({ updateInterval: 60_000 });
  if (g.live) return <Badge variant="info" className="text-xs">{t("answering")}</Badge>;
  if (!g.submittedAt) return <Badge variant="off" className="text-xs">{t("notSubmitted")}</Badge>;
  if (g.released) return <Badge variant="ok" className="text-xs">{t("released")}</Badge>;
  if (g.releaseAt && Date.parse(g.releaseAt) > now.getTime()) return <Badge variant="warn" className="text-xs">{t("on", { date: day(g.releaseAt) })}</Badge>;
  return <Badge variant="off" className="text-xs">{t("notReleased")}</Badge>;
}

const HISTORY_ICON: Record<string, LucideIcon> = {
  "enrollment.grant": BookOpen,
  "enrollment.terminate": Archive,
  "device.revoke": Smartphone,
  "student.force_signout": LogOut,
  "student.suspend": Lock,
  "student.reactivate": RotateCcw,
  "student.max_devices": Smartphone,
  "support_request.create": Smartphone,
  "support_request.approve": Smartphone,
  "support_request.reject": Smartphone,
  "support_request.close": Smartphone,
  "attempt.extend_time": Timer,
  "attempt.move_device": MonitorSmartphone,
  "code.redeem": KeyRound,
  "code.register": KeyRound,
  "invitation.redeem": Mail,
  "invitation.accept": Mail,
  "member.create": UserPlus,
  "user.password_reset_by_admin": ShieldCheck,
};
/** The student did these themselves, so "by {name}" would only repeat their name. */
const SELF = new Set(["support_request.create", "code.redeem", "code.register", "invitation.redeem", "invitation.accept"]);

/** student.html `#hist-p`: what happened to this student's account, newest first (teacher and assistants). */
function History({ membershipId }: { membershipId: string }) {
  const t = useTranslations("students.history");
  const history = useStudentHistory(membershipId);
  const entries = history.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Card aria-labelledby="h-hist" className="max-[1150px]:order-4">
      <CardHeader>
        <CardTitle id="h-hist">{t("title")}</CardTitle>
      </CardHeader>
      {history.isPending ? (
        <p className="text-sm text-ink-2">{t("loading")}</p>
      ) : history.isError ? (
        <p className="text-sm text-ink-2">{t("loadError")}</p>
      ) : entries.length === 0 ? (
        <p className="text-sm text-ink-2">{t("none")}</p>
      ) : (
        <ol className="grid">
          {entries.map((e) => (
            <HistoryLine key={e.id} e={e} />
          ))}
        </ol>
      )}
      {history.hasNextPage && (
        <Button variant="light" size="sm" className={cn(lineBtn, "mt-2.5")} busy={history.isFetchingNextPage} onClick={() => history.fetchNextPage()}>
          {t("more")}
        </Button>
      )}
    </Card>
  );
}

function HistoryLine({ e }: { e: HistoryEntry }) {
  const t = useTranslations("students.history");
  const format = useFormatter();
  const deviceName = useDeviceName();
  const Icon = HISTORY_ICON[e.action] ?? HistoryIcon;
  const key = e.action.replaceAll(".", "_");
  const values = { course: e.course?.title ?? "", quiz: e.quiz?.title ?? "", s: (chunk: React.ReactNode) => <bdi>{chunk}</bdi> };
  const code = e.code && (e.code.batchName ? t("code", { batch: e.code.batchName, n: e.code.serialNumber }) : t("codeNo", { n: e.code.serialNumber }));
  const note = [
    format.dateTime(new Date(e.createdAt), { day: "numeric", month: "short", year: "numeric" }),
    e.device && deviceName(e.device.userAgent),
    code,
    e.actor && !SELF.has(e.action) && t("by", { name: e.actor.name }),
  ].filter(Boolean);
  return (
    <li className="relative grid grid-cols-[34px_minmax(0,1fr)] gap-3 py-2.5 not-first:before:absolute not-first:before:start-4 not-first:before:-top-2.5 not-first:before:h-5 not-first:before:w-0.5 not-first:before:bg-line">
      <span className="grid size-[34px] place-items-center rounded-full bg-[#FBF5E8]">
        <Icon aria-hidden className="size-4" />
      </span>
      <div className="min-w-0">
        <b className="text-[14.5px] font-semibold">{t.has(`actions.${key}`) ? t.rich(`actions.${key}`, values) : t("actions.other")}</b>
        <small className="block text-[12.5px] text-ink-2">
          {note.map((part, i) => (
            <span key={i}>
              {i > 0 && " · "}
              <bdi>{part}</bdi>
            </span>
          ))}
        </small>
      </div>
    </li>
  );
}
