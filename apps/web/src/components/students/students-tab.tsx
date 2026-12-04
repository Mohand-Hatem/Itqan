"use client";

import { Award, Bell, BookOpen, Lock, LogOut, RotateCcw, Smartphone, UserRound, UserRoundPlus, UsersRound } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useAgo, useDeviceName } from "@/components/requests/request-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import { FilterTrigger, FindBox, StatusDot, useDebounced } from "@/components/ui/filter";
import { Skeleton } from "@/components/ui/skeleton";
import { type StudentFilter, type StudentRow, useStudent, useStudents } from "@/lib/students";
import { cn } from "@/lib/utils";
import {
  AddCourse,
  DeviceStepper,
  Line,
  deviceIcon,
  lineBtn,
  useEnrollmentNote,
  useIsTeacher,
  useStudentAct,
} from "./student-parts";

const FILTERS: { value: StudentFilter; dot?: string }[] = [
  { value: "all" },
  { value: "attention", dot: "bg-coral-strong" },
  { value: "active", dot: "bg-mint" },
  { value: "suspended", dot: "bg-[#EFE8DA]" },
];
const th = "border-b-2 border-line px-2 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2";
const td = "border-b border-line px-2 py-3 align-middle group-last:border-b-0";

/** The account chip: suspended, email not confirmed, or active. */
export function accountState(s: { status: StudentRow["status"]; emailVerified: boolean }) {
  if (s.status === "suspended") return { variant: "off", key: "suspended" } as const;
  if (!s.emailVerified) return { variant: "warn", key: "unverified" } as const;
  return { variant: "ok", key: "active" } as const;
}

