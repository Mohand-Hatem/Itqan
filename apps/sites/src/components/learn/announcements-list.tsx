"use client";

import { useState } from "react";
import { AlertCircle, Megaphone } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudentAnnouncements } from "@/lib/announcements";

type ScopeFilter = "all" | "academy" | "course";

export function AnnouncementsList() {
  const t = useTranslations("announcements");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const [scope, setScope] = useState<ScopeFilter>("all");

  const query = useStudentAnnouncements(scope);
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  const filters: { id: ScopeFilter; label: string }[] = [
    { id: "all", label: t("filterAll") },
    { id: "academy", label: t("filterAcademy") },
    { id: "course", label: t("filterCourse") },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-[26px] font-bold text-primary sm:text-[30px]">{t("title")}</h1>
        <p className="text-[15px] text-muted-foreground">{t("subtitle")}</p>
      </div>

      <div className="inline-flex flex-wrap rounded-lg border border-border bg-surface p-1">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setScope(f.id)}
            className={
              scope === f.id
                ? "min-h-[40px] cursor-pointer rounded-md bg-primary px-4 text-[14px] font-semibold text-on-primary"
                : "min-h-[40px] cursor-pointer rounded-md px-4 text-[14px] font-medium text-muted-foreground hover:text-foreground"
            }
          >
            {f.label}
          </button>
        ))}
      </div>

      {query.isLoading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-xl" />
          ))}
        </div>
      ) : query.isError ? (
        <Alert variant="error">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{t("loadError")}</span>
            <Button size="sm" variant="outline" onClick={() => query.refetch()}>
              {tCommon("retry")}
            </Button>
          </div>
        </Alert>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-surface-low text-primary">
              <Megaphone className="size-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-[19px] font-semibold text-foreground">{t("emptyTitle")}</h2>
            <p className="max-w-md text-[14.5px] text-muted-foreground">{t("emptyBody")}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((ann) => (
            <Card key={ann.id} className="shadow-sm">
              <CardContent className="space-y-3 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={ann.courseId ? "primary" : "accent"}>
                      <bdi>{ann.courseTitle || t("scopeAcademy")}</bdi>
                    </Badge>
                    {ann.authorName ? (
                      <span className="text-[13.5px] text-muted-foreground">
                        <bdi>{ann.authorName}</bdi>
                        {ann.authorRole ? (
                          <span> · {ann.authorRole === "teacher" ? t("roleTeacher") : t("roleAssistant")}</span>
                        ) : null}
                      </span>
                    ) : null}
                  </div>
                  <time
                    dateTime={new Date(ann.publishedAt).toISOString()}
                    className="text-[13px] text-muted-foreground"
                  >
                    {format.dateTime(new Date(ann.publishedAt), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </time>
                </div>

                <h2 className="font-display text-[19px] font-semibold text-foreground">
                  <bdi>{ann.title}</bdi>
                </h2>
                <p className="whitespace-pre-line text-[15.5px] leading-relaxed text-foreground/90">
                  <bdi>{ann.body}</bdi>
                </p>
              </CardContent>
            </Card>
          ))}

          {query.hasNextPage ? (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                busy={query.isFetchingNextPage}
                onClick={() => query.fetchNextPage()}
              >
                {t("loadOlder")}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
