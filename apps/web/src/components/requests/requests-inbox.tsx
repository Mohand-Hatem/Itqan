"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useShellData } from "@/components/shell/shell-context";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import { FilterTrigger, FindBox, useDebounced } from "@/components/ui/filter";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, fetchApi } from "@/lib/browser-api";
import {
  type Filters,
  listPath,
  type RequestItem,
  type RequestType,
  useDecide,
  useOpenCount,
  useRequestList,
  type Verdict,
} from "@/lib/requests";
import { cn } from "@/lib/utils";
import { type DetailBanner, RequestDetail } from "./request-detail";
import { TYPE, TypeChip, useAgo } from "./request-parts";

const TYPES: RequestType[] = ["device_change", "sign_out_other", "general"];
const STATUS_AFTER: Record<Verdict, RequestItem["status"]> = { approve: "approved", reject: "rejected", close: "closed" };
const reasonOf = (e: unknown) => (e instanceof ApiError ? (e.body as { reason?: string } | null)?.reason : undefined);

/** requests.html: the staff inbox of device, sign-out and general requests (steps 5.8b, 9.8b). */
export function RequestsInbox() {
  const t = useTranslations("requests");
  const me = useShellData();
  const ago = useAgo();

  const [status, setStatus] = useState<Filters["status"]>("open");
  const [type, setType] = useState<Filters["type"]>("all");
  const [typed, setTyped] = useState("");
  const q = useDebounced(typed);

  const list = useRequestList({ status, type, q });
  const openCount = useOpenCount();
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  // The request in the detail panel. After a decision it stays shown with its outcome, even once the
  // list (e.g. "Open") no longer has it; picking another request lets it go.
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [held, setHeld] = useState<{ item: RequestItem; banner: DetailBanner } | null>(null);
  const current = held && held.item.id === currentId ? held.item : (items.find((i) => i.id === currentId) ?? items[0] ?? null);
  const banner = held && held.item.id === current?.id ? held.banner : null;
  const pick = (id: string) => {
    setCurrentId(id);
    setHeld(null);
    if (window.matchMedia("(max-width: 1100px)").matches) detailRef.current?.scrollIntoView({ behavior: "smooth" });
  };
  const detailRef = useRef<HTMLElement>(null);

  const decide = useDecide();
  const [busy, setBusy] = useState<Verdict | null>(null);
  const onDecide = (verdict: Verdict, response?: string) => {
    if (!current) return;
    const item = current;
    setBusy(verdict);
    decide.mutate(
      { id: item.id, verdict, response },
      {
        onSuccess: () => {
          setCurrentId(item.id);
          setHeld({
            item: {
              ...item,
              status: STATUS_AFTER[verdict],
              response: response ?? null,
              decidedAt: new Date().toISOString(),
              decidedBy: me ? { name: me.person.name } : null,
            },
            banner: null,
          });
          toast(t(`toast.${verdict === "close" ? (response ? "replied" : "closed") : `${verdict}d`}`), { icon: <Check /> });
        },
        onError: async (e) => {
          const reason = reasonOf(e);
          if (reason === "REQUEST_NOT_OPEN") {
            // Someone else decided it: show who and when (the "Open" list no longer has it).
            const all = await fetchApi<{ items: RequestItem[] }>(
              listPath({ status: "all", type: item.type, q: item.student.email }),
            ).catch(() => null);
            const now = all?.items.find((i) => i.id === item.id);
            setCurrentId(item.id);
            if (now) setHeld({ item: now, banner: "conflict" });
          } else if (reason === "REQUEST_STALE") {
            setCurrentId(item.id);
            setHeld({ item, banner: "stale" });
          } else if (!(e instanceof ApiError && (e.status === 401 || e.status === 403))) {
            toast(t("toast.failed"));
          }
        },
        onSettled: () => setBusy(null),
      },
    );
  };

  const nothingOpen =
    status === "open" && type === "all" && !q && list.isSuccess && items.length === 0 && !held;

  return (
    <>
      <div className="mt-[26px] mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold max-tablet:text-[19px]">{t("title")}</h2>
          <p className="text-sm text-ink-2">{t("lead")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <FindBox
            label={t("find")}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={t("findPlaceholder")}
            maxLength={100}
            className="max-[680px]:w-auto max-[680px]:flex-1"
          />
          <Segmented value={status} onValueChange={(v) => setStatus(v as Filters["status"])} aria-label={t("status.label")}>
            <SegmentedItem value="open">
              {t("status.open")}
              {openCount !== undefined && <span className="tabular-nums">{t("status.openCount", { count: openCount })}</span>}
            </SegmentedItem>
            <SegmentedItem value="done">{t("status.done")}</SegmentedItem>
            <SegmentedItem value="all">{t("status.all")}</SegmentedItem>
          </Segmented>
          <DropdownMenu>
            <FilterTrigger label={t("type.key")} value={t(`type.${type}`)} set={type !== "all"} />
            <DropdownMenuContent aria-label={t("type.label")}>
              <DropdownMenuRadioGroup value={type} onValueChange={(v) => setType(v as Filters["type"])}>
                <DropdownMenuRadioItem value="all">{t("type.all")}</DropdownMenuRadioItem>
                {TYPES.map((k) => {
                  const Icon = TYPE[k].icon;
                  return (
                    <DropdownMenuRadioItem key={k} value={k}>
                      <Icon aria-hidden />
                      {t(`type.${k}`)}
                    </DropdownMenuRadioItem>
                  );
                })}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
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
      ) : nothingOpen ? (
        <Card className="grid justify-items-center gap-2.5 px-3 py-12 text-center">
          <span className="grid size-15 place-items-center rounded-full bg-mint-tint text-[#22694F]">
            <Check aria-hidden className="size-7" />
          </span>
          <b className="font-display text-xl">{t("empty.title")}</b>
          <p className="max-w-[46ch] text-[14.5px] text-ink-2">{t("empty.body")}</p>
        </Card>
      ) : (
        <div className="grid grid-cols-[minmax(300px,400px)_minmax(0,1fr)] items-start gap-[18px] max-[1100px]:grid-cols-[minmax(0,1fr)]">
          <nav
            aria-label={t("listLabel")}
            className="sticky top-4 grid rounded-card bg-paper shadow-card max-h-[calc(100dvh-230px)] gap-0.5 overflow-y-auto p-2 max-[1100px]:static max-[1100px]:max-h-[420px]"
          >
            {list.isPending ? (
              [0, 1, 2, 3].map((i) => <Skeleton key={i} className="m-1 h-16 rounded-[14px]" />)
            ) : items.length === 0 ? (
              <p className="p-[18px] text-ink-2">{t("noMatch")}</p>
            ) : (
              items.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => pick(r.id)}
                  aria-current={r.id === current?.id}
                  className="grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 rounded-[14px] p-3 text-start text-ink hover:bg-[#FFF8E8] focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-blue aria-[current=true]:bg-sun-tint"
                >
                  <Avatar kind="student" initial={r.student.name.slice(0, 1)} className="row-span-2 size-10" />
                  <b className={cn("truncate text-[14.5px]", r.status === "open" ? "font-bold" : "font-semibold")}>{r.student.name}</b>
                  <time dateTime={r.createdAt} className="text-xs whitespace-nowrap text-ink-2">
                    {ago(r.createdAt)}
                  </time>
                  <span className="col-[2/-1] flex min-w-0 items-center gap-2 text-[13px] text-ink-2">
                    <TypeChip type={r.type} dot={false} />
                    <span dir="auto" className="truncate">{r.message ?? t("noMessage")}</span>
                  </span>
                </button>
              ))
            )}
            {list.hasNextPage && (
              <Button variant="light" size="sm" className="m-1" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
                {t("more")}
              </Button>
            )}
          </nav>
          <Card ref={detailRef} aria-live="polite" aria-label={t("detailLabel")} className="grid min-w-0 gap-[18px]">
            {list.isPending ? (
              <Skeleton className="h-56" />
            ) : current ? (
              <RequestDetail key={current.id} item={current} banner={banner} busy={busy} onDecide={onDecide} />
            ) : (
              <p className="text-ink-2">{t("pick")}</p>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
