"use client";

import {
  ChevronRight,
  ClipboardCheck,
  LibraryBig,
  Lock,
  LogIn,
  Settings,
  ShieldCheck,
  UsersRound,
  X,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Fragment, useMemo, useState } from "react";
import { useDeviceName } from "@/components/requests/request-parts";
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
import { FilterTrigger } from "@/components/ui/filter";
import { Skeleton } from "@/components/ui/skeleton";
import { useStaff } from "@/lib/assistants";
import {
  auditActionKey,
  type AuditAboutFilter,
  type AuditLogFilters,
  formatMetaEntries,
  isFailureAction,
  useAuditLogs,
} from "@/lib/audit-log";
import { cn } from "@/lib/utils";

const ABOUT_OPTIONS: { value: AuditAboutFilter; icon?: typeof LibraryBig }[] = [
  { value: "all" },
  { value: "content", icon: LibraryBig },
  { value: "quiz", icon: ClipboardCheck },
  { value: "people", icon: UsersRound },
  { value: "access", icon: Lock },
  { value: "settings", icon: Settings },
];

const initialOf = (name: string) => name.trim().charAt(0) || "?";

/** notifications.html Activity log tab (step 9.10b, teacher only). */
export function ActivityLogPanel({ enabled }: { enabled: boolean }) {
  const t = useTranslations("notifications.log");
  const format = useFormatter();
  const deviceName = useDeviceName();

  const [who, setWho] = useState<string>("all");
  const [about, setAbout] = useState<AuditAboutFilter>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const filters: AuditLogFilters = { who, about, from, to };
  const staffQuery = useStaff();
  const list = useAuditLogs(filters, enabled);

  const staffPeople = useMemo(() => {
    const teachers = staffQuery.data?.pages[0]?.teachers ?? [];
    const assistants = staffQuery.data?.pages.flatMap((p) => p.items) ?? [];
    const byUserId = new Map<string, { userId: string; name: string }>();
    for (const m of [...teachers, ...assistants]) {
      if (!byUserId.has(m.userId)) byUserId.set(m.userId, { userId: m.userId, name: m.name });
    }
    return Array.from(byUserId.values());
  }, [staffQuery.data]);

  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const hasFilters = who !== "all" || about !== "all" || from !== "" || to !== "";

  const whoLabel =
    who === "all"
      ? t("filters.everyone")
      : who === "signin"
        ? t("filters.signin")
        : (staffPeople.find((p) => p.userId === who)?.name ?? t("filters.everyone"));

  const toggleRow = (id: string) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <section aria-labelledby="t-log">
      <div className="mt-[26px] mb-4">
        <h2 id="t-log" className="text-2xl font-extrabold max-tablet:text-[19px]">
          {t("title")}
        </h2>
        <p className="mt-1 text-[15px] text-ink-2">{t("subtitle")}</p>
      </div>

      {/* Immutability / redaction notice */}
      <div className="mb-3.5 flex items-center gap-2.5 rounded-[14px] bg-[#F3EBDA] px-4 py-3 text-[13.5px]">
        <Lock aria-hidden className="size-[18px] shrink-0" />
        <span>{t("immutabilityNote")}</span>
      </div>

      <Card>
        {/* Filter bar: Who, About, From, To */}
        <div className="mb-3.5 flex flex-wrap items-end gap-2.5">
          <DropdownMenu>
            <FilterTrigger label={t("filters.whoLabel")} value={whoLabel} set={who !== "all"} />
            <DropdownMenuContent
              align="start"
              aria-label={t("filters.whoAria")}
              className="max-h-72 overflow-y-auto"
            >
              <DropdownMenuRadioGroup value={who} onValueChange={setWho}>
                <DropdownMenuRadioItem value="all">{t("filters.everyone")}</DropdownMenuRadioItem>
                {staffPeople.map((person) => (
                  <DropdownMenuRadioItem key={person.userId} value={person.userId}>
                    {person.name}
                  </DropdownMenuRadioItem>
                ))}
                <DropdownMenuRadioItem value="signin">{t("filters.signin")}</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <FilterTrigger
              label={t("filters.aboutLabel")}
              value={t(`filters.about.${about}`)}
              set={about !== "all"}
            />
            <DropdownMenuContent align="start" aria-label={t("filters.aboutAria")}>
              <DropdownMenuRadioGroup
                value={about}
                onValueChange={(v) => setAbout(v as AuditAboutFilter)}
              >
                {ABOUT_OPTIONS.map(({ value, icon: Icon }) => (
                  <DropdownMenuRadioItem key={value} value={value}>
                    {Icon && <Icon aria-hidden className="size-4 shrink-0 text-ink-2" />}
                    <span>{t(`filters.about.${value}`)}</span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <label className="grid gap-1 text-[12.5px] text-ink-2 max-[680px]:flex-[1_1_140px]">
            <span>{t("filters.from")}</span>
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
              className="min-h-[42px] w-[170px] rounded-xl border-2 border-line bg-paper px-3 text-sm text-ink outline-none transition-colors hover:border-[#d9c69a] focus:border-ink focus:bg-white focus:shadow-[0_0_0_4px_var(--sun-tint)] max-[680px]:w-full"
            />
          </label>

          <label className="grid gap-1 text-[12.5px] text-ink-2 max-[680px]:flex-[1_1_140px]">
            <span>{t("filters.to")}</span>
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
              className="min-h-[42px] w-[170px] rounded-xl border-2 border-line bg-paper px-3 text-sm text-ink outline-none transition-colors hover:border-[#d9c69a] focus:border-ink focus:bg-white focus:shadow-[0_0_0_4px_var(--sun-tint)] max-[680px]:w-full"
            />
          </label>

          {(from !== "" || to !== "") && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setFrom("");
                setTo("");
              }}
              className="min-h-[42px] px-2.5 text-sm no-underline"
            >
              <X aria-hidden className="size-4" />
              {t("filters.clearDates")}
            </Button>
          )}
        </div>

        {list.isError ? (
          <Alert variant="danger">
            <AlertTitle>{t("loadErrorTitle")}</AlertTitle>
            <AlertDescription className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span>{t("loadErrorBody")}</span>
              <Button type="button" variant="light" size="sm" onClick={() => void list.refetch()}>
                {t("retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : list.isPending ? (
          <div className="grid gap-2.5 pt-1" aria-label={t("loading")}>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="grid grid-cols-[120px_160px_1fr_36px] items-center gap-3 py-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-7 w-32 rounded-full" />
                <Skeleton className="h-5 w-64" />
                <Skeleton className="size-8 rounded-lg" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="grid justify-items-center gap-2.5 px-3 py-11 text-center">
            <span className="grid size-[60px] place-items-center rounded-full bg-mint-tint text-[#22694F]">
              <ShieldCheck aria-hidden className="size-7" />
            </span>
            <b className="font-display text-xl">
              {hasFilters ? t("empty.noMatchTitle") : t("empty.title")}
            </b>
            <p className="max-w-[46ch] text-[14.5px] text-ink-2">
              {hasFilters ? t("empty.noMatchBody") : t("empty.body")}
            </p>
            {hasFilters && (
              <Button
                type="button"
                variant="light"
                size="sm"
                onClick={() => {
                  setWho("all");
                  setAbout("all");
                  setFrom("");
                  setTo("");
                }}
              >
                {t("filters.resetAll")}
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-[14.5px]">
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="border-b-2 border-line px-2.5 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2"
                    >
                      {t("cols.when")}
                    </th>
                    <th
                      scope="col"
                      className="border-b-2 border-line px-2.5 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2"
                    >
                      {t("cols.who")}
                    </th>
                    <th
                      scope="col"
                      className="border-b-2 border-line px-2.5 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2"
                    >
                      {t("cols.what")}
                    </th>
                    <th scope="col" className="w-12 border-b-2 border-line px-2.5 pb-2.5">
                      <span className="sr-only">{t("cols.details")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => {
                    const isOpen = Boolean(expanded[row.id]);
                    const isFail = isFailureAction(row.action);
                    const isSignIn = row.action.startsWith("auth.");
                    const actionKey = auditActionKey(row.action);
                    const metaEntries = formatMetaEntries(row.meta);
                    const uaLabel = row.userAgent ? deviceName(row.userAgent) : null;
                    const ipBrowser =
                      row.ip && uaLabel
                        ? `${row.ip} · ${uaLabel}`
                        : (row.ip ?? uaLabel ?? null);

                    return (
                      <Fragment key={row.id}>
                        <tr
                          className={cn(
                            "border-b border-line transition-colors",
                            isFail ? "bg-[#FFF4F0] hover:bg-[#FFEAE2]" : "hover:bg-[#FFF8E8]",
                          )}
                        >
                          <td className="px-2.5 py-3 align-top text-[13.5px] whitespace-nowrap text-ink-2 tabular-nums">
                            {format.dateTime(new Date(row.createdAt), {
                              day: "numeric",
                              month: "short",
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="px-2.5 py-3 align-top">
                            {row.actor ? (
                              <span className="flex items-center gap-2 whitespace-nowrap">
                                <Avatar
                                  kind={row.actorRole ?? undefined}
                                  initial={initialOf(row.actor.name)}
                                  aria-hidden
                                  className="size-[30px] text-[13px]"
                                />
                                <span>{row.actor.name}</span>
                              </span>
                            ) : (
                              <span className="flex items-center gap-2 whitespace-nowrap">
                                <span
                                  aria-hidden
                                  className="grid size-[30px] shrink-0 place-items-center rounded-full border-2 border-ink bg-[#F3EBDA] text-ink"
                                >
                                  <LogIn className="size-3.5" />
                                </span>
                                <span>{isSignIn ? t("actor.signin") : t("actor.system")}</span>
                              </span>
                            )}
                          </td>
                          <td className="px-2.5 py-3 align-top">
                            <b className={cn("font-medium", isFail && "font-semibold text-[#8E2A14]")}>
                              {t(`actions.${actionKey}`)}
                            </b>
                            <div>
                              <code
                                dir="ltr"
                                className="mt-1 inline-block rounded-[6px] bg-[#F3EBDA] px-2 py-0.5 text-xs text-ink-2"
                              >
                                {row.action}
                              </code>
                            </div>
                          </td>
                          <td className="px-2.5 py-3 align-top">
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              aria-controls={`audit-detail-${row.id}`}
                              aria-label={t("cols.details")}
                              onClick={() => toggleRow(row.id)}
                              className="grid size-9 cursor-pointer place-items-center rounded-[10px] border-0 bg-transparent text-ink-2 transition-colors hover:bg-sun-tint hover:text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue"
                            >
                              <ChevronRight
                                aria-hidden
                                className={cn(
                                  "size-[18px] transition-transform duration-200 ease-brand rtl:-scale-x-100",
                                  isOpen && "ltr:rotate-90 rtl:-rotate-90",
                                )}
                              />
                            </button>
                          </td>
                        </tr>

                        {isOpen && (
                          <tr id={`audit-detail-${row.id}`} className="border-b border-line">
                            <td colSpan={4} className="bg-[#FBF5E8] px-4 py-3">
                              <dl className="m-0 grid grid-cols-[140px_minmax(0,1fr)] gap-x-3.5 gap-y-1.5 text-[13.5px] max-[680px]:grid-cols-1">
                                {row.actor?.email && (
                                  <>
                                    <dt className="text-ink-2">{t("detail.actorEmail")}</dt>
                                    <dd className="m-0 break-words">
                                      <span dir="ltr" className="inline-block">
                                        {row.actor.email}
                                      </span>
                                    </dd>
                                  </>
                                )}
                                {row.targetType && (
                                  <>
                                    <dt className="text-ink-2">{t("detail.target")}</dt>
                                    <dd className="m-0 break-words">
                                      <span dir="ltr" className="inline-block">
                                        {row.targetId
                                          ? `${row.targetType} · ${row.targetId}`
                                          : row.targetType}
                                      </span>
                                    </dd>
                                  </>
                                )}
                                {metaEntries.map(({ key, value }) => (
                                  <Fragment key={key}>
                                    <dt className="text-ink-2">{key}</dt>
                                    <dd className="m-0 break-words">{value}</dd>
                                  </Fragment>
                                ))}
                                {ipBrowser && (
                                  <>
                                    <dt className="text-ink-2">{t("detail.ipBrowser")}</dt>
                                    <dd className="m-0 break-words">
                                      <span dir="ltr" className="inline-block">
                                        {ipBrowser}
                                      </span>
                                    </dd>
                                  </>
                                )}
                                {!row.actor?.email &&
                                  !row.targetType &&
                                  metaEntries.length === 0 &&
                                  !ipBrowser && (
                                    <>
                                      <dt className="text-ink-2">{t("detail.info")}</dt>
                                      <dd className="m-0 text-ink-2">{t("detail.none")}</dd>
                                    </>
                                  )}
                              </dl>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {list.hasNextPage && (
              <div className="mt-3.5 flex justify-center">
                <Button
                  type="button"
                  variant="light"
                  size="sm"
                  busy={list.isFetchingNextPage}
                  onClick={() => void list.fetchNextPage()}
                >
                  {t("showOlder")}
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </section>
  );
}
