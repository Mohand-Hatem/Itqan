"use client";

import { useState } from "react";
import Link from "next/link";
import type { NotificationItemDto } from "@itqan/shared";
import { AlertCircle, Bell, CheckCheck } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  groupKeyOf,
  notificationHref,
  useMarkNotificationsRead,
  useStudentNotifications,
  type NoteGroupKey,
} from "@/lib/notifications";

const GROUP_ORDER: readonly NoteGroupKey[] = ["today", "yesterday", "week", "older"];

export function NotificationsInbox() {
  const t = useTranslations("notifications");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const [unreadOnly, setUnreadOnly] = useState(false);

  const query = useStudentNotifications(unreadOnly);
  const markRead = useMarkNotificationsRead();

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const unreadCount = query.data?.pages[0]?.unreadCount ?? 0;

  const grouped = new Map<NoteGroupKey, NotificationItemDto[]>();
  for (const item of items) {
    const key = groupKeyOf(item.createdAt);
    const list = grouped.get(key) ?? [];
    list.push(item);
    grouped.set(key, list);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-[26px] font-bold text-primary sm:text-[30px]">{t("title")}</h1>
          <p className="text-[15px] text-muted-foreground">{t("subtitle")}</p>
        </div>
        {unreadCount > 0 ? (
          <Button
            variant="outline"
            size="sm"
            busy={markRead.isPending}
            onClick={() => markRead.mutate(undefined)}
          >
            <CheckCheck className="size-4" aria-hidden="true" />
            <span>{t("markAllRead")}</span>
          </Button>
        ) : null}
      </div>

      {/* Filter pills */}
      <div className="inline-flex rounded-lg border border-border bg-surface p-1">
        <button
          type="button"
          onClick={() => setUnreadOnly(false)}
          className={
            !unreadOnly
              ? "min-h-[40px] cursor-pointer rounded-md bg-primary px-4 text-[14px] font-semibold text-on-primary"
              : "min-h-[40px] cursor-pointer rounded-md px-4 text-[14px] font-medium text-muted-foreground hover:text-foreground"
          }
        >
          {t("filterAll")}
        </button>
        <button
          type="button"
          onClick={() => setUnreadOnly(true)}
          className={
            unreadOnly
              ? "inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-[14px] font-semibold text-on-primary"
              : "inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md px-4 text-[14px] font-medium text-muted-foreground hover:text-foreground"
          }
        >
          <span>{t("filterUnread")}</span>
          {unreadCount > 0 ? (
            <span className="rounded-full bg-accent px-2 py-0.5 font-code text-[12px] font-bold text-on-accent nums">
              {format.number(unreadCount)}
            </span>
          ) : null}
        </button>
      </div>

      {query.isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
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
              <Bell className="size-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-[19px] font-semibold text-foreground">
              {unreadOnly ? t("emptyUnreadTitle") : t("emptyAllTitle")}
            </h2>
            <p className="max-w-md text-[14.5px] text-muted-foreground">
              {unreadOnly ? t("emptyUnreadBody") : t("emptyAllBody")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {GROUP_ORDER.map((groupKey) => {
            const list = grouped.get(groupKey);
            if (!list || list.length === 0) return null;
            return (
              <section key={groupKey} className="space-y-2.5">
                <h2 className="font-display text-[15px] font-semibold text-muted-foreground">
                  {t(`groups.${groupKey}`)}
                </h2>
                <Card>
                  <div className="divide-y divide-border">
                    {list.map((note) => {
                      const isUnread = !note.readAt;
                      return (
                        <Link
                          key={note.id}
                          href={notificationHref(note)}
                          onClick={() => {
                            if (isUnread) markRead.mutate([note.id]);
                          }}
                          className={
                            isUnread
                              ? "block bg-warning-bg/40 p-5 transition-colors hover:bg-surface-low"
                              : "block p-5 transition-colors hover:bg-surface-low"
                          }
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-display text-[16px] font-semibold text-foreground">
                              <bdi>{note.title}</bdi>
                            </p>
                            <div className="flex items-center gap-2">
                              {isUnread ? <Badge variant="accent">{t("unreadBadge")}</Badge> : null}
                              <span className="text-[13px] text-muted-foreground">
                                {format.relativeTime(new Date(note.createdAt))}
                              </span>
                            </div>
                          </div>
                          {note.body ? (
                            <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted-foreground">
                              <bdi>{note.body}</bdi>
                            </p>
                          ) : null}
                        </Link>
                      );
                    })}
                  </div>
                </Card>
              </section>
            );
          })}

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
