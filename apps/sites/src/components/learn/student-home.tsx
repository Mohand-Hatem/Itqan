"use client";

import Link from "next/link";
import type { MeResponse } from "@itqan/shared";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  HelpCircle,
  Megaphone,
  PlayCircle,
  User,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useRecentAnnouncements } from "@/lib/announcements";
import { formatPosition, useMyCourses } from "@/lib/student-courses";
import { useStudentMe } from "@/lib/use-me";

export function StudentHome({ initialMe }: { initialMe: MeResponse }) {
  const me = useStudentMe(initialMe);
  const t = useTranslations("learnHome");
  const tCommon = useTranslations("common");
  const tAnn = useTranslations("announcements");
  const format = useFormatter();

  const coursesQuery = useMyCourses();
  const announcementsQuery = useRecentAnnouncements(3);

  const courses = coursesQuery.data?.items ?? [];
  const recentAnnouncements = announcementsQuery.data?.items ?? [];

  const quickLinks = [
    { href: "/learn/exams", icon: ClipboardCheck, title: t("quickExams"), sub: t("quickExamsSub") },
    { href: "/learn/support", icon: HelpCircle, title: t("quickSupport"), sub: t("quickSupportSub") },
    { href: "/learn/profile", icon: User, title: t("quickProfile"), sub: t("quickProfileSub") },
  ];

  return (
    <div className="space-y-8">
      {/* Greeting header */}
      <section className="rounded-xl border border-board-border bg-primary p-6 text-on-primary shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="font-display text-[26px] leading-[36px] font-bold text-on-primary sm:text-[32px] sm:leading-[42px]">
              <bdi>{t("greeting", { name: me.user.name })}</bdi>
            </h1>
            <p className="max-w-[58ch] text-[15px] leading-relaxed text-on-primary/85">{t("subtitle")}</p>
          </div>
          {coursesQuery.isSuccess ? (
            <span className="rounded-full border border-board-border bg-board-deep px-4 py-1.5 font-display text-[14px] font-semibold text-accent-on-board nums">
              {t("coursesCount", { count: format.number(courses.length) })}
            </span>
          ) : null}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Main column: enrolled courses */}
        <section className="space-y-4 lg:col-span-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-[22px] font-semibold text-primary">{t("coursesHeading")}</h2>
          </div>

          {coursesQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[0, 1].map((i) => (
                <Card key={i}>
                  <CardContent className="space-y-4 p-6">
                    <Skeleton className="h-6 w-2/3" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-2.5 w-full rounded-full" />
                    <Skeleton className="h-10 w-36" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : coursesQuery.isError ? (
            <Alert variant="error">
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{t("loadError")}</span>
                <Button size="sm" variant="outline" onClick={() => coursesQuery.refetch()}>
                  {tCommon("retry")}
                </Button>
              </div>
            </Alert>
          ) : courses.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-surface-low text-primary">
                  <BookOpen className="size-7" aria-hidden="true" />
                </div>
                <div className="max-w-md space-y-1.5">
                  <h3 className="font-display text-[19px] font-semibold text-foreground">{t("emptyCoursesTitle")}</h3>
                  <p className="text-[15px] leading-relaxed text-muted-foreground">{t("emptyCoursesBody")}</p>
                </div>
                <Button asChild variant="accent">
                  <Link href="/learn/profile">{t("redeemCodeCta")}</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {courses.map((course) => {
                const courseHref = course.resumeItem
                  ? `/learn/courses/${course.id}/${course.resumeItem.id}`
                  : `/learn/courses/${course.id}`;
                return (
                  <Card key={course.id} className="flex flex-col justify-between shadow-sm">
                    <CardContent className="flex flex-1 flex-col justify-between gap-5 p-6">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-[19px] leading-snug font-semibold text-foreground">
                            <bdi>{course.title}</bdi>
                          </h3>
                          <Badge variant={course.progress.percent === 100 ? "success" : "accent"} className="shrink-0 nums">
                            {format.number(course.progress.percent)}%
                          </Badge>
                        </div>

                        {course.description ? (
                          <p className="line-clamp-2 text-[14.5px] leading-relaxed text-muted-foreground">
                            <bdi>{course.description}</bdi>
                          </p>
                        ) : null}

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[13px] text-muted-foreground nums">
                            <span>
                              {t("completedOf", {
                                done: format.number(course.progress.completedItems),
                                total: format.number(course.progress.totalItems),
                              })}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-high">
                            <div
                              className="h-full rounded-full bg-primary transition-[width] duration-300"
                              style={{ width: `${course.progress.percent}%` }}
                            />
                          </div>
                        </div>

                        {course.resumeItem ? (
                          <div className="flex items-center gap-2 rounded-lg bg-surface-low px-3 py-2 text-[13.5px] text-foreground">
                            <PlayCircle className="size-4 shrink-0 text-accent-text" aria-hidden="true" />
                            <span className="truncate">
                              <span className="text-muted-foreground">{t("resumeLabel")} </span>
                              <bdi className="font-medium">{course.resumeItem.title}</bdi>
                              {course.resumeItem.positionSec > 0 ? (
                                <span dir="ltr" className="ms-1.5 font-code text-[12.5px] text-muted-foreground">
                                  ({formatPosition(course.resumeItem.positionSec)})
                                </span>
                              ) : null}
                            </span>
                          </div>
                        ) : null}
                      </div>

                      <Button asChild variant="primary" className="w-full">
                        <Link href={courseHref}>
                          <span>{course.resumeItem ? t("continueCourse") : t("openCourse")}</span>
                          <ArrowRight className="flip-rtl size-4" aria-hidden="true" />
                        </Link>
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Side column: recent announcements + quick links */}
        <aside className="space-y-6 lg:col-span-4">
          <Card>
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Megaphone className="size-5 text-primary" aria-hidden="true" />
                  <h2 className="font-display text-[17px] font-semibold text-primary">{t("recentAnnouncements")}</h2>
                </div>
                <Link
                  href="/learn/announcements"
                  className="text-[13.5px] font-medium text-primary hover:underline underline-offset-4"
                >
                  {t("viewAllAnnouncements")}
                </Link>
              </div>

              {announcementsQuery.isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : recentAnnouncements.length === 0 ? (
                <p className="py-4 text-center text-[14px] text-muted-foreground">{t("noAnnouncements")}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {recentAnnouncements.map((ann) => (
                    <li key={ann.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={ann.courseId ? "default" : "accent"} className="text-[11.5px]">
                          <bdi>{ann.courseTitle || tAnn("scopeAcademy")}</bdi>
                        </Badge>
                        <span className="text-[12px] text-muted-foreground">
                          {format.relativeTime(new Date(ann.publishedAt))}
                        </span>
                      </div>
                      <p className="mt-1.5 font-display text-[14.5px] font-semibold text-foreground">
                        <bdi>{ann.title}</bdi>
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[13.5px] text-muted-foreground">
                        <bdi>{ann.body}</bdi>
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-5">
              <h2 className="font-display text-[17px] font-semibold text-primary">{t("quickLinksHeading")}</h2>
              <div className="space-y-2">
                {quickLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-start gap-3 rounded-lg border border-border bg-background p-3 transition-colors hover:bg-surface-low"
                    >
                      <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="font-display text-[14.5px] font-semibold text-foreground">{item.title}</p>
                        <p className="text-[13px] text-muted-foreground">{item.sub}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
