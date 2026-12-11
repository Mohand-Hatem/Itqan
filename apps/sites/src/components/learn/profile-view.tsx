"use client";

import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { PASSWORD_MIN_LENGTH, PASSWORD_TOO_SHORT, type MeResponse } from "@itqan/shared";
import {
  AlertCircle,
  Bell,
  BookOpen,
  CheckCircle2,
  Hourglass,
  Info,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  Radio,
  Smartphone,
  Trophy,
  User,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FieldError, PasswordField } from "@/components/auth/auth-fields";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, callApi } from "@/lib/browser-api";
import { formatAccessCode, isCompleteAccessCode } from "@/lib/code-format";
import { useMyQuizzes } from "@/lib/exams";
import { disableBrowserPush, useBrowserPush } from "@/lib/push";
import { reasonOf } from "@/lib/sign-in";
import { useMyCourses } from "@/lib/student-courses";
import {
  formatDeviceLabel,
  isMobileDevice,
  summarizeStudentGrades,
  useMyDevices,
  useRedeemInAccount,
} from "@/lib/student-profile";
import { useStudentMe } from "@/lib/use-me";

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1).max(256),
    newPassword: z.string().min(PASSWORD_MIN_LENGTH.student).max(128),
    repeat: z.string(),
  })
  .refine((v) => v.newPassword === v.repeat, { path: ["repeat"] });

type RedeemNotice =
  | { kind: "ok"; courseTitle: string }
  | { kind: "bad" }
  | { kind: "have" }
  | { kind: "limited" };

