"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import {
  notificationHref,
  useBellNotifications,
  useMarkNotificationsRead,
} from "@/lib/notifications";

export function BellMenu() {
  const t = useTranslations("studentShell");
  const format = useFormatter();
  const [open, setOpen] = useState(false);
  const bell = useBellNotifications();
  const markRead = useMarkNotificationsRead();

  const unread = bell.data?.unreadCount ?? 0;
  const items = bell.data?.items ?? [];

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={unread > 0 ? t("bellUnreadLabel", { count: format.number(unread) }) : t("bellLabel")}
          className="relative inline-flex size-11 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-foreground transition-colors hover:bg-surface-low"
        >
          <Bell className="size-5" aria-hidden="true" />
          {unread > 0 ? (
            <span
              aria-hidden="true"
              className="absolute -top-1 -end-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1 font-code text-[11px] font-bold text-white nums"
            >
              {unread > 99 ? "99+" : format.number(unread)}
            </span>
          ) : null}
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 w-[min(360px,calc(100vw-24px))] rounded-xl border border-border bg-surface shadow-lg outline-none"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <span className="font-display text-[15px] font-semibold text-primary">{t("bellLabel")}</span>
            {unread > 0 ? (
              <button
                type="button"
                disabled={markRead.isPending}
                onClick={() => markRead.mutate(undefined)}
                className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium text-primary hover:underline underline-offset-4 disabled:opacity-50"
              >
                <CheckCheck className="size-3.5" aria-hidden="true" />
                <span>{t("markAllRead")}</span>
              </button>
            ) : null}
          </div>

          <div className="max-h-[340px] divide-y divide-border overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-[14px] text-muted-foreground">{t("noNotifications")}</p>
            ) : (
              items.map((note) => {
                const isUnread = !note.readAt;
                return (
                  <Link
                    key={note.id}
                    href={notificationHref(note)}
                    onClick={() => {
                      if (isUnread) markRead.mutate([note.id]);
                      setOpen(false);
                    }}
                    className={
                      isUnread
                        ? "block bg-warning-bg/45 px-4 py-3 transition-colors hover:bg-surface-low"
                        : "block px-4 py-3 transition-colors hover:bg-surface-low"
                    }
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-[14px] font-semibold text-foreground">
                        <bdi>{note.title}</bdi>
                      </p>
                      {isUnread ? (
                        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                      ) : null}
                    </div>
                    {note.body ? (
                      <p className="mt-0.5 line-clamp-2 text-[13.5px] text-muted-foreground">
                        <bdi>{note.body}</bdi>
                      </p>
                    ) : null}
                    <p className="mt-1 text-[12px] text-muted-foreground/80">
                      {format.relativeTime(new Date(note.createdAt))}
                    </p>
                  </Link>
                );
              })
            )}
          </div>

          <div className="border-t border-border p-2.5">
            <Button asChild variant="ghost" size="sm" className="w-full" onClick={() => setOpen(false)}>
              <Link href="/learn/notifications">{t("seeAllNotifications")}</Link>
            </Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
