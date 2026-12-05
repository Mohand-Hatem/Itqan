"use client";

import { Check, Lock, Megaphone, Send, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  type AnnouncementScope,
  selectableCourses,
  TITLE_MAX,
  useAnnouncements,
  useCreateAnnouncement,
} from "@/lib/announcements";
import { useAllCourses } from "@/lib/courses";
import { cn } from "@/lib/utils";
import { AnnouncementHistory } from "./announcement-history";
import { PhonePreview } from "./phone-preview";

// announcements.html (step 9.6b): compose an announcement, preview how it shows on a student's
// phone, confirm once because it cannot be undone, and browse sent history.

type AudienceMode = "all" | "course";

export function AnnouncementsPage() {
  const t = useTranslations("announcements");
  const [audienceMode, setAudienceMode] = useState<AudienceMode>("all");
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [titleError, setTitleError] = useState(false);
  const [bodyError, setBodyError] = useState(false);
  const [courseError, setCourseError] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sendError, setSendError] = useState(false);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [historyScope, setHistoryScope] = useState<AnnouncementScope>("all");

  const titleRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const confirmYesRef = useRef<HTMLButtonElement>(null);

  const coursesQuery = useAllCourses();
  const historyQuery = useAnnouncements(historyScope);
  const createMutation = useCreateAnnouncement();

  const courses = useMemo(
    () => selectableCourses(coursesQuery.data ?? []),
    [coursesQuery.data],
  );
  const firstEnabledCourse = useMemo(
    () => courses.find((c) => c.stats.students > 0) ?? null,
    [courses],
  );

  // Active course selection falls back to the first course with students when switching to "One course".
  const effectiveCourseId = useMemo(() => {
    if (audienceMode !== "course") return null;
    if (selectedCourseId && courses.some((c) => c.id === selectedCourseId && c.stats.students > 0)) {
      return selectedCourseId;
    }
    return firstEnabledCourse?.id ?? null;
  }, [audienceMode, selectedCourseId, courses, firstEnabledCourse]);

  const selectedCourse = useMemo(
    () => (effectiveCourseId ? (courses.find((c) => c.id === effectiveCourseId) ?? null) : null),
    [courses, effectiveCourseId],
  );

  const activeStudentCount = historyQuery.data?.pages[0]?.activeStudentCount;
  const recipientCount =
    audienceMode === "all" ? (activeStudentCount ?? 0) : (selectedCourse?.stats.students ?? 0);

  const items = historyQuery.data?.pages.flatMap((p) => p.items) ?? [];

  function closeConfirm() {
    if (confirmOpen) setConfirmOpen(false);
    if (sendError) setSendError(false);
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const okTitle = title.trim().length > 0;
    const okBody = body.trim().length > 0;
    const okCourse = audienceMode === "all" || Boolean(effectiveCourseId);
    setTitleError(!okTitle);
    setBodyError(!okBody);
    setCourseError(!okCourse);
    setSendError(false);

    if (!okTitle) {
      titleRef.current?.focus();
      return;
    }
    if (!okBody) {
      bodyRef.current?.focus();
      return;
    }
    if (!okCourse) {
      return;
    }

    setConfirmOpen(true);
    requestAnimationFrame(() => confirmYesRef.current?.focus());
  }

  function handleConfirmSend() {
    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    setSendError(false);

    createMutation.mutate(
      {
        title: trimmedTitle,
        body: trimmedBody,
        courseId: audienceMode === "course" ? effectiveCourseId : null,
      },
      {
        onSuccess: (created) => {
          setFreshId(created.id);
          setTitle("");
          setBody("");
          setAudienceMode("all");
          setSelectedCourseId(null);
          setTitleError(false);
          setBodyError(false);
          setCourseError(false);
          setConfirmOpen(false);
          const count = created.recipientCount ?? recipientCount;
          toast(t("compose.sentToast", { count }), { icon: <Check /> });
        },
        onError: () => {
          setSendError(true);
        },
      },
    );
  }

  return (
    <div className="grid gap-4">
      <div className="mt-[26px] mb-0.5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold max-tablet:text-[19px]">{t("heading")}</h2>
          <p className="mt-1 text-[15px] text-ink-2">{t("subtitle")}</p>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] items-start gap-[18px] max-[1100px]:grid-cols-1">
        <Card className="p-[22px]">
          <form onSubmit={handleSubmit} noValidate aria-labelledby="h-new" className="grid gap-[18px]">
            <h3 id="h-new" className="text-[17px] font-extrabold">
              {t("compose.title")}
            </h3>

            {/* Audience picker */}
            <div className="grid gap-2">
              <span className="text-sm font-semibold">{t("compose.audienceLabel")}</span>
              <div
                className="grid grid-cols-2 gap-2.5 max-phone:grid-cols-1"
                role="radiogroup"
                aria-label={t("compose.audienceGroup")}
              >
                <label
                  className={cn(
                    "relative grid cursor-pointer gap-1 rounded-ctl border-2 border-line bg-paper py-3.5 ps-[46px] pe-4 transition-colors duration-180 hover:border-[#D9C69A] has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-blue",
                    audienceMode === "all" && "border-ink bg-[#FFFBF0]",
                  )}
                >
                  <input
                    type="radio"
                    name="aud"
                    value="all"
                    checked={audienceMode === "all"}
                    onChange={() => {
                      setAudienceMode("all");
                      setCourseError(false);
                      closeConfirm();
                    }}
                    className="absolute start-3.5 top-4 m-0 size-5 accent-ink"
                  />
                  <b className="text-[15px]">{t("compose.wholeAcademy")}</b>
                  <small className="text-[13px] text-ink-2 tabular-nums">
                    {typeof activeStudentCount === "number"
                      ? t("compose.wholeAcademySub", { count: activeStudentCount })
                      : t("compose.wholeAcademySubLoading")}
                  </small>
                </label>

                <label
                  className={cn(
                    "relative grid cursor-pointer gap-1 rounded-ctl border-2 border-line bg-paper py-3.5 ps-[46px] pe-4 transition-colors duration-180 hover:border-[#D9C69A] has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-blue",
                    audienceMode === "course" && "border-ink bg-[#FFFBF0]",
                  )}
                >
                  <input
                    type="radio"
                    name="aud"
                    value="course"
                    checked={audienceMode === "course"}
                    onChange={() => {
                      setAudienceMode("course");
                      setCourseError(false);
                      closeConfirm();
                    }}
                    className="absolute start-3.5 top-4 m-0 size-5 accent-ink"
                  />
                  <b className="text-[15px]">{t("compose.oneCourse")}</b>
                  <small className="text-[13px] text-ink-2">{t("compose.oneCourseSub")}</small>
                </label>
              </div>

              {audienceMode === "course" && (
                <div className="mt-0.5 grid gap-2" role="radiogroup" aria-label={t("compose.oneCourse")}>
                  {coursesQuery.isPending ? (
                    <>
                      <Skeleton className="h-[46px] rounded-xl" />
                      <Skeleton className="h-[46px] rounded-xl" />
                    </>
                  ) : coursesQuery.isError ? (
                    <Alert variant="danger">
                      <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                        <span>{t("compose.coursesError")}</span>
                        <Button
                          type="button"
                          variant="light"
                          size="sm"
                          onClick={() => void coursesQuery.refetch()}
                        >
                          {t("compose.retryCourses")}
                        </Button>
                      </AlertDescription>
                    </Alert>
                  ) : courses.length === 0 ? (
                    <p className="text-[13.5px] text-ink-2">{t("compose.noCourses")}</p>
                  ) : (
                    courses.map((course) => {
                      const disabled = course.stats.students === 0;
                      const checked = effectiveCourseId === course.id;
                      const metaLabel =
                        disabled && course.status === "draft"
                          ? t("compose.courseDraftEmpty")
                          : t("compose.courseStudents", { count: course.stats.students });
                      return (
                        <label
                          key={course.id}
                          className={cn(
                            "flex items-center gap-3 rounded-xl border-2 border-line px-3.5 py-2.5 transition-colors duration-180",
                            disabled
                              ? "cursor-not-allowed opacity-55"
                              : "cursor-pointer hover:border-[#D9C69A]",
                            checked && "border-ink bg-[#FFFBF0]",
                          )}
                        >
                          <input
                            type="radio"
                            name="course"
                            value={course.id}
                            disabled={disabled}
                            checked={checked}
                            onChange={() => {
                              setSelectedCourseId(course.id);
                              setCourseError(false);
                              closeConfirm();
                            }}
                            className="m-0 size-[18px] shrink-0 accent-ink"
                          />
                          <span className="flex-1 text-[14.5px]">{course.title}</span>
                          <small className="text-[12.5px] text-ink-2 tabular-nums">{metaLabel}</small>
                        </label>
                      );
                    })
                  )}
                </div>
              )}

              {courseError && (
                <span role="alert" className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#B8341A]">
                  <TriangleAlert aria-hidden className="size-4 shrink-0" />
                  <span>{t("compose.courseError")}</span>
                </span>
              )}
            </div>

            {/* Title field */}
            <div className="grid gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="ann-title">{t("compose.titleLabel")}</Label>
                <span className="text-[12.5px] font-medium text-ink-3 tabular-nums">
                  {t("compose.titleCount", { count: title.length, max: TITLE_MAX })}
                </span>
              </div>
              <Input
                ref={titleRef}
                id="ann-title"
                maxLength={TITLE_MAX}
                required
                value={title}
                aria-invalid={titleError}
                aria-describedby={titleError ? "err-ann-title" : undefined}
                placeholder={t("compose.titlePlaceholder")}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (titleError && e.target.value.trim()) setTitleError(false);
                  closeConfirm();
                }}
              />
              {titleError && (
                <span id="err-ann-title" className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#B8341A]">
                  <TriangleAlert aria-hidden className="size-4 shrink-0" />
                  <span>{t("compose.titleError")}</span>
                </span>
              )}
            </div>

            {/* Body field */}
            <div className="grid gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="ann-body">{t("compose.bodyLabel")}</Label>
                <span className="text-[12.5px] font-medium text-ink-3 tabular-nums">
                  {t("compose.bodyCount", { count: body.length })}
                </span>
              </div>
              <textarea
                ref={bodyRef}
                id="ann-body"
                required
                value={body}
                aria-invalid={bodyError}
                aria-describedby={bodyError ? "hint-ann-body err-ann-body" : "hint-ann-body"}
                placeholder={t("compose.bodyPlaceholder")}
                onChange={(e) => {
                  setBody(e.target.value);
                  if (bodyError && e.target.value.trim()) setBodyError(false);
                  closeConfirm();
                }}
                className="min-h-[150px] w-full min-w-0 resize-y rounded-ctl border-2 border-line bg-paper px-4 py-3 font-body text-[15.5px] leading-[1.75] text-ink caret-coral transition-[border-color,box-shadow,background-color] duration-180 outline-none placeholder:text-ink-3 hover:border-[#d9c69a] focus:border-ink focus:bg-white focus:shadow-[0_0_0_4px_var(--sun-tint)] aria-invalid:border-coral aria-invalid:shadow-[0_0_0_4px_var(--coral-tint)]"
              />
              <span id="hint-ann-body" className="text-[13px] text-ink-3">
                {t("compose.bodyHint")}
              </span>
              {bodyError && (
                <span id="err-ann-body" className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#B8341A]">
                  <TriangleAlert aria-hidden className="size-4 shrink-0" />
                  <span>{t("compose.bodyError")}</span>
                </span>
              )}
            </div>

            {/* Finality notice */}
            <p className="flex gap-2.5 rounded-xl bg-sun-tint px-3.5 py-3 text-[13.5px]">
              <Lock aria-hidden className="mt-0.5 size-[18px] shrink-0" />
              <span>{t("compose.finalNotice")}</span>
            </p>

            {/* Primary submit */}
            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="submit" className="min-h-[50px]">
                <Send aria-hidden />
                <span className="tabular-nums">{t("compose.sendTo", { count: recipientCount })}</span>
              </Button>
            </div>

            {/* Inline confirmation */}
            {confirmOpen && (
              <div
                role="alert"
                className="grid gap-2.5 rounded-ctl border-2 border-ink bg-[#FFFBF0] p-3.5"
              >
                <b className="text-[15px] tabular-nums">
                  {t("compose.confirmText", { title: title.trim(), count: recipientCount })}
                </b>
                {sendError && (
                  <Alert variant="danger">
                    <AlertDescription>{t("compose.sendError")}</AlertDescription>
                  </Alert>
                )}
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    ref={confirmYesRef}
                    type="button"
                    busy={createMutation.isPending}
                    className="min-h-11"
                    onClick={handleConfirmSend}
                  >
                    <Megaphone aria-hidden />
                    {t("compose.confirmYes")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={createMutation.isPending}
                    className="min-h-11"
                    onClick={() => {
                      setConfirmOpen(false);
                      setSendError(false);
                      titleRef.current?.focus();
                    }}
                  >
                    {t("compose.confirmNo")}
                  </Button>
                </div>
              </div>
            )}
          </form>
        </Card>

        <div className="grid gap-3.5">
          <PhonePreview title={title} body={body} />
          <AnnouncementHistory
            scope={historyScope}
            onScopeChange={setHistoryScope}
            items={items}
            freshId={freshId}
            isPending={historyQuery.isPending}
            isError={historyQuery.isError}
            isSuccess={historyQuery.isSuccess}
            hasNextPage={Boolean(historyQuery.hasNextPage)}
            isFetchingNextPage={historyQuery.isFetchingNextPage}
            onRetry={() => void historyQuery.refetch()}
            onLoadMore={() => void historyQuery.fetchNextPage()}
          />
        </div>
      </div>
    </div>
  );
}
