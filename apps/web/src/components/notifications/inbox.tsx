"use client";

import { Check, CheckCheck } from "lucide-react";
import Link from "next/link";
import { useNow, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/browser-api";
import { type Day, type Note, groupByDay, noteView, useLatestNotes, useMarkRead, useNotes } from "@/lib/notifications";
import { useDecide, useRequestList } from "@/lib/requests";
import { cn } from "@/lib/utils";
import { NoteIcon, useNoteText, useWhen } from "./note-parts";

// notifications.html, the "Notifications" view (step 9.3). The activity log tab comes with 9.10b.

const OPEN_REQUESTS = { status: "open", type: "all", q: "" } as const;
const act = "min-h-[38px] rounded-xl px-3 text-sm shadow-[0_2px_0_var(--ink)]"; // `.nt .act .btn`

export function NotificationsInbox() {
  const t = useTranslations("notifications");
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const list = useNotes(filter === "unread");
  const latest = useLatestNotes();
  const markRead = useMarkRead();
  const now = useNow({ updateInterval: 60_000 });
  const [openedAt] = useState(() => Date.now()); // notes newer than the page arrived live
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const unread = list.data?.pages[0]?.unreadCount ?? latest.data?.unreadCount ?? 0;
  const nothingYet = filter === "all" && list.isSuccess && items.length === 0;

  return (
    <section aria-labelledby="t-in" className="max-w-[920px]">
      <div className="mt-[26px] mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="t-in" className="text-2xl font-extrabold max-tablet:text-[19px]">
            {t("title")}
          </h2>
          <p className="inline-flex items-center gap-2 text-[13px] text-[#22694F] before:size-2 before:rounded-full before:bg-mint">{t("live")}</p>
        </div>
        {!nothingYet && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Segmented value={filter} onValueChange={(v) => v && setFilter(v as "all" | "unread")} aria-label={t("filter.label")}>
              <SegmentedItem value="all">{t("filter.all")}</SegmentedItem>
              <SegmentedItem value="unread">
                {t("filter.unread")} <span className="tabular-nums">{t("filter.unreadCount", { count: unread })}</span>
              </SegmentedItem>
            </Segmented>
            <Button
              variant="light"
              className="min-h-11 px-4 text-[15.5px]"
              disabled={unread === 0}
              busy={markRead.isPending && markRead.variables === undefined}
              onClick={() => markRead.mutate(undefined, { onSuccess: () => toast(t("allRead"), { icon: <Check /> }) })}
            >
              <CheckCheck aria-hidden />
              {t("readAll")}
            </Button>
          </div>
        )}
      </div>

      {list.isError ? (
        <Alert variant="danger">
          <AlertTitle>{t("loadError.title")}</AlertTitle>
          <AlertDescription>
            <Button variant="light" size="sm" onClick={() => void list.refetch()}>
              {t("loadError.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : list.isPending ? (
        <Card className="grid gap-2 p-2.5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[76px] rounded-[14px]" />
          ))}
        </Card>
      ) : nothingYet ? (
        <Card className="grid justify-items-center gap-2.5 px-3 py-11 text-center">
          <span className="grid size-15 place-items-center rounded-full bg-mint-tint text-[#22694F]">
            <CheckCheck aria-hidden className="size-7" />
          </span>
          <b className="font-display text-xl">{t("empty.title")}</b>
          <p className="max-w-[46ch] text-[14.5px] text-ink-2">{t("empty.body")}</p>
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-7 text-center text-ink-2">{t("noUnread")}</Card>
      ) : (
        <div className="grid gap-[18px]">
          {groupByDay(items, now).map((g) => (
            <Card key={g.day} aria-labelledby={`d-${g.day}`} className="grid gap-1 p-2.5">
              <h3 id={`d-${g.day}`} className="px-2.5 pt-1.5 pb-1 font-body text-[13.5px] font-semibold text-ink-2">
                {t(`days.${g.day}`)}
              </h3>
              {g.items.map((n) => (
                <NoteRow key={n.id} n={n} day={g.day} now={now} fresh={!n.readAt && Date.parse(n.createdAt) > openedAt} />
              ))}
            </Card>
          ))}
          {list.hasNextPage && (
            <div className="flex justify-center">
              <Button variant="light" size="sm" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
                {t("showOlder")}
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** `.nt`: the whole row marks it read; its links and buttons sit above that. */
function NoteRow({ n, day, now, fresh }: { n: Note; day: Day; now: Date; fresh: boolean }) {
  const t = useTranslations("notifications");
  const tr = useTranslations("requests.toast");
  const markRead = useMarkRead();
  const text = useNoteText();
  const when = useWhen();
  const v = noteView(n);
  const { title, body } = text(n, v);
  const unread = !n.readAt;

  // Approve and Reject only while the request is still open (the /requests page's own list).
  const open = useRequestList(OPEN_REQUESTS);
  const isOpen = !!v.requestId && !!open.data?.pages.some((p) => p.items.some((r) => r.id === v.requestId));
  const decide = useDecide();
  const [decided, setDecided] = useState<"approved" | "rejected" | null>(null);
  const onDecide = (verdict: "approve" | "reject") =>
    decide.mutate(
      { id: v.requestId!, verdict },
      {
        onSuccess: () => {
          setDecided(verdict === "approve" ? "approved" : "rejected");
          toast(tr(verdict === "approve" ? "approved" : "rejected"), { icon: <Check /> });
        },
        onError: (e) => {
          const reason = e instanceof ApiError ? (e.body as { reason?: string } | null)?.reason : undefined;
          if (reason === "REQUEST_NOT_OPEN") toast(t("toast.taken"));
          else if (reason === "REQUEST_STALE") toast(t("toast.stale"));
          else if (!(e instanceof ApiError && (e.status === 401 || e.status === 403))) toast(tr("failed"));
        },
        onSettled: () => unread && markRead.mutate([n.id]),
      },
    );

  return (
    <article
      className={cn(
        "relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3.5 rounded-[14px] px-3 py-3.5 transition-colors duration-150 max-[680px]:grid-cols-[auto_minmax(0,1fr)]",
        unread ? "bg-[#FFFBF0] hover:bg-sun-tint" : "hover:bg-[#FFF8E8]",
        fresh && "shadow-[inset_0_0_0_2px_var(--ink)] animate-in fade-in-0 slide-in-from-top-2.5 duration-500 ease-brand motion-reduce:animate-none",
      )}
    >
      <NoteIcon kind={v.kind} className="size-[42px] rounded-xl [&_svg]:size-5" />
      <div>
        <b className={cn("block text-[15px] leading-[1.45]", unread ? "font-bold" : "font-semibold")}>{title}</b>
        {(decided || body) && (
          <p className="mt-0.5 text-start text-sm text-ink-2">
            {decided ? t(`note.decided.${decided}`) : body}
          </p>
        )}
        {!decided && v.href && (
          <div className="relative z-[1] mt-2.5 flex flex-wrap gap-2">
            {isOpen && (
              <>
                <Button className={act} busy={decide.isPending && decide.variables?.verdict === "approve"} disabled={decide.isPending} onClick={() => onDecide("approve")}>
                  {t("note.approve")}
                </Button>
                <Button variant="light" className={act} busy={decide.isPending && decide.variables?.verdict === "reject"} disabled={decide.isPending} onClick={() => onDecide("reject")}>
                  {t("note.reject")}
                </Button>
              </>
            )}
            <Link
              href={v.href}
              onClick={() => unread && markRead.mutate([n.id])}
              className={cn(buttonVariants({ variant: isOpen ? "light" : "primary", size: "sm" }), act)}
            >
              {t(`note.link.${v.link}`)}
            </Link>
          </div>
        )}
      </div>
      <span className="grid justify-items-end gap-2 text-[12.5px] whitespace-nowrap text-ink-2 max-[680px]:col-start-2 max-[680px]:flex max-[680px]:items-center max-[680px]:justify-start">
        <span>{when(n, day, now)}</span>
        <span aria-hidden className={cn("size-2.5 rounded-full bg-coral-strong", !unread && "invisible")} />
        {unread && <span className="sr-only">{t("unread")}</span>}
      </span>
      <button
        type="button"
        aria-label={unread ? t("markRead", { title }) : title}
        onClick={() => unread && markRead.mutate([n.id])}
        className="absolute inset-0 cursor-pointer rounded-[14px] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue"
      />
    </article>
  );
}
