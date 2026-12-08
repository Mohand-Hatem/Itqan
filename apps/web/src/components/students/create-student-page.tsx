"use client";

import { ProvisioningReason } from "@itqan/shared";
import {
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
  TriangleAlert,
  UserRound,
  UserRoundPlus,
} from "lucide-react";
import Link from "next/link";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useShellData } from "@/components/shell/shell-context";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ApiError } from "@/lib/browser-api";
import { useAllCourses } from "@/lib/courses";
import {
  academySiteHost,
  generateStudentPassword,
  passwordStrength,
  useCreateStudent,
} from "@/lib/students";
import { cn } from "@/lib/utils";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const reasonOf = (e: unknown) =>
  e instanceof ApiError ? (e.body as { reason?: string } | null)?.reason : undefined;

type ConflictKind = "useInvitation" | "alreadyMember" | "emailNotAvailable" | "generic" | null;

type CreatedCredentials = {
  membershipId: string;
  email: string;
  password: string;
};

/** create-student.html (step 10R.4): direct student creation on POST /api/students (ADR-017: no guardian consent). */
export function CreateStudentPageView({
  showBreadcrumb = true,
  onSwitchToInvites,
}: {
  showBreadcrumb?: boolean;
  onSwitchToInvites?: () => void;
} = {}) {
  const t = useTranslations("createStudent");
  const format = useFormatter();
  const locale = useLocale();
  const shell = useShellData();

  const coursesQuery = useAllCourses();
  const createMutation = useCreateStudent();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [requirePasswordChange, setRequirePasswordChange] = useState(true);
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);

  const [nameError, setNameError] = useState(false);
  const [emailError, setEmailError] = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [conflict, setConflict] = useState<ConflictKind>(null);
  const [created, setCreated] = useState<CreatedCredentials | null>(null);
  const [siteHost, setSiteHost] = useState("");

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (shell?.academy.slug && typeof window !== "undefined") {
      setSiteHost(academySiteHost(shell.academy.slug, window.location.host));
    }
  }, [shell?.academy.slug]);

  const enrollableCourses = useMemo(
    () => (coursesQuery.data ?? []).filter((c) => c.status !== "archived"),
    [coursesQuery.data],
  );

  const selectedCourseTitles = useMemo(
    () =>
      enrollableCourses
        .filter((c) => selectedCourses.includes(c.id))
        .map((c) => c.title),
    [enrollableCourses, selectedCourses],
  );

  const strength = passwordStrength(password);

  const toggleCourse = (id: string) => {
    setSelectedCourses((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleGenerate = () => {
    const generated = generateStudentPassword();
    setPassword(generated);
    setShowPassword(true);
    setPasswordError(false);
    passRef.current?.focus();
  };

  const handleCopy = (value: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(value).catch(() => {});
    }
    toast(t("toast.copied"), { icon: <Check /> });
  };

  const handleReset = () => {
    setCreated(null);
    setName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setShowPassword(false);
    setRequirePasswordChange(true);
    setSelectedCourses([]);
    setNameError(false);
    setEmailError(false);
    setPasswordError(false);
    setConflict(null);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
    requestAnimationFrame(() => nameRef.current?.focus());
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();

    const okName = trimmedName.length >= 2;
    const okEmail = EMAIL_RE.test(trimmedEmail);
    const okPass = password.length >= 8;

    setNameError(!okName);
    setEmailError(!okEmail);
    setPasswordError(!okPass);
    setConflict(null);

    if (!okName) {
      nameRef.current?.focus();
      return;
    }
    if (!okEmail) {
      emailRef.current?.focus();
      return;
    }
    if (!okPass) {
      passRef.current?.focus();
      return;
    }

    createMutation.mutate(
      {
        name: trimmedName,
        email: trimmedEmail,
        password,
        ...(trimmedPhone ? { phone: trimmedPhone } : {}),
        courseIds: selectedCourses,
        requirePasswordChange,
      },
      {
        onSuccess: (res) => {
          setCreated({
            membershipId: res.membershipId,
            email: trimmedEmail,
            password,
          });
          if (typeof window !== "undefined") window.scrollTo({ top: 0 });
        },
        onError: (err) => {
          const reason = reasonOf(err);
          if (reason === ProvisioningReason.USE_INVITATION) {
            setConflict("useInvitation");
          } else if (reason === ProvisioningReason.MEMBERSHIP_ALREADY_EXISTS) {
            setConflict("alreadyMember");
          } else if (reason === ProvisioningReason.EMAIL_NOT_AVAILABLE) {
            setConflict("emailNotAvailable");
          } else if (!(err instanceof ApiError && (err.status === 401 || err.status === 403))) {
            setConflict("generic");
          }
          if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
        },
      },
    );
  };

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();

  return (
    <>
      {showBreadcrumb && (
        <nav
          aria-label={t("crumbs.aria")}
          className="mt-4 flex flex-wrap items-center gap-1.5 text-sm text-ink-2"
        >
          <Link href="/accounts" className="text-ink-2 no-underline hover:text-ink hover:underline">
            {t("crumbs.accounts")}
          </Link>
          <ChevronRight aria-hidden className="size-4 rtl:-scale-x-100" />
          <span aria-current="page" className="font-semibold text-ink">
            {t("crumbs.current")}
          </span>
        </nav>
      )}

      {created ? (
        <section
          aria-labelledby="h-done"
          className="mx-auto mt-[18px] grid max-w-[760px] gap-[18px]"
        >
          <Card className="grid justify-items-center gap-2.5 px-5 py-[30px] text-center">
            <span className="grid size-16 place-items-center rounded-full border-2 border-ink bg-mint text-white">
              <Check aria-hidden className="size-[30px]" />
            </span>
            <h2 id="h-done" className="text-[26px] font-extrabold">
              {t("done.title")}
            </h2>
            <p className="max-w-[52ch] text-[15px] text-ink-2">{t("done.subtitle")}</p>
          </Card>

          <Card className="grid gap-2.5">
            <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-[#FBF5E8] px-4 py-3.5">
              <span className="min-w-[96px] text-[13px] text-ink-2">{t("done.email")}</span>
              <code
                dir="ltr"
                className="min-w-0 flex-1 text-start font-body text-base font-semibold break-all"
              >
                {created.email}
              </code>
              <Button
                type="button"
                variant="light"
                size="sm"
                onClick={() => handleCopy(created.email)}
                className="min-h-10 px-3 text-sm shadow-[0_2px_0_var(--ink)]"
              >
                <Copy aria-hidden className="size-4" />
                {t("done.copy")}
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-[#FBF5E8] px-4 py-3.5">
              <span className="min-w-[96px] text-[13px] text-ink-2">{t("done.password")}</span>
              <code
                dir="ltr"
                className="min-w-0 flex-1 text-start font-body text-base font-semibold break-all"
              >
                {created.password}
              </code>
              <Button
                type="button"
                variant="light"
                size="sm"
                onClick={() => handleCopy(created.password)}
                className="min-h-10 px-3 text-sm shadow-[0_2px_0_var(--ink)]"
              >
                <Copy aria-hidden className="size-4" />
                {t("done.copy")}
              </Button>
            </div>

            {siteHost && (
              <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-[#FBF5E8] px-4 py-3.5">
                <span className="min-w-[96px] text-[13px] text-ink-2">{t("done.site")}</span>
                <code
                  dir="ltr"
                  className="min-w-0 flex-1 text-start font-body text-base font-semibold break-all"
                >
                  {siteHost}
                </code>
                <Button
                  type="button"
                  variant="light"
                  size="sm"
                  onClick={() => handleCopy(siteHost)}
                  className="min-h-10 px-3 text-sm shadow-[0_2px_0_var(--ink)]"
                >
                  <Copy aria-hidden className="size-4" />
                  {t("done.copy")}
                </Button>
              </div>
            )}
          </Card>

          <div className="flex flex-wrap justify-center gap-2.5">
            <Button asChild className="min-h-12">
              <Link href={`/students/${created.membershipId}`}>
                <UserRound aria-hidden />
                {t("done.openProfile")}
              </Link>
            </Button>
            <Button type="button" variant="light" onClick={handleReset} className="min-h-12">
              <UserRoundPlus aria-hidden />
              {t("done.addAnother")}
            </Button>
          </div>
        </section>
      ) : (
        <div className="mt-[18px] grid grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)] items-start gap-[18px] max-[1100px]:grid-cols-1">
          <form
            onSubmit={handleSubmit}
            noValidate
            aria-label={t("formAria")}
            className="grid gap-[18px]"
          >
            {/* 409 / error banners */}
            {conflict === "useInvitation" && (
              <Alert variant="danger">
                <TriangleAlert aria-hidden className="size-6 shrink-0 text-[#B8341A]" />
                <div className="grid gap-2">
                  <AlertTitle>{t("conflict.useInvitationTitle")}</AlertTitle>
                  <AlertDescription>{t("conflict.useInvitationBody")}</AlertDescription>
                  <div>
                    {onSwitchToInvites ? (
                      <Button type="button" size="sm" onClick={onSwitchToInvites}>
                        {t("conflict.inviteInstead")}
                      </Button>
                    ) : (
                      <Button asChild size="sm">
                        <Link href="/accounts?tab=invites">{t("conflict.inviteInstead")}</Link>
                      </Button>
                    )}
                  </div>
                </div>
              </Alert>
            )}

            {conflict === "alreadyMember" && (
              <Alert variant="danger">
                <TriangleAlert aria-hidden className="size-6 shrink-0 text-[#B8341A]" />
                <div className="grid gap-2">
                  <AlertTitle>{t("conflict.alreadyMemberTitle")}</AlertTitle>
                  <AlertDescription>{t("conflict.alreadyMemberBody")}</AlertDescription>
                  <div>
                    <Button asChild variant="light" size="sm">
                      <Link href="/accounts">{t("conflict.openStudents")}</Link>
                    </Button>
                  </div>
                </div>
              </Alert>
            )}

            {conflict === "emailNotAvailable" && (
              <Alert variant="danger">
                <TriangleAlert aria-hidden className="size-6 shrink-0 text-[#B8341A]" />
                <div className="grid gap-1">
                  <AlertTitle>{t("conflict.emailNotAvailableTitle")}</AlertTitle>
                  <AlertDescription>{t("conflict.emailNotAvailableBody")}</AlertDescription>
                </div>
              </Alert>
            )}

            {conflict === "generic" && (
              <Alert variant="danger">
                <TriangleAlert aria-hidden className="size-6 shrink-0 text-[#B8341A]" />
                <AlertDescription>{t("conflict.generic")}</AlertDescription>
              </Alert>
            )}

            {/* Section 1: Student details */}
            <Card aria-labelledby="h1s" className="grid gap-4">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-ink font-display text-base font-extrabold text-sun tabular-nums"
                >
                  {format.number(1)}
                </span>
                <div>
                  <h2 id="h1s" className="text-[19px] font-extrabold">
                    {t("sec1.title")}
                  </h2>
                  <p className="text-[13.5px] text-ink-2">{t("sec1.subtitle")}</p>
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="f-name">{t("sec1.nameLabel")}</Label>
                <Input
                  ref={nameRef}
                  id="f-name"
                  autoComplete="off"
                  required
                  minLength={2}
                  value={name}
                  aria-invalid={nameError}
                  aria-describedby={nameError ? "err-name" : undefined}
                  placeholder={t("sec1.namePlaceholder")}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError && e.target.value.trim().length >= 2) setNameError(false);
                  }}
                />
                {nameError && (
                  <span
                    id="err-name"
                    className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#B8341A]"
                  >
                    <TriangleAlert aria-hidden className="size-4 shrink-0" />
                    <span>{t("sec1.nameError")}</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 max-[680px]:grid-cols-1">
                <div className="grid gap-1.5">
                  <Label htmlFor="f-email">{t("sec1.emailLabel")}</Label>
                  <Input
                    ref={emailRef}
                    id="f-email"
                    type="email"
                    dir="ltr"
                    autoComplete="off"
                    required
                    value={email}
                    aria-invalid={emailError}
                    aria-describedby={emailError ? "err-email" : undefined}
                    placeholder="name@example.com"
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError && EMAIL_RE.test(e.target.value.trim())) setEmailError(false);
                      if (conflict) setConflict(null);
                    }}
                  />
                  {emailError && (
                    <span
                      id="err-email"
                      className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#B8341A]"
                    >
                      <TriangleAlert aria-hidden className="size-4 shrink-0" />
                      <span>{t("sec1.emailError")}</span>
                    </span>
                  )}
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="f-phone" className="flex items-baseline gap-2">
                    <span>{t("sec1.phoneLabel")}</span>
                    <span className="text-[13px] font-normal text-ink-3">
                      {t("sec1.optional")}
                    </span>
                  </Label>
                  <Input
                    id="f-phone"
                    type="tel"
                    dir="ltr"
                    inputMode="tel"
                    autoComplete="off"
                    maxLength={30}
                    value={phone}
                    placeholder="01x xxxx xxxx"
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>
            </Card>

            {/* Section 2: First password */}
            <Card aria-labelledby="h2s" className="grid gap-4">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-ink font-display text-base font-extrabold text-sun tabular-nums"
                >
                  {format.number(2)}
                </span>
                <div>
                  <h2 id="h2s" className="text-[19px] font-extrabold">
                    {t("sec2.title")}
                  </h2>
                  <p className="text-[13.5px] text-ink-2">{t("sec2.subtitle")}</p>
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="f-pass">{t("sec2.passwordLabel")}</Label>
                <div className="flex items-start gap-2.5 max-[680px]:flex-col max-[680px]:items-stretch">
                  <div dir="ltr" className="relative flex-1">
                    <Input
                      ref={passRef}
                      id="f-pass"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={password}
                      aria-invalid={passwordError}
                      aria-describedby={passwordError ? "hint-pass err-pass" : "hint-pass"}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (passwordError && e.target.value.length >= 8) setPasswordError(false);
                      }}
                      className="pe-12 text-start tracking-[0.02em]"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? t("sec2.hidePass") : t("sec2.showPass")}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute end-1.5 top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-ink-2 hover:bg-sun-tint hover:text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue"
                    >
                      {showPassword ? (
                        <EyeOff aria-hidden className="size-5" />
                      ) : (
                        <Eye aria-hidden className="size-5" />
                      )}
                    </button>
                  </div>
                  <Button
                    type="button"
                    variant="light"
                    onClick={handleGenerate}
                    className="min-h-[54px] whitespace-nowrap"
                  >
                    <RefreshCw aria-hidden className="size-[18px]" />
                    {t("sec2.generate")}
                  </Button>
                </div>

                {/* 3-bar strength meter */}
                <div aria-hidden className="mt-0.5 flex gap-1.5">
                  {[1, 2, 3].map((bar) => (
                    <span
                      key={bar}
                      className={cn(
                        "h-1.5 flex-1 rounded-full bg-line transition-colors duration-200",
                        strength === 1 && bar <= 1 && "bg-coral-strong",
                        strength === 2 && bar <= 2 && "bg-honey",
                        strength === 3 && "bg-mint",
                      )}
                    />
                  ))}
                </div>

                <span id="hint-pass" className="text-[13px] text-ink-3">
                  {t("sec2.passwordHint")}
                </span>
                {passwordError && (
                  <span
                    id="err-pass"
                    className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#B8341A]"
                  >
                    <TriangleAlert aria-hidden className="size-4 shrink-0" />
                    <span>{t("sec2.passwordError")}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-3.5 rounded-xl bg-[#FBF5E8] px-3.5 py-3">
                <span>
                  <b className="block text-[14.5px]">{t("sec2.mustChangeTitle")}</b>
                  <small className="block text-[12.5px] text-ink-2">
                    {t("sec2.mustChangeSub")}
                  </small>
                </span>
                <Switch
                  checked={requirePasswordChange}
                  onCheckedChange={setRequirePasswordChange}
                  aria-label={t("sec2.mustChangeAria")}
                />
              </div>
            </Card>

            {/* Section 3: Courses to open */}
            <Card aria-labelledby="h3s" className="grid gap-4">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-ink font-display text-base font-extrabold text-sun tabular-nums"
                >
                  {format.number(3)}
                </span>
                <div>
                  <h2 id="h3s" className="text-[19px] font-extrabold">
                    {t("sec3.title")}
                  </h2>
                  <p className="text-[13.5px] text-ink-2">{t("sec3.subtitle")}</p>
                </div>
              </div>

              {coursesQuery.isPending ? (
                <div className="grid gap-2.5">
                  <Skeleton className="h-[62px] rounded-[14px]" />
                  <Skeleton className="h-[62px] rounded-[14px]" />
                </div>
              ) : coursesQuery.isError ? (
                <Alert variant="danger">
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                    <span>{t("sec3.loadError")}</span>
                    <Button
                      type="button"
                      variant="light"
                      size="sm"
                      onClick={() => void coursesQuery.refetch()}
                    >
                      {t("sec3.retry")}
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : enrollableCourses.length === 0 ? (
                <p className="text-sm text-ink-2">{t("sec3.noCourses")}</p>
              ) : (
                <div className="grid gap-2.5">
                  {enrollableCourses.map((course) => {
                    const checked = selectedCourses.includes(course.id);
                    return (
                      <label
                        key={course.id}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-[14px] border-2 border-line bg-paper px-3.5 py-3 transition-colors hover:border-[#D9C69A] has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-blue",
                          checked && "border-ink bg-[#FFFBF0]",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCourse(course.id)}
                          className="m-0 size-5 shrink-0 accent-ink"
                        />
                        <div className="min-w-0 flex-1">
                          <b className="block text-[15px]">{course.title}</b>
                          <small className="block text-[12.5px] text-ink-2 tabular-nums">
                            {course.status === "draft"
                              ? t("sec3.draftHint")
                              : t("sec3.publishedMeta", { count: course.stats.students })}
                          </small>
                        </div>
                        <Badge variant={course.status === "published" ? "ok" : "warn"}>
                          {t(`sec3.status.${course.status}`)}
                        </Badge>
                      </label>
                    );
                  })}
                </div>
              )}
            </Card>

            <div className="flex flex-wrap justify-end gap-2.5">
              <Button asChild variant="ghost" className="min-h-[52px]">
                <Link href="/accounts">{t("actions.cancel")}</Link>
              </Button>
              <Button type="submit" busy={createMutation.isPending} className="min-h-[52px]">
                <UserRoundPlus aria-hidden />
                {t("actions.submit")}
              </Button>
            </div>
          </form>

          {/* Sticky live summary */}
          <Card
            aria-labelledby="h-sum"
            className="sticky top-4 grid gap-3.5 max-[1100px]:static"
          >
            <h3 id="h-sum" className="text-lg font-bold">
              {t("summary.title")}
            </h3>

            <div className="flex items-center gap-3 rounded-[14px] bg-[#FBF5E8] p-3.5">
              <Avatar
                kind="student"
                initial={trimmedName ? trimmedName.charAt(0) : t("summary.placeholderInitial")}
                aria-hidden
                className="size-12 text-[19px]"
              />
              <div className="min-w-0">
                <b className="block min-h-[1.3em] truncate font-display text-[17px] leading-[1.3]">
                  {trimmedName || t("summary.placeholderName")}
                </b>
                <small
                  dir="ltr"
                  className="block min-h-[1.4em] truncate text-start text-[12.5px] text-ink-2"
                >
                  {trimmedEmail || "name@example.com"}
                </small>
              </div>
            </div>

            <ul className="m-0 grid list-none gap-2.5 p-0 text-sm">
              <li className="flex items-start gap-2.5">
                <Lock aria-hidden className="mt-0.5 size-[18px] shrink-0 text-ink-2" />
                <span>
                  {requirePasswordChange
                    ? t.rich("summary.passMustChange", {
                        b: (chunks) => <b className="font-semibold">{chunks}</b>,
                      })
                    : t("summary.passKeep")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <BookOpen aria-hidden className="mt-0.5 size-[18px] shrink-0 text-ink-2" />
                <span>
                  {selectedCourseTitles.length > 0 ? (
                    <b className="font-semibold">
                      {selectedCourseTitles.join(locale === "ar" ? "، " : ", ")}
                    </b>
                  ) : (
                    t("summary.noCourses")
                  )}
                </span>
              </li>
            </ul>

            <div className="grid gap-2 border-t border-line pt-3.5">
              <b className="text-sm">{t("summary.afterTitle")}</b>
              <ul className="m-0 grid list-disc gap-1.5 ps-[18px] text-[13.5px] text-ink-2">
                <li>{t("summary.afterActive")}</li>
                <li>{t("summary.afterUnverified")}</li>
                <li>{t("summary.afterDevice")}</li>
                <li>{t("summary.afterAudit")}</li>
              </ul>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
