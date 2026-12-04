"use client";

import { Bell, ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { groupByDay, noteView, useLatestNotes, useMarkRead } from "@/lib/notifications";
import { cn } from "@/lib/utils";
import { NoteIcon, useNoteText, useWhen } from "./note-parts";

// dash.js `.bell-dd` / dash.css `.bell-menu` (docs/11-design.md §5): the latest four, "Mark all as
// read" and "See all". Under 560px it spans the screen, 12px from each side.
export function BellMenu() {
  const t = useTranslations();
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const latest = useLatestNotes();
  const markRead = useMarkRead();
  const text = useNoteText();
  const when = useWhen();
  const [open, setOpen] = useState(false);
  const unread = latest.data?.unreadCount ?? 0;
  const items = groupByDay(latest.data?.items ?? [], now).flatMap((g) => g.items.map((n) => ({ n, day: g.day })));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={unread ? t("shell.notificationsUnread", { count: unread }) : t("shell.notifications")}
        className={cn(buttonVariants({ variant: "round" }), "max-tablet:size-11")}
      >
        <Bell aria-hidden />
        {unread ? (
          <span
            aria-hidden
            className="absolute -end-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full border-[2.5px] border-cream bg-coral-strong px-1.5 text-[12.5px] leading-none font-bold text-white tabular-nums shadow-[0_3px_8px_-2px_rgba(150,40,10,.5)]"
          >
            {format.number(unread)}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent aria-label={t("notifications.bell.label")} collisionPadding={12} className="max-[560px]:w-[calc(100vw-24px)] max-[560px]:max-w-none">
        <div className="flex items-center justify-between gap-2.5 px-2.5 pt-2 pb-2.5">
          <b className="font-display text-[17px]">{t("notifications.title")}</b>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => markRead.mutate(undefined)}
              className="px-1 py-1.5 text-[13.5px] font-semibold text-blue underline underline-offset-4"
            >
              {t("notifications.bell.readAll")}
            </button>
          )}
        </div>
        {items.length === 0 && latest.isSuccess && <p className="px-2.5 pb-2 text-sm text-ink-2">{t("notifications.bell.nothing")}</p>}
        <ul className="grid">
          {items.map(({ n, day }) => {
            const v = noteView(n);
            const { title } = text(n, v);
            const isUnread = !n.readAt;
            return (
              <li key={n.id}>
                <Link
                  href={v.href ?? "/notifications"}
                  onClick={() => {
                    if (isUnread) markRead.mutate([n.id]);
                    setOpen(false);
                  }}
                  className="flex items-start gap-3 rounded-xl p-2.5 text-ink no-underline outline-none hover:bg-sun-tint focus-visible:bg-sun-tint focus-visible:shadow-[inset_0_0_0_2px_var(--ink)]"
                >
                  <NoteIcon kind={v.kind} className="size-[38px] rounded-[11px] [&_svg]:size-[18px]" />
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <b className={cn("text-sm leading-[1.45]", isUnread ? "font-bold" : "font-medium")}>{title}</b>
                    <small className="text-[12.5px] text-ink-2">{when(n, day, now)}</small>
                  </span>
                  <span aria-hidden className={cn("mt-2 size-[9px] flex-none rounded-full bg-coral-strong", !isUnread && "invisible")} />
                  {isUnread && <span className="sr-only">{t("notifications.unread")}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
        <Separator className="my-1.5" />
        <Link
          href="/notifications"
          onClick={() => setOpen(false)}
          className="flex min-h-11 items-center justify-center gap-2.5 rounded-[10px] text-[14.5px] font-semibold text-ink no-underline outline-none hover:bg-sun-tint focus-visible:bg-sun-tint"
        >
          <Bell aria-hidden className="size-[18px]" />
          {t("notifications.bell.seeAll")}
          <ChevronLeft aria-hidden className="size-[18px] text-ink-2 ltr:-scale-x-100" />
        </Link>
      </PopoverContent>
    </Popover>
  );
}