export function ProfileView({ initialMe }: { initialMe: MeResponse }) {
  const me = useStudentMe(initialMe);
  const t = useTranslations("profile");
  const tAuth = useTranslations("auth");
  const tChange = useTranslations("changePassword");
  const tExams = useTranslations("exams");
  const tRedeem = useTranslations("redeem");
  const format = useFormatter();

  const coursesQuery = useMyCourses();
  const devicesQuery = useMyDevices();
  const quizzesQuery = useMyQuizzes();
  const redeemMutation = useRedeemInAccount();
  const browserPush = useBrowserPush();

  const [codeValue, setCodeValue] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [redeemNotice, setRedeemNotice] = useState<RedeemNotice | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const courses = coursesQuery.data?.items ?? [];
  const devices = devicesQuery.data?.items ?? [];
  const quizzes = quizzesQuery.data?.items ?? [];

  const totals = useMemo(() => {
    let completed = 0;
    let total = 0;
    for (const c of courses) {
      completed += c.progress.completedItems;
      total += c.progress.totalItems;
    }
    return { completed, total };
  }, [courses]);

  const grades = useMemo(() => summarizeStudentGrades(quizzes), [quizzes]);

  const pwForm = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", repeat: "" },
  });

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeError(null);
    setRedeemNotice(null);

    const formatted = formatAccessCode(codeValue);
    if (!isCompleteAccessCode(formatted)) {
      setCodeError(tRedeem("codeError"));
      return;
    }

    try {
      const result = await redeemMutation.mutateAsync(formatted);
      setCodeValue("");
      setRedeemNotice({ kind: "ok", courseTitle: result.courseTitle });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setRedeemNotice({ kind: "limited" });
          return;
        }
        const reason = reasonOf(err.body);
        if (reason === "ALREADY_ENROLLED") {
          setRedeemNotice({ kind: "have" });
          return;
        }
        if (
          reason === "CODE_NOT_FOUND" ||
          reason === "CODE_NOT_AVAILABLE" ||
          reason === "COURSE_NOT_FOUND"
        ) {
          setRedeemNotice({ kind: "bad" });
          return;
        }
      }
      toast.error(tAuth("failed"));
    }
  };

  const handlePasswordSubmit = pwForm.handleSubmit(async ({ currentPassword, newPassword }) => {
    setPasswordSaved(false);
    try {
      const res = await callApi("/auth/change-password", {
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (res.status < 300) {
        pwForm.reset();
        setPasswordSaved(true);
        return;
      }
      if (res.status === 401) {
        window.location.assign("/login?reason=expired");
        return;
      }
      const code = reasonOf(res.body);
      if (code === "INVALID_PASSWORD") {
        pwForm.setError("currentPassword", { type: "wrong" }, { shouldFocus: true });
      } else if (code === PASSWORD_TOO_SHORT) {
        pwForm.setError("newPassword", { type: "min" }, { shouldFocus: true });
      } else {
        toast.error(tAuth("failed"));
      }
    } catch {
      toast.error(tAuth("failed"));
    }
  });

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await disableBrowserPush();
      await callApi("/auth/sign-out", {}, "POST");
    } finally {
      window.location.assign("/login?reason=signedOut");
    }
  };

  const handleEnablePush = async () => {
    const result = await browserPush.enable();
    if (result === "enabled") {
      toast.success(t("pushEnabledToast"));
    } else if (result === "denied") {
      toast.error(t("pushDeniedToast"));
    } else {
      toast.error(t("pushFailedToast"));
    }
  };

  const handleDisablePush = async () => {
    await browserPush.disable();
    toast.success(t("pushDisabledToast"));
  };

  const sections = [
    { id: "account", label: t("navAccount"), icon: User },
    { id: "subscriptions", label: t("navSubscriptions"), icon: BookOpen },
    { id: "device", label: t("navDevices"), icon: Laptop },
    { id: "notifications", label: t("navNotifications"), icon: Bell },
    { id: "marks", label: t("navMarks"), icon: Trophy },
    { id: "password", label: t("navPassword"), icon: Lock },
  ];

  const joinedDate = format.dateTime(new Date(me.user.createdAt), {
    month: "long",
    year: "numeric",
  });
  const initialLetter = me.user.name.trim().slice(0, 1) || "؟";
  const { errors: pwErrors, isSubmitting: pwSaving } = pwForm.formState;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      {/* Desktop sticky section sidebar */}
      <nav
        aria-label={t("navLabel")}
        className="hidden flex-col gap-1 rounded-2xl border border-border bg-surface p-2.5 shadow-xs lg:sticky lg:top-24 lg:flex"
      >
        {sections.map(({ id, label, icon: Icon }) => (
          <a
            key={id}
            href={`#${id}`}
            className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 font-display text-[14.5px] font-medium text-muted-foreground transition-colors hover:bg-surface-low hover:text-primary"
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </a>
        ))}
      </nav>

      {/* Mobile horizontal section jump bar */}
      <nav
        aria-label={t("navLabel")}
        className="flex gap-2 overflow-x-auto pb-1 lg:hidden"
      >
        {sections.map(({ id, label }) => (
          <a
            key={id}
            href={`#${id}`}
            className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-border bg-surface px-4 font-display text-[13.5px] font-medium text-foreground hover:border-primary/50"
          >
            {label}
          </a>
        ))}
      </nav>

      {/* Main profile sections */}
      <div className="min-w-0 space-y-6">
        {/* 1. Account hero card */}
        <section
          id="account"
          className="relative scroll-mt-24 overflow-hidden rounded-2xl border border-board-border bg-primary p-6 text-on-primary shadow-md sm:p-8"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -start-20 size-60 rounded-full bg-accent/15 blur-3xl"
          />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
            <span
              aria-hidden="true"
              className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-accent font-display text-[32px] font-bold text-on-accent"
            >
              {initialLetter}
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <h1 className="font-display text-[26px] leading-tight font-bold text-on-primary sm:text-[30px]">
                <bdi>{me.user.name}</bdi>
              </h1>
              <div className="flex flex-wrap items-center gap-2.5 text-[15px] text-on-primary/85">
                <span dir="ltr" className="font-code text-[14px]">
                  {me.user.email}
                </span>
                {me.user.emailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[12px] font-semibold text-emerald-100">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    {t("verifiedEmail")}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <dl className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-board-border/70 bg-board-deep p-3">
              <dt className="text-[12px] text-on-primary/75">{t("statJoined")}</dt>
              <dd className="mt-0.5 font-display text-[14.5px] font-semibold text-on-primary">
                {joinedDate}
              </dd>
            </div>
            <div className="rounded-xl border border-board-border/70 bg-board-deep p-3">
              <dt className="text-[12px] text-on-primary/75">{t("statCourses")}</dt>
              <dd className="mt-0.5 font-code text-[16px] font-semibold text-on-primary nums">
                {format.number(courses.length)}
              </dd>
            </div>
            <div className="rounded-xl border border-board-border/70 bg-board-deep p-3">
              <dt className="text-[12px] text-on-primary/75">{t("statLessons")}</dt>
              <dd dir="ltr" className="mt-0.5 font-code text-[16px] font-semibold text-on-primary nums">
                {format.number(totals.completed)} / {format.number(totals.total)}
              </dd>
            </div>
            <div className="rounded-xl border border-board-border/70 bg-board-deep p-3">
              <dt className="text-[12px] text-on-primary/75">{t("statAverage")}</dt>
              <dd className="mt-0.5 font-code text-[16px] font-semibold text-on-primary nums">
                {grades.averagePercent !== null ? `${format.number(grades.averagePercent)}%` : "—"}
              </dd>
            </div>
          </dl>

          <p className="relative mt-4 flex items-center gap-1.5 text-[13px] text-on-primary/80">
            <Info className="size-4 shrink-0" aria-hidden="true" />
            <span>{t("editContactNote")}</span>
          </p>
        </section>

        {/* 2. Subscriptions & In-Account Code Redemption (step 6.6b) */}
        <Card id="subscriptions" className="scroll-mt-24 shadow-xs">
          <CardContent className="space-y-5 p-5 sm:p-6">
            <SectionHeader
              icon={BookOpen}
              title={t("subsHeading")}
              subtitle={t("subsSubtitle")}
            />

            {coursesQuery.isLoading ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <Skeleton className="h-28 rounded-xl" />
                <Skeleton className="h-28 rounded-xl" />
              </div>
            ) : courses.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-background p-5 text-center text-[14.5px] text-muted-foreground">
                {t("subsEmpty")}
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {courses.map((course) => (
                  <li
                    key={course.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-background p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <b className="font-display text-[15.5px] font-semibold text-foreground">
                        <bdi>{course.title}</bdi>
                      </b>
                      <Badge variant="default" className="shrink-0 nums">
                        {format.number(course.progress.percent)}%
                      </Badge>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-high">
                      <div
                        className="h-full rounded-full bg-primary transition-[width] duration-300"
                        style={{ width: `${course.progress.percent}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[13.5px] text-muted-foreground nums">
                      <span>
                        {t("subsLessons", {
                          done: format.number(course.progress.completedItems),
                          total: format.number(course.progress.totalItems),
                        })}
                      </span>
                      <Link
                        href={
                          course.resumeItem
                            ? `/learn/courses/${course.id}/${course.resumeItem.id}`
                            : `/learn/courses/${course.id}`
                        }
                        className="font-display font-semibold text-primary hover:underline underline-offset-4"
                      >
                        {t("subsContinue")}
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* In-account code redemption form */}
            <form
              noValidate
              onSubmit={handleRedeem}
              className="space-y-3 rounded-xl border border-border bg-surface-low p-4"
            >
              <Label htmlFor="profile-redeem-code" className="flex items-center gap-2 text-[15px]">
                <KeyRound className="size-4 text-accent-text" aria-hidden="true" />
                <span>{t("redeemLabel")}</span>
              </Label>

              {redeemNotice?.kind === "ok" ? (
                <Alert variant="success">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="font-display text-[14.5px] font-semibold">
                      {t("redeemOkTitle", { course: redeemNotice.courseTitle })}
                    </p>
                    <p className="text-[13.5px]">{t("redeemOkBody")}</p>
                  </div>
                </Alert>
              ) : redeemNotice?.kind === "bad" ? (
                <Alert variant="error">
                  <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="font-display text-[14.5px] font-semibold">{t("redeemBadTitle")}</p>
                    <p className="text-[13.5px]">{t("redeemBadBody")}</p>
                  </div>
                </Alert>
              ) : redeemNotice?.kind === "have" ? (
                <Alert variant="warning">
                  <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="font-display text-[14.5px] font-semibold">{t("redeemHaveTitle")}</p>
                    <p className="text-[13.5px]">{t("redeemHaveBody")}</p>
                  </div>
                </Alert>
              ) : redeemNotice?.kind === "limited" ? (
                <Alert variant="warning">
                  <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="font-display text-[14.5px] font-semibold">
                      {t("redeemLimitedTitle")}
                    </p>
                    <p className="text-[13.5px]">{t("redeemLimitedBody")}</p>
                  </div>
                </Alert>
              ) : null}

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Input
                  id="profile-redeem-code"
                  dir="ltr"
                  maxLength={14}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="XXXX-XXXX-XXXX"
                  value={codeValue}
                  onChange={(e) => {
                    setCodeValue(formatAccessCode(e.target.value));
                    if (codeError) setCodeError(null);
                  }}
                  aria-invalid={codeError ? true : undefined}
                  aria-describedby="err-profile-redeem"
                  className="font-code text-center text-[17px] tracking-widest uppercase sm:flex-1"
                />
                <Button
                  type="submit"
                  variant="accent"
                  busy={redeemMutation.isPending}
                  className="w-full sm:w-auto"
                >
                  {redeemMutation.isPending ? t("redeemBusy") : t("redeemButton")}
                </Button>
              </div>
              <FieldError id="err-profile-redeem">{codeError}</FieldError>
            </form>
          </CardContent>
        </Card>

        {/* 3. My Devices (step 5.10b) */}
        <Card id="device" className="scroll-mt-24 shadow-xs">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <SectionHeader
              icon={Laptop}
              title={t("devicesHeading")}
              subtitle={t("devicesSubtitle")}
            />

            <p className="text-[13.5px] font-medium text-muted-foreground nums">
              {t("devicesCount", { count: format.number(devices.length) })}
            </p>

            {devicesQuery.isLoading ? (
              <Skeleton className="h-20 w-full rounded-xl" />
            ) : devices.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-background p-5 text-center text-[14.5px] text-muted-foreground">
                {t("devicesEmpty")}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {devices.map((dev) => {
                  const mobile = isMobileDevice(dev.name, dev.userAgent);
                  const DevIcon = mobile ? Smartphone : Laptop;
                  const label = formatDeviceLabel(dev.name, dev.userAgent, t("devicesFallbackName"));
                  const pending = dev.status === "pending";

                  return (
                    <li
                      key={dev.id}
                      className={`flex flex-wrap items-center gap-3.5 rounded-xl border p-4 ${
                        pending
                          ? "border-dashed border-accent/60 bg-warning-bg/35"
                          : "border-border bg-background"
                      }`}
                    >
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary">
                        <DevIcon className="size-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="truncate font-display text-[15px] font-semibold text-foreground">
                          <bdi>{label}</bdi>
                        </p>
                        <p className="text-[13px] text-muted-foreground">
                          {t("deviceRegisteredAt", {
                            date: format.dateTime(new Date(dev.createdAt), { dateStyle: "medium" }),
                          })}
                          {dev.lastSeenAt
                            ? ` · ${t("deviceLastSeen", {
                                time: format.relativeTime(new Date(dev.lastSeenAt)),
                              })}`
                            : ""}
                        </p>
                      </div>
                      {dev.current ? (
                        <Badge variant="success">
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          {t("deviceCurrentBadge")}
                        </Badge>
                      ) : pending ? (
                        <Badge variant="warning">
                          <Hourglass className="size-3.5" aria-hidden="true" />
                          {t("devicePendingBadge")}
                        </Badge>
                      ) : (
                        <Badge variant="default">{t("deviceActiveBadge")}</Badge>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="space-y-1 rounded-xl border border-border bg-surface-low p-4">
              <p className="font-display text-[14.5px] font-semibold text-foreground">
                {t("devicesChangeTitle")}
              </p>
              <p className="text-[14px] leading-relaxed text-muted-foreground">
                {t("devicesChangeBody")}{" "}
                <Link
                  href="/how-it-works"
                  className="font-semibold text-primary hover:underline underline-offset-4"
                >
                  {t("devicesHowLink")}
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 4. My Grades table */}
        <Card id="marks" className="scroll-mt-24 shadow-xs">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <SectionHeader
              icon={Trophy}
              title={t("marksHeading")}
              subtitle={t("marksSubtitle")}
            />

            {quizzesQuery.isLoading ? (
              <Skeleton className="h-24 w-full rounded-xl" />
            ) : grades.rows.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-background p-5 text-center text-[14.5px] text-muted-foreground">
                {t("marksEmpty")}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start">
                  <thead>
                    <tr className="border-b border-border text-[13px] font-medium text-muted-foreground">
                      <th scope="col" className="pb-2.5 text-start font-medium">
                        {t("marksColExam")}
                      </th>
                      <th scope="col" className="pb-2.5 text-start font-medium">
                        {t("marksColScore")}
                      </th>
                      <th scope="col" className="pb-2.5 text-end font-medium">
                        {t("marksColAction")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {grades.rows.map((row) => {
                      const graded = row.gradesReleased && row.score !== null;
                      return (
                        <tr key={row.attemptId}>
                          <td className="py-3 pe-3">
                            <p className="font-display text-[14.5px] font-semibold text-foreground">
                              <bdi>{row.quizTitle}</bdi>
                            </p>
                            <p className="text-[12.5px] text-muted-foreground">
                              <bdi>{row.courseTitle}</bdi> ·{" "}
                              {format.dateTime(new Date(row.submittedAt), { dateStyle: "medium" })}
                            </p>
                          </td>
                          <td className="py-3 pe-3 whitespace-nowrap">
                            {graded ? (
                              <Badge variant={row.passed ? "success" : "error"} className="nums">
                                <span dir="ltr" className="font-code font-semibold">
                                  {format.number(row.score!)} / {format.number(row.maxScore)}
                                </span>
                                <span>·</span>
                                <span>
                                  {row.passed ? tExams("passedBadge") : tExams("failedBadge")}
                                </span>
                              </Badge>
                            ) : (
                              <Badge variant="default">{tExams("gradePending")}</Badge>
                            )}
                          </td>
                          <td className="py-3 text-end whitespace-nowrap">
                            <Link
                              href={`/learn/attempts/${row.attemptId}/review`}
                              className="font-display text-[13.5px] font-semibold text-primary hover:underline underline-offset-4"
                            >
                              {row.reviewReleased ? t("marksReviewLink") : t("marksDetailsLink")}
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 5. Browser notifications */}
        <Card id="notifications" className="scroll-mt-24 shadow-xs">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <SectionHeader
              icon={Bell}
              title={t("pushHeading")}
              subtitle={t("pushSubtitle")}
            />

            <div className="space-y-3">
              <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-border bg-surface-low p-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface text-primary">
                    <Bell className="size-4" aria-hidden="true" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="font-display text-[15px] font-semibold text-foreground">
                      {t("pushBrowserTitle")}
                    </p>
                    <p className="text-[13.5px] text-muted-foreground">
                      {browserPush.status === "denied"
                        ? t("pushBrowserDenied")
                        : browserPush.status === "unsupported"
                          ? t("pushBrowserUnsupported")
                          : browserPush.status === "unavailable"
                            ? t("pushBrowserUnavailable")
                            : t("pushBrowserBody")}
                    </p>
                  </div>
                </div>

                {browserPush.status === "loading" ? (
                  <Skeleton className="h-10 w-28 shrink-0 rounded-lg" />
                ) : browserPush.status === "enabled" ? (
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant="success">{t("pushOnBadge")}</Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      busy={browserPush.busy}
                      onClick={() => void handleDisablePush()}
                    >
                      {t("pushTurnOff")}
                    </Button>
                  </div>
                ) : browserPush.status === "off" ? (
                  <Button
                    variant="primary"
                    size="sm"
                    busy={browserPush.busy}
                    onClick={() => void handleEnablePush()}
                    className="shrink-0"
                  >
                    {t("pushTurnOn")}
                  </Button>
                ) : browserPush.status === "denied" ? (
                  <Badge variant="warning" className="shrink-0">
                    {t("pushBlockedBadge")}
                  </Badge>
                ) : (
                  <Badge variant="default" className="shrink-0">
                    {t("pushOffBadge")}
                  </Badge>
                )}
              </div>

              <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-border bg-surface-low p-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface text-primary">
                    <Radio className="size-4" aria-hidden="true" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="font-display text-[15px] font-semibold text-foreground">
                      {t("pushLiveTitle")}
                    </p>
                    <p className="text-[13.5px] text-muted-foreground">{t("pushLiveBody")}</p>
                  </div>
                </div>
                <Badge variant="success" className="shrink-0">
                  {t("pushOnBadge")}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 6. Change password */}
        <Card id="password" className="scroll-mt-24 shadow-xs">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <SectionHeader
              icon={Lock}
              title={t("passwordHeading")}
              subtitle={t("passwordSubtitle")}
            />

            <form
              noValidate
              onSubmit={handlePasswordSubmit}
              className="grid grid-cols-1 gap-4 md:grid-cols-2"
            >
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="prof-cur-pw">{tAuth("currentPassword")}</Label>
                <PasswordField
                  id="prof-cur-pw"
                  autoComplete="current-password"
                  aria-invalid={pwErrors.currentPassword ? true : undefined}
                  aria-describedby="err-prof-cur-pw"
                  {...pwForm.register("currentPassword")}
                />
                <FieldError id="err-prof-cur-pw">
                  {pwErrors.currentPassword &&
                    (pwErrors.currentPassword.type === "wrong"
                      ? tChange("wrongCurrent")
                      : tAuth("passwordRequired"))}
                </FieldError>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-new-pw">{tAuth("newPassword")}</Label>
                <PasswordField
                  id="prof-new-pw"
                  autoComplete="new-password"
                  aria-invalid={pwErrors.newPassword ? true : undefined}
                  aria-describedby="err-prof-new-pw"
                  {...pwForm.register("newPassword")}
                />
                <FieldError id="err-prof-new-pw">
                  {pwErrors.newPassword && tAuth("passwordMin")}
                </FieldError>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-rep-pw">{tAuth("confirmPassword")}</Label>
                <PasswordField
                  id="prof-rep-pw"
                  autoComplete="new-password"
                  aria-invalid={pwErrors.repeat ? true : undefined}
                  aria-describedby="err-prof-rep-pw"
                  {...pwForm.register("repeat")}
                />
                <FieldError id="err-prof-rep-pw">
                  {pwErrors.repeat && tAuth("passwordMismatch")}
                </FieldError>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
                {passwordSaved ? (
                  <p role="status" className="inline-flex items-center gap-1.5 text-[14px] font-medium text-success">
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    <span>{t("passwordDone")}</span>
                  </p>
                ) : (
                  <div />
                )}
                <Button type="submit" variant="primary" busy={pwSaving}>
                  {t("passwordSubmit")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* 6. Sign out strip */}
        <div className="flex flex-col items-stretch justify-between gap-4 rounded-2xl border border-border bg-surface-low p-5 sm:flex-row sm:items-center">
          <div className="space-y-0.5">
            <p className="font-display text-[15.5px] font-semibold text-foreground">
              {t("signOutHeading")}
            </p>
            <p className="text-[14px] text-muted-foreground">{t("signOutBody")}</p>
          </div>
          <Button
            variant="outline"
            busy={signingOut}
            onClick={() => void handleSignOut()}
            className="border-error/40 text-error hover:bg-error-bg"
          >
            <LogOut className="size-4" aria-hidden="true" />
            <span>{t("signOutButton")}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
}) {
  return (
    <header className="flex items-start gap-3">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-low text-primary">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="space-y-0.5">
        <h2 className="font-display text-[19px] font-semibold text-primary">{title}</h2>
        <p className="text-[14px] leading-relaxed text-muted-foreground">{subtitle}</p>
      </div>
    </header>
  );
}
