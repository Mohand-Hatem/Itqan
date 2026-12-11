"use client";

import Link from "next/link";
import type { PublicSettingsResponse, StudentSupportRequestItemDto } from "@itqan/shared";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  HelpCircle,
  Inbox,
  Laptop,
  MessageCircle,
  MessageSquarePlus,
  Send,
  Smartphone,
  XCircle,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCreateSupportRequest, useMySupportRequests } from "@/lib/student-support";
import { cn } from "@/lib/utils";
import { whatsappHref } from "@/templates/shared/whatsapp-href";

const MAX_MESSAGE = 2000;

export function SupportView({ site }: { site: PublicSettingsResponse }) {
  const t = useTranslations("support");
  const format = useFormatter();

  const requestsQuery = useMySupportRequests();
  const createMutation = useCreateSupportRequest();

  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [sentNotice, setSentNotice] = useState(false);
  const [filter, setFilter] = useState<"all" | "open">("all");

  const allRequests = useMemo(
    () => requestsQuery.data?.pages.flatMap((p) => p.items) ?? [],
    [requestsQuery.data],
  );
  const openCount = useMemo(
    () => allRequests.filter((r) => r.status === "open").length,
    [allRequests],
  );
  const visibleRequests = useMemo(
    () => (filter === "open" ? allRequests.filter((r) => r.status === "open") : allRequests),
    [allRequests, filter],
  );

  const waLink = site.contact.whatsapp?.trim()
    ? whatsappHref(site.contact.whatsapp, t("cardWhatsappTitle"))
    : null;
  const starters = [t("starter1"), t("starter2"), t("starter3"), t("starter4")];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSentNotice(false);

    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setFormError(t("messageMinError"));
      return;
    }

    try {
      await createMutation.mutateAsync(trimmed);
      setMessage("");
      setSentNotice(true);
    } catch {
      setFormError(t("sendError"));
    }
  };

  return (
    <div className="space-y-6">
      {/* Chalkboard hero matching screens/al-awal/support.html */}
      <section className="relative overflow-hidden rounded-2xl border border-board-border bg-primary p-6 text-on-primary shadow-md sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }}
        />
        <div className="relative space-y-6">
          <header className="max-w-2xl space-y-1.5">
            <p className="font-display text-[13.5px] font-semibold text-accent-on-board">
              {t("kicker")}
            </p>
            <h1 className="font-display text-[26px] leading-tight font-bold text-on-primary sm:text-[32px]">
              {t("title")}
            </h1>
            <p className="text-[15px] leading-relaxed text-on-primary/85">{t("subtitle")}</p>
          </header>

          <div
            className={cn(
              "grid grid-cols-1 gap-3",
              waLink ? "sm:grid-cols-3" : "sm:grid-cols-2",
            )}
          >
            {waLink ? (
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between gap-3 rounded-xl border border-board-border/70 bg-board-deep p-4 transition-colors hover:border-accent-on-board/60"
              >
                <div className="space-y-2">
                  <span className="flex size-10 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
                    <MessageCircle className="size-5" aria-hidden="true" />
                  </span>
                  <p className="font-display text-[15.5px] font-semibold text-on-primary">
                    {t("cardWhatsappTitle")}
                  </p>
                  <p className="text-[13.5px] leading-relaxed text-on-primary/80">
                    {t("cardWhatsappBody")}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 font-display text-[13.5px] font-semibold text-accent-on-board">
                  <span>{t("cardWhatsappCta")}</span>
                  <ArrowRight className="flip-rtl size-4" aria-hidden="true" />
                </span>
              </a>
            ) : null}

            <Link
              href="/how-it-works"
              className="group flex flex-col justify-between gap-3 rounded-xl border border-board-border/70 bg-board-deep p-4 transition-colors hover:border-accent-on-board/60"
            >
              <div className="space-y-2">
                <span className="flex size-10 items-center justify-center rounded-lg bg-accent/20 text-accent-on-board">
                  <HelpCircle className="size-5" aria-hidden="true" />
                </span>
                <p className="font-display text-[15.5px] font-semibold text-on-primary">
                  {t("cardFaqTitle")}
                </p>
                <p className="text-[13.5px] leading-relaxed text-on-primary/80">
                  {t("cardFaqBody")}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 font-display text-[13.5px] font-semibold text-accent-on-board">
                <span>{t("cardFaqCta")}</span>
                <ArrowRight className="flip-rtl size-4" aria-hidden="true" />
              </span>
            </Link>

            <Link
              href="/learn/profile#device"
              className="group flex flex-col justify-between gap-3 rounded-xl border border-board-border/70 bg-board-deep p-4 transition-colors hover:border-accent-on-board/60"
            >
              <div className="space-y-2">
                <span className="flex size-10 items-center justify-center rounded-lg bg-accent/20 text-accent-on-board">
                  <Laptop className="size-5" aria-hidden="true" />
                </span>
                <p className="font-display text-[15.5px] font-semibold text-on-primary">
                  {t("cardDeviceTitle")}
                </p>
                <p className="text-[13.5px] leading-relaxed text-on-primary/80">
                  {t("cardDeviceBody")}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 font-display text-[13.5px] font-semibold text-accent-on-board">
                <span>{t("cardDeviceCta")}</span>
                <ArrowRight className="flip-rtl size-4" aria-hidden="true" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* Two-column split: New request + My requests */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* New support request form */}
        <Card className="shadow-xs lg:col-span-5">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <header className="flex items-start gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-low text-primary">
                <MessageSquarePlus className="size-5" aria-hidden="true" />
              </span>
              <div className="space-y-0.5">
                <h2 className="font-display text-[19px] font-semibold text-primary">
                  {t("newHeading")}
                </h2>
                <p className="text-[14px] leading-relaxed text-muted-foreground">
                  {t("newSubtitle")}
                </p>
              </div>
            </header>

            {sentNotice ? (
              <Alert variant="success">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <div className="space-y-0.5">
                  <p className="font-display text-[14.5px] font-semibold">{t("sentTitle")}</p>
                  <p className="text-[13.5px]">{t("sentBody")}</p>
                </div>
              </Alert>
            ) : null}

            {formError ? (
              <Alert variant="error">
                <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </Alert>
            ) : null}

            <form noValidate onSubmit={handleSubmit} className="space-y-3">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("startersLabel")}>
                {starters.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => {
                      setMessage(`${prompt}: `);
                      setFormError(null);
                    }}
                    className="min-h-9 cursor-pointer rounded-full border border-border bg-background px-3 text-[13px] font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-surface-low"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <textarea
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value.slice(0, MAX_MESSAGE));
                  if (formError) setFormError(null);
                }}
                rows={5}
                maxLength={MAX_MESSAGE}
                placeholder={t("messagePlaceholder")}
                aria-label={t("newHeading")}
                className="w-full resize-y rounded-lg border border-control-border bg-surface px-3.5 py-2.5 text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:outline-3 focus-visible:outline-accent"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[13px] text-muted-foreground nums">
                  {t("charCount", {
                    count: format.number(message.length),
                    max: format.number(MAX_MESSAGE),
                  })}
                </span>
                <Button
                  type="submit"
                  variant="primary"
                  busy={createMutation.isPending}
                  disabled={!message.trim()}
                >
                  <Send className="flip-rtl size-4" aria-hidden="true" />
                  <span>{createMutation.isPending ? t("sending") : t("submit")}</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Student's requests list */}
        <Card className="shadow-xs lg:col-span-7">
          <CardContent className="space-y-5 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <header className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-low text-primary">
                  <Inbox className="size-5" aria-hidden="true" />
                </span>
                <div className="space-y-0.5">
                  <h2 className="font-display text-[19px] font-semibold text-primary">
                    {t("mineHeading")}
                  </h2>
                  <p className="text-[14px] text-muted-foreground">{t("mineSubtitle")}</p>
                </div>
              </header>

              <div className="flex items-center gap-1.5" role="group" aria-label={t("filterLabel")}>
                <button
                  type="button"
                  aria-pressed={filter === "all"}
                  onClick={() => setFilter("all")}
                  className={cn(
                    "min-h-10 cursor-pointer rounded-full px-3.5 text-[13.5px] font-medium transition-colors",
                    filter === "all"
                      ? "bg-primary text-on-primary"
                      : "border border-border bg-background text-foreground hover:bg-surface-low",
                  )}
                >
                  {t("filterAll")}
                </button>
                <button
                  type="button"
                  aria-pressed={filter === "open"}
                  onClick={() => setFilter("open")}
                  className={cn(
                    "min-h-10 cursor-pointer rounded-full px-3.5 text-[13.5px] font-medium transition-colors nums",
                    filter === "open"
                      ? "bg-primary text-on-primary"
                      : "border border-border bg-background text-foreground hover:bg-surface-low",
                  )}
                >
                  {t("filterOpen", { count: format.number(openCount) })}
                </button>
              </div>
            </div>

            {requestsQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            ) : requestsQuery.isError ? (
              <Alert variant="error">
                <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <span>{t("loadError")}</span>
              </Alert>
            ) : visibleRequests.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-background px-4 py-10 text-center">
                <Inbox className="size-8 text-muted-foreground" aria-hidden="true" />
                <p className="font-display text-[16px] font-semibold text-foreground">
                  {t("emptyTitle")}
                </p>
                <p className="max-w-sm text-[14px] text-muted-foreground">{t("emptyBody")}</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {visibleRequests.map((req) => (
                  <SupportRequestCard key={req.id} request={req} />
                ))}
              </ul>
            )}

            {requestsQuery.hasNextPage ? (
              <div className="flex justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  busy={requestsQuery.isFetchingNextPage}
                  onClick={() => void requestsQuery.fetchNextPage()}
                >
                  {t("loadMore")}
                </Button>
              </div>
            ) : null}

            {/* 4-status legend */}
            <ul className="grid grid-cols-2 gap-2 border-t border-border pt-4 text-[12px] text-muted-foreground sm:grid-cols-4">
              <li className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-accent" />
                {t("legendOpen")}
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-success" />
                {t("legendApproved")}
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-error" />
                {t("legendRejected")}
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-control-border" />
                {t("legendClosed")}
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SupportRequestCard({ request }: { request: StudentSupportRequestItemDto }) {
  const t = useTranslations("support");
  const format = useFormatter();

  const TypeIcon =
    request.type === "device_change"
      ? Laptop
      : request.type === "sign_out_other"
        ? Smartphone
        : MessageCircle;

  const typeLabel =
    request.type === "device_change"
      ? t("typeDevice")
      : request.type === "sign_out_other"
        ? t("typeSignOut")
        : t("typeGeneral");

  const statusMeta =
    request.status === "open"
      ? { label: t("statusOpen"), variant: "warning" as const, Icon: Clock3 }
      : request.status === "approved"
        ? { label: t("statusApproved"), variant: "success" as const, Icon: CheckCircle2 }
        : request.status === "rejected"
          ? { label: t("statusRejected"), variant: "error" as const, Icon: XCircle }
          : { label: t("statusClosed"), variant: "default" as const, Icon: CheckCircle2 };

  const StatusIcon = statusMeta.Icon;

  return (
    <li
      className={cn(
        "space-y-2.5 rounded-xl border bg-background p-4",
        request.status === "open" ? "border-accent/50" : "border-border",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-display text-[14.5px] font-semibold text-foreground">
          <TypeIcon className="size-4 text-primary" aria-hidden="true" />
          <span>{typeLabel}</span>
        </span>
        <Badge variant={statusMeta.variant} className="text-[12px]">
          <StatusIcon className="size-3.5" aria-hidden="true" />
          <span>{statusMeta.label}</span>
        </Badge>
      </div>

      {request.message ? (
        <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed text-foreground">
          <bdi>{request.message}</bdi>
        </p>
      ) : null}

      {request.response ? (
        <div className="rounded-lg border-s-4 border-primary bg-surface-low px-3 py-2 text-[14px] text-foreground">
          <p className="font-display text-[12.5px] font-semibold text-primary">
            {t("staffResponseLabel")}
          </p>
          <p className="mt-0.5 whitespace-pre-wrap">
            <bdi>{request.response}</bdi>
          </p>
        </div>
      ) : null}

      <p className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted-foreground">
        <span>
          {t("sentAt", {
            time: format.dateTime(new Date(request.createdAt), {
              dateStyle: "medium",
              timeStyle: "short",
            }),
          })}
        </span>
        {request.decidedAt ? (
          <>
            <span aria-hidden="true">·</span>
            <span>
              {t("decidedAt", {
                time: format.dateTime(new Date(request.decidedAt), {
                  dateStyle: "medium",
                  timeStyle: "short",
                }),
              })}
            </span>
          </>
        ) : null}
      </p>
    </li>
  );
}
