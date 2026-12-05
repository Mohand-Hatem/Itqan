"use client";

import { CheckCheck, Megaphone } from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import type { Announcement, AnnouncementScope } from "@/lib/announcements";
import { cn } from "@/lib/utils";

// announcements.html `.hist`, `.ann`, `.empty`: sent announcements history with scope filter.

type Props = {
  scope: AnnouncementScope;
  onScopeChange: (scope: AnnouncementScope) => void;
  items: Announcement[];
  freshId: string | null;
  isPending: boolean;
  isError: boolean;
  isSuccess: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onRetry: () => void;
  onLoadMore: () => void;
};

function formatPublishedAt(iso: string, now: Date, format: ReturnType<typeof useFormatter>): string {
  const at = new Date(iso);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const DAY = 86_400_000;
  const ts = at.getTime();
  if (ts >= midnight) return format.relativeTime(at, at > now ? at : now);
  if (ts >= midnight - DAY) {
    return format.dateTime(at, { weekday: "short", hour: "numeric", minute: "2-digit" });
  }
  if (ts >= midnight - 6 * DAY) {
    return format.dateTime(at, { weekday: "long", hour: "numeric", minute: "2-digit" });
  }
  return format.dateTime(at, { day: "numeric", month: "long" });
}

export function AnnouncementHistory({
  scope,
  onScopeChange,
  items,
  freshId,
  isPending,
  isError,
  isSuccess,
  hasNextPage,
  isFetchingNextPage,
  onRetry,
  onLoadMore,
}: Props) {
  const t = useTranslations("announcements.history");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const nothingYet = scope === "all" && isSuccess && items.length === 0;

  return (
    <section aria-labelledby="h-hist" className="grid gap-3.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <h3 id="h-hist" className="me-auto text-[17px] font-extrabold">
          {t("heading")}
        </h3>
        {!nothingYet && (
          <Segmented
            value={scope}
            onValueChange={(v) => v && onScopeChange(v as AnnouncementScope)}
            aria-label={t("filterLabel")}
          >
            <SegmentedItem value="all">{t("filterAll")}</SegmentedItem>
            <SegmentedItem value="academy">{t("filterAcademy")}</SegmentedItem>
            <SegmentedItem value="course">{t("filterCourse")}</SegmentedItem>
          </Segmented>
        )}
      </div>

      {isError ? (
        <Alert variant="danger">
          <AlertTitle>{t("loadErrorTitle")}</AlertTitle>
          <AlertDescription>
            <Button variant="light" size="sm" onClick={onRetry}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : isPending ? (
        <div className="grid gap-3.5">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="grid gap-2.5 px-[18px] py-4">
              <div className="flex items-center gap-2">
                <Skeleton className="size-[26px] rounded-full" />
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
            </Card>
          ))}
        </div>
      ) : nothingYet ? (
        <Card className="grid justify-items-center gap-2 px-3 py-8 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-sun-tint text-ink">
            <Megaphone aria-hidden className="size-[26px]" />
          </span>
          <b className="font-display text-lg">{t("emptyTitle")}</b>
          <p className="max-w-[40ch] text-sm text-ink-2">{t("emptyBody")}</p>
        </Card>
      ) : items.length === 0 ? (
        <p className="p-2 text-sm text-ink-2">{t("noMatch")}</p>
      ) : (
        <div className="grid gap-3.5">
          {items.map((item) => {
            const author = item.authorName?.trim() || "?";
            const fresh = freshId === item.id;
            return (
              <Card
                key={item.id}
                className={cn(
                  "grid gap-2 px-[18px] py-4",
                  fresh && "animate-enter shadow-[inset_0_0_0_2px_var(--ink),var(--shadow)]",
                )}
              >
                <article className="grid gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-ink-2">
                    <Avatar
                      kind={item.authorRole ?? undefined}
                      initial={author[0] ?? "?"}
                      className="size-[26px] border-[1.5px] text-xs"
                    />
                    <span>{author}</span>
                    <span aria-hidden>·</span>
                    <time dateTime={item.publishedAt}>{formatPublishedAt(item.publishedAt, now, format)}</time>
                    <Badge
                      variant={item.courseId ? "info" : "warn"}
                      className="min-h-[22px] text-[11.5px] before:hidden"
                    >
                      {item.courseId ? (item.courseTitle ?? t("filterCourse")) : t("wholeAcademyChip")}
                    </Badge>
                  </div>
                  <h4 className="m-0 font-body text-[16.5px] font-bold text-ink">{item.title}</h4>
                  <p className="text-[14.5px] leading-[1.7] whitespace-pre-wrap text-ink-2 [overflow-wrap:anywhere]">
                    {item.body}
                  </p>
                  {typeof item.recipientCount === "number" && (
                    <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#22694F] tabular-nums">
                      <CheckCheck aria-hidden className="size-[15px] shrink-0" />
                      {t("reached", { count: item.recipientCount })}
                    </span>
                  )}
                </article>
              </Card>
            );
          })}
          {hasNextPage && (
            <div className="flex justify-center">
              <Button variant="light" size="sm" busy={isFetchingNextPage} onClick={onLoadMore}>
                {t("showOlder")}
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
