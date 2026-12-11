"use client";

import Link from "next/link";
import type { MeResponse } from "@itqan/shared";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Circle,
  ClipboardCheck,
  ListTree,
  Lock,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/browser-api";
import {
  flattenLeaves,
  pickActiveLeaf,
  useCourseProgress,
  useCourseTree,
  useItemAccess,
  useSaveProgress,
} from "@/lib/course-viewer";
import { useMyCourses } from "@/lib/student-courses";
import { useStudentMe } from "@/lib/use-me";
import { CourseTreeSidebar } from "./course-tree-sidebar";
import { FileViewer } from "./file-viewer";
import { LessonQa } from "./lesson-qa";
import { VideoPlayer } from "./video-player";

type CourseViewerProps = {
  courseId: string;
  initialItemId?: string | null;
  initialMe: MeResponse;
};

export function CourseViewer({ courseId, initialItemId, initialMe }: CourseViewerProps) {
  const me = useStudentMe(initialMe);
  const t = useTranslations("courseViewer");
  const tCommon = useTranslations("common");

  const [mobileTreeOpen, setMobileTreeOpen] = useState(false);

  const treeQuery = useCourseTree(courseId);
  const progressQuery = useCourseProgress(courseId);
  const myCoursesQuery = useMyCourses();
  const saveProgress = useSaveProgress(courseId);

  const courseSummary = useMemo(
    () => myCoursesQuery.data?.items.find((c) => c.id === courseId),
    [myCoursesQuery.data, courseId],
  );

  const leaves = useMemo(() => flattenLeaves(treeQuery.data ?? []), [treeQuery.data]);

  const progressByItem = useMemo(() => {
    const map = new Map<string, { completed: boolean; videoPositionSec: number }>();
    for (const row of progressQuery.data?.items ?? []) {
      map.set(row.itemId, {
        completed: row.completed,
        videoPositionSec: row.videoPositionSec ?? 0,
      });
    }
    return map;
  }, [progressQuery.data]);

  const completedIds = useMemo(() => {
    const set = new Set<string>();
    for (const [id, entry] of progressByItem) {
      if (entry.completed) set.add(id);
    }
    return set;
  }, [progressByItem]);

  const trackableCount = useMemo(
    () => leaves.filter((l) => l.node.kind === "video" || l.node.kind === "file").length,
    [leaves],
  );

  const completedCount = useMemo(
    () =>
      leaves.filter(
        (l) => (l.node.kind === "video" || l.node.kind === "file") && completedIds.has(l.node.id),
      ).length,
    [leaves, completedIds],
  );

  const activeLeaf = useMemo(
    () => pickActiveLeaf(leaves, initialItemId, progressQuery.data?.resume?.itemId),
    [leaves, initialItemId, progressQuery.data?.resume?.itemId],
  );

  const activeIndex = activeLeaf ? leaves.findIndex((l) => l.node.id === activeLeaf.node.id) : -1;
  const prevLeaf = activeIndex > 0 ? leaves[activeIndex - 1] : null;
  const nextLeaf = activeIndex >= 0 && activeIndex < leaves.length - 1 ? leaves[activeIndex + 1] : null;

  const activeKind = activeLeaf?.node.kind ?? null;
  const needsMediaAccess = activeKind === "video" || activeKind === "file";
  const accessQuery = useItemAccess(activeLeaf?.node.id ?? null, needsMediaAccess);

  const activeProgress = activeLeaf ? progressByItem.get(activeLeaf.node.id) : undefined;
  const activeCompleted = activeProgress?.completed ?? false;
  const activeResumeSec = activeProgress?.videoPositionSec ?? 0;

  // 403 / 404 gate (not enrolled, draft course, or unknown course)
  const treeErrorStatus = treeQuery.error instanceof ApiError ? treeQuery.error.status : null;
  if (treeQuery.isError && (treeErrorStatus === 403 || treeErrorStatus === 404)) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-surface-low text-primary">
            <Lock className="size-7" aria-hidden="true" />
          </div>
          <div className="max-w-md space-y-1.5">
            <h1 className="font-display text-[22px] font-bold text-foreground">
              {t("notEnrolledTitle")}
            </h1>
            <p className="text-[15px] leading-relaxed text-muted-foreground">
              {t("notEnrolledBody")}
            </p>
          </div>
          <Button asChild variant="primary">
            <Link href="/learn">{t("backToCourses")}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (treeQuery.isLoading) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="hidden lg:block lg:col-span-4 xl:col-span-3">
          <Skeleton className="h-[480px] w-full rounded-xl" />
        </div>
        <div className="space-y-4 lg:col-span-8 xl:col-span-9">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="aspect-video w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (treeQuery.isError) {
    return (
      <Alert variant="error">
        <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
          <span>{t("loadError")}</span>
          <Button size="sm" variant="outline" onClick={() => void treeQuery.refetch()}>
            {tCommon("retry")}
          </Button>
        </div>
      </Alert>
    );
  }

  const treeNodes = treeQuery.data ?? [];

  if (leaves.length === 0 || !activeLeaf) {
    return (
      <div className="space-y-4">
        <Link
          href="/learn"
          className="inline-flex items-center gap-1.5 text-[14px] font-medium text-primary hover:underline underline-offset-4"
        >
          <ArrowLeft className="flip-rtl size-4" aria-hidden="true" />
          <span>{t("backToCourses")}</span>
        </Link>
        <Card>
          <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-surface-low text-primary">
              <BookOpen className="size-7" aria-hidden="true" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h1 className="font-display text-[20px] font-semibold text-foreground">
                {t("emptyTreeTitle")}
              </h1>
              <p className="text-[15px] leading-relaxed text-muted-foreground">
                {t("emptyTreeBody")}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleToggleComplete = () => {
    saveProgress.mutate({
      itemId: activeLeaf.node.id,
      input: { completed: !activeCompleted },
    });
  };

  const quizHref = activeLeaf.node.quizId ? `/learn/exams/${activeLeaf.node.quizId}` : "/learn/exams";

  return (
    <div className="space-y-4">
      {/* Top navigation strip: back link + mobile tree button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/learn"
          className="inline-flex min-h-10 items-center gap-1.5 text-[14px] font-medium text-primary hover:underline underline-offset-4"
        >
          <ArrowLeft className="flip-rtl size-4" aria-hidden="true" />
          <span>{t("backToCourses")}</span>
        </Link>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setMobileTreeOpen(true)}
          className="lg:hidden"
        >
          <ListTree className="size-4" aria-hidden="true" />
          <span>{t("openTreeMobile")}</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <CourseTreeSidebar
          courseId={courseId}
          courseTitle={courseSummary?.title}
          nodes={treeNodes}
          activeItemId={activeLeaf.node.id}
          completedIds={completedIds}
          completedCount={completedCount}
          totalTrackable={trackableCount}
          mobileOpen={mobileTreeOpen}
          onCloseMobile={() => setMobileTreeOpen(false)}
        />

        {/* Active lesson stage */}
        <section className="min-w-0 space-y-6 lg:col-span-8 xl:col-span-9">
          {/* Header: breadcrumb + lesson title + mark complete button */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              {activeLeaf.breadcrumb.length > 0 ? (
                <nav
                  aria-label={t("contentsHeading")}
                  className="flex flex-wrap items-center gap-1 text-[13px] text-muted-foreground"
                >
                  {activeLeaf.breadcrumb.map((crumb, idx) => (
                    <span key={`${crumb}-${idx}`} className="inline-flex items-center gap-1">
                      {idx > 0 ? (
                        <ChevronRight className="flip-rtl size-3.5 shrink-0" aria-hidden="true" />
                      ) : null}
                      <bdi>{crumb}</bdi>
                    </span>
                  ))}
                </nav>
              ) : null}
              <h1 className="font-display text-[22px] leading-snug font-bold text-primary sm:text-[26px]">
                <bdi>{activeLeaf.node.title}</bdi>
              </h1>
            </div>

            {needsMediaAccess ? (
              <Button
                variant={activeCompleted ? "outline" : "primary"}
                size="sm"
                busy={saveProgress.isPending}
                onClick={handleToggleComplete}
                className={activeCompleted ? "border-success/50 text-success hover:bg-success/10" : undefined}
              >
                {activeCompleted ? (
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                ) : (
                  <Circle className="size-4" aria-hidden="true" />
                )}
                <span>{activeCompleted ? t("completed") : t("markComplete")}</span>
              </Button>
            ) : null}
          </div>

          {/* Media / File / Quiz viewer */}
          {activeKind === "quiz" ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-warning-bg text-accent-text">
                  <ClipboardCheck className="size-7" aria-hidden="true" />
                </div>
                <div className="max-w-md space-y-1.5">
                  <h2 className="font-display text-[20px] font-semibold text-foreground">
                    {t("quizCardTitle")}
                  </h2>
                  <p className="text-[15px] leading-relaxed text-muted-foreground">
                    {t("quizCardBody")}
                  </p>
                </div>
                <Button asChild variant="accent">
                  <Link href={quizHref}>
                    <span>{t("openQuiz")}</span>
                    <ArrowRight className="flip-rtl size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : accessQuery.isLoading ? (
            <Skeleton className="aspect-video w-full rounded-xl" />
          ) : accessQuery.isError || !accessQuery.data ? (
            <Alert variant="error">
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
                <span>{t("accessError")}</span>
                <Button size="sm" variant="outline" onClick={() => void accessQuery.refetch()}>
                  {tCommon("retry")}
                </Button>
              </div>
            </Alert>
          ) : activeKind === "video" ? (
            <VideoPlayer
              itemId={activeLeaf.node.id}
              title={activeLeaf.node.title}
              access={accessQuery.data}
              initialPositionSec={activeResumeSec}
              isRefreshing={accessQuery.isRefetching}
              onRefreshAccess={() => accessQuery.refetch()}
              onSaveProgress={(input) =>
                saveProgress.mutate({ itemId: activeLeaf.node.id, input })
              }
            />
          ) : (
            <FileViewer
              access={accessQuery.data}
              onRefreshAccess={() => accessQuery.refetch()}
            />
          )}

          {/* Previous / Next leaf navigation */}
          {prevLeaf || nextLeaf ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              {prevLeaf ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={`/learn/courses/${courseId}/${prevLeaf.node.id}`}>
                    <ArrowLeft className="flip-rtl size-4" aria-hidden="true" />
                    <span className="max-w-[22ch] truncate">
                      {t("previous")}: <bdi>{prevLeaf.node.title}</bdi>
                    </span>
                  </Link>
                </Button>
              ) : (
                <div />
              )}

              {nextLeaf ? (
                <Button asChild variant="primary" size="sm">
                  <Link href={`/learn/courses/${courseId}/${nextLeaf.node.id}`}>
                    <span className="max-w-[22ch] truncate">
                      {t("next")}: <bdi>{nextLeaf.node.title}</bdi>
                    </span>
                    <ArrowRight className="flip-rtl size-4" aria-hidden="true" />
                  </Link>
                </Button>
              ) : null}
            </div>
          ) : null}

          {/* Lesson Q&A under videos & files */}
          {needsMediaAccess ? (
            <LessonQa itemId={activeLeaf.node.id} currentUserId={me.user.id} />
          ) : null}
        </section>
      </div>
    </div>
  );
}