/** accounts.html `.v-students`: find a student, the list, and the picked student's profile beside it. */
export function StudentsTab({ onInvite, onCodes }: { onInvite: () => void; onCodes: () => void }) {
  const t = useTranslations("students");
  const format = useFormatter();
  const [filter, setFilter] = useState<StudentFilter>("all");
  const [typed, setTyped] = useState("");
  const q = useDebounced(typed);
  const list = useStudents(filter, q);
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const counts = list.data?.pages[0]?.counts;

  const [picked, setPicked] = useState<string | null>(null);
  const current = items.find((s) => s.membershipId === picked) ?? items[0] ?? null;
  const profileRef = useRef<HTMLElement>(null);
  const pick = (id: string) => {
    setPicked(id);
    if (window.matchMedia("(max-width: 1150px)").matches) profileRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const noStudents = counts?.all === 0;

  return (
    <section aria-labelledby="t-st">
      <div className="mt-[26px] mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 id="t-st" className="text-2xl font-extrabold max-tablet:text-[19px]">
            {t("title")}
          </h2>
          {counts && <p className="text-sm text-ink-2">{t("lead", { all: counts.all, attention: counts.attention })}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <FindBox
            label={t("find")}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={t("findPlaceholder")}
            maxLength={100}
            className="w-[250px] max-[680px]:w-auto max-[680px]:flex-1"
          />
          <DropdownMenu>
            <FilterTrigger label={t("filter.key")} value={t(`filter.${filter}`)} set={filter !== "all"} />
            <DropdownMenuContent aria-label={t("filter.label")}>
              <DropdownMenuRadioGroup value={filter} onValueChange={(v) => setFilter(v as StudentFilter)}>
                {FILTERS.map((f) => (
                  <DropdownMenuRadioItem key={f.value} value={f.value}>
                    {f.dot && <StatusDot className={f.dot} />}
                    {t(`filter.${f.value}`)}
                    {f.value === "attention" && counts && (
                      <span className="ms-auto text-xs text-ink-2 tabular-nums">{format.number(counts.attention)}</span>
                    )}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="light" onClick={onInvite} className="min-h-11 px-[18px] text-base">
            <Bell aria-hidden />
            {t("invite")}
          </Button>
          <Button asChild className="min-h-11 px-[18px] text-base">
            <Link href="/students/new">
              <UserRoundPlus aria-hidden />
              {t("new")}
            </Link>
          </Button>
        </div>
      </div>

      {list.isError ? (
        <Alert variant="danger">
          <AlertTitle>{t("loadError.title")}</AlertTitle>
          <AlertDescription>
            <Button variant="light" size="sm" onClick={() => void list.refetch()}>
              {t("loadError.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : noStudents ? (
        <Card className="grid justify-items-center gap-2.5 px-3 py-10 text-center">
          <span className="grid size-15 place-items-center rounded-full bg-sun-tint">
            <UsersRound aria-hidden className="size-7" />
          </span>
          <b className="font-display text-xl">{t("empty.title")}</b>
          <p className="max-w-[50ch] text-[14.5px] text-ink-2">{t("empty.body")}</p>
          <div className="mt-1 flex flex-wrap justify-center gap-2.5">
            <Button asChild size="sm">
              <Link href="/students/new">
                <UserRoundPlus aria-hidden />
                {t("empty.create")}
              </Link>
            </Button>
            <Button variant="light" size="sm" onClick={onCodes}>
              <Lock aria-hidden />
              {t("empty.codes")}
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-[minmax(0,1.9fr)_minmax(310px,1fr)] items-start gap-[18px] max-[1150px]:grid-cols-[minmax(0,1fr)]">
          <Card aria-label={t("listLabel")}>
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-[14.5px]">
                <caption className="sr-only">{t("listLabel")}</caption>
                <thead>
                  <tr>
                    <th scope="col" className={th}>{t("table.student")}</th>
                    <th scope="col" className={th}>{t("table.courses")}</th>
                    <th scope="col" className={th}>{t("table.devices")}</th>
                    <th scope="col" className={th}>{t("table.account")}</th>
                  </tr>
                </thead>
                <tbody>
                  {list.isPending ? (
                    [0, 1, 2, 3].map((i) => (
                      <tr key={i}>
                        <td colSpan={4} className="px-2 py-3">
                          <Skeleton className="h-9" />
                        </td>
                      </tr>
                    ))
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-2 py-6 text-ink-2">
                        {t("noMatch")}
                      </td>
                    </tr>
                  ) : (
                    items.map((s) => (
                      <StudentRowView key={s.membershipId} s={s} selected={s.membershipId === current?.membershipId} onPick={pick} />
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {list.hasNextPage && (
              <div className="mt-3.5 flex justify-center">
                <Button variant="light" size="sm" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
                  {t("more")}
                </Button>
              </div>
            )}
          </Card>
          <Card
            ref={profileRef}
            aria-live="polite"
            aria-label={t("profile.label")}
            className="sticky top-4 overflow-hidden p-0 max-[1150px]:static"
          >
            {list.isPending ? (
              <Skeleton className="m-5 h-56" />
            ) : current ? (
              <StudentProfile key={current.membershipId} membershipId={current.membershipId} />
            ) : (
              <p className="p-5 text-ink-2">{t("profile.pick")}</p>
            )}
          </Card>
        </div>
      )}
    </section>
  );
}

function StudentRowView({ s, selected, onPick }: { s: StudentRow; selected: boolean; onPick: (id: string) => void }) {
  const t = useTranslations("students");
  const format = useFormatter();
  const ago = useAgo();
  const account = accountState(s);
  return (
    <tr
      onClick={() => onPick(s.membershipId)}
      className={cn("group cursor-pointer transition-colors duration-150 hover:bg-[#FFF8E8]", selected && "bg-sun-tint hover:bg-sun-tint")}
    >
      <td className={td}>
        <span className="flex items-center gap-2.5">
          <Avatar kind="student" initial={s.name.slice(0, 1)} className="size-[38px] bg-paper text-[15px]" />
          <span className="min-w-0">
            <b className="block font-semibold">
              <button
                type="button"
                aria-current={selected}
                onClick={(e) => {
                  e.stopPropagation();
                  onPick(s.membershipId);
                }}
                className="cursor-pointer rounded text-start focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue"
              >
                <bdi>{s.name}</bdi>
              </button>
            </b>
            <small dir="ltr" className="block text-start text-[12.5px] text-ink-2">
              {s.email}
            </small>
          </span>
        </span>
      </td>
      <td className={`${td} tabular-nums`}>{format.number(s.enrolledCoursesCount)}</td>
      <td className={td}>
        <span className="flex max-w-[110px] flex-wrap items-center gap-x-1.5 gap-y-1 whitespace-nowrap">
          <Smartphone aria-hidden className="size-4 text-ink-2" />
          <span className="tabular-nums">{t("table.deviceCount", { active: s.activeDevices, max: s.maxDevices })}</span>
          {s.deviceRequest && (
            <Badge variant="bad" className="text-xs">
              {t("table.deviceRequest")}
            </Badge>
          )}
        </span>
      </td>
      <td className={td}>
        <Badge variant={account.variant} className="text-xs">
          {t(`account.${account.key}`)}
        </Badge>
        <small className="mt-1 block text-xs text-ink-2">{s.lastSeenAt ? ago(s.lastSeenAt) : t("table.notYet")}</small>
      </td>
    </tr>
  );
}

const sec = "grid gap-2.5 border-b border-line px-5.5 py-4 last:border-b-0";
const secHead = "m-0 flex items-center gap-2 text-[15px] font-bold [&>svg]:size-[18px] [&>svg]:text-ink-2";

/** accounts.html `#profile`: the picked student's account, courses, devices and grades. */
function StudentProfile({ membershipId }: { membershipId: string }) {
  const t = useTranslations("students");
  const ago = useAgo();
  const deviceName = useDeviceName();
  const note = useEnrollmentNote();
  const isTeacher = useIsTeacher();
  const detail = useStudent(membershipId);
  const { act, busy, pending } = useStudentAct(membershipId);

  if (detail.isPending) return <Skeleton className="m-5 h-56" />;
  if (detail.isError)
    return (
      <div className="p-5">
        <p className="text-ink-2">{t("profile.loadError")}</p>
        <Button variant="light" size="sm" className="mt-3" onClick={() => void detail.refetch()}>
          {t("loadError.retry")}
        </Button>
      </div>
    );

  const { profile: p, courses, devices, deviceRequest } = detail.data;
  // Finished or running attempts, newest first; 3 fit the panel.
  const latest = detail.data.grades.filter((g) => g.submittedAt || g.live).slice(0, 3);
  const active = courses.filter((c) => c.status === "active");
  const approved = devices.filter((d) => d.status === "active");
  const suspended = p.status === "suspended";

  return (
    <>
      <div className="grid gap-3 border-b border-line px-5.5 pt-5 pb-4">
        <div className="flex items-center gap-3">
          <Avatar kind="student" initial={p.name.slice(0, 1)} className="size-14 text-[22px]" />
          <span className="min-w-0">
            <b className="block font-display text-xl leading-snug">
              <bdi>{p.name}</bdi>
            </b>
            <small className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-2">
              <span dir="ltr">{p.email}</span>
              <Badge variant={p.emailVerified ? "ok" : "warn"}>{t(p.emailVerified ? "account.verified" : "account.unverified")}</Badge>
            </small>
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" className="min-h-10 px-3.5 text-[14.5px]">
            <Link href={`/students/${p.membershipId}`}>
              <UserRound aria-hidden />
              {t("profile.full")}
            </Link>
          </Button>
          <Button
            variant="light"
            size="sm"
            className="min-h-10 px-3.5 text-[14.5px]"
            busy={busy("status")}
            disabled={pending}
            onClick={() => act({ kind: "status", status: suspended ? "active" : "suspended" }, suspended ? "reactivated" : "suspended")}
          >
            {suspended ? <RotateCcw aria-hidden /> : <Lock aria-hidden />}
            {t(suspended ? "actions.reactivate" : "actions.suspend")}
          </Button>
          <Button
            variant="light"
            size="sm"
            className="min-h-10 px-3.5 text-[14.5px]"
            busy={busy("signOut")}
            disabled={pending}
            onClick={() => act({ kind: "signOut" }, "signedOut")}
          >
            <LogOut aria-hidden />
            {t("actions.signOut")}
          </Button>
        </div>
      </div>

      <div className={sec}>
        <h4 className={secHead}>
          <BookOpen aria-hidden />
          {t("courses.title")}
          <AddCourse
            enrolled={courses}
            busy={busy("addCourse")}
            onAdd={(c) => act({ kind: "addCourse", courseId: c.id }, "added", { course: c.title })}
            className="ms-auto min-h-8 px-2 text-sm"
          />
        </h4>
        {active.length === 0 ? (
          <p className="text-[12.5px] text-ink-2">{t("courses.none")}</p>
        ) : (
          active.map((e) => (
            <Line key={e.enrollmentId} icon={BookOpen} title={<bdi>{e.title}</bdi>} note={note(e)}>
              {isTeacher && (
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
            </Line>
          ))
        )}
        {isTeacher && active.length > 0 && <p className="text-[12.5px] text-ink-2">{t("courses.endHint")}</p>}
      </div>

      <div className={sec}>
        <h4 className={secHead}>
          <Smartphone aria-hidden />
          {t("devices.title")}
          <span className="ms-auto inline-flex items-center gap-2 font-body text-[13px] font-medium text-ink-2">
            {t("devices.limitShort")}
            {isTeacher ? (
              <DeviceStepper
                value={p.maxDevices}
                busy={pending}
                onChange={(n) => act({ kind: "maxDevices", maxDevices: n }, "limit", { n })}
              />
            ) : (
              <b className="text-ink tabular-nums">{p.maxDevices}</b>
            )}
          </span>
        </h4>
        {approved.length === 0 ? (
          <p className="text-[12.5px] text-ink-2">{t("devices.none")}</p>
        ) : (
          approved.map((d) => (
            <Line
              key={d.id}
              icon={deviceIcon(d.userAgent)}
              title={deviceName(d.userAgent)}
              note={d.lastSeenAt ? t("devices.approvedSeen", { seen: ago(d.lastSeenAt) }) : t("devices.approvedUnused")}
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
          ))
        )}
        {deviceRequest && (
          <>
            <Line
              tone="pend"
              icon={deviceIcon(deviceRequest.pendingDevice?.userAgent ?? null)}
              title={deviceName(deviceRequest.pendingDevice?.userAgent)}
              note={
                <>
                  {t("devices.request")}
                  {deviceRequest.message && (
                    <>
                      {" · "}
                      <bdi>{t("devices.quoted", { message: deviceRequest.message })}</bdi>
                    </>
                  )}
                </>
              }
            >
              <Button
                size="sm"
                className={lineBtn}
                busy={busy("approveRequest")}
                disabled={pending}
                onClick={() => act({ kind: "approveRequest", requestId: deviceRequest.id }, "approved")}
              >
                {t("devices.approve")}
              </Button>
            </Line>
            <p className="text-[12.5px] text-ink-2">{t("devices.approveHint")}</p>
          </>
        )}
      </div>

      <div className={sec}>
        <h4 className={secHead}>
          <Award aria-hidden />
          {t("grades.latest")}
        </h4>
        {latest.length === 0 ? (
          <p className="text-[12.5px] text-ink-2">{t("grades.none")}</p>
        ) : (
          <div className="grid gap-1.5">
            {latest.map((g) => (
              <div key={g.attemptId} className="flex justify-between gap-2.5 border-b border-dashed border-line py-1.5 text-[13.5px] last:border-b-0">
                <bdi className="min-w-0">{g.quizTitle}</bdi>
                {g.live ? (
                  <span className="text-ink-2">{t("grades.answering")}</span>
                ) : g.released && g.score !== null ? (
                  <b className="whitespace-nowrap tabular-nums">{t("grades.score", { score: g.score, max: g.maxScore })}</b>
                ) : (
                  <span className="whitespace-nowrap text-ink-2">{t("grades.notReleased")}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
