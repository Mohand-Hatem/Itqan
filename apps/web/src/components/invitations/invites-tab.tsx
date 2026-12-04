"use client";

import { Check, Mail, Plus } from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/browser-api";
import { type Invitation, inviteState, useInvitations, useInviteChange } from "@/lib/invitations";
import { InviteForm } from "./invite-form";

const CHIP = { waiting: "warn", accepted: "ok", expired: "off", cancelled: "off" } as const;
const th = "border-b-2 border-line px-2 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2";
const td = "border-b border-line px-2 py-3 align-middle group-last:border-b-0";

/** accounts.html `.v-invites`: send an invitation, and the ones sent with their state. */
export function InvitesTab({ startOpen = false, startRole = "student" }: { startOpen?: boolean; startRole?: "student" | "assistant" }) {
  const t = useTranslations("invites");
  const [open, setOpen] = useState(startOpen);
  const list = useInvitations();
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section aria-labelledby="t-inv">
      <div className="mt-[26px] mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 id="t-inv" className="text-2xl font-extrabold max-tablet:text-[19px]">
            {t("title")}
          </h2>
          <p className="text-sm text-ink-2">{t("lead")}</p>
        </div>
        <Button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="min-h-11 px-[18px] text-base">
          <Plus aria-hidden />
          {t("new")}
        </Button>
      </div>
      {open && <InviteForm startRole={startRole} onClose={() => setOpen(false)} />}

      {list.isError ? (
        <Alert variant="danger">
          <AlertTitle>{t("loadError.title")}</AlertTitle>
          <AlertDescription>
            <Button variant="light" size="sm" onClick={() => void list.refetch()}>
              {t("loadError.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : list.isSuccess && items.length === 0 ? (
        <Card className="grid justify-items-center gap-2.5 px-3 py-12 text-center">
          <span className="grid size-15 place-items-center rounded-full bg-sun-tint">
            <Mail aria-hidden className="size-7" />
          </span>
          <b className="font-display text-xl">{t("empty.title")}</b>
          <p className="max-w-[46ch] text-[14.5px] text-ink-2">{t("empty.body")}</p>
        </Card>
      ) : (
        <Card>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-[14.5px]">
              <caption className="sr-only">{t("table.label")}</caption>
              <thead>
                <tr>
                  <th scope="col" className={th}>{t("table.email")}</th>
                  <th scope="col" className={th}>{t("table.role")}</th>
                  <th scope="col" className={th}>{t("table.courses")}</th>
                  <th scope="col" className={th}>{t("table.sent")}</th>
                  <th scope="col" className={th}>{t("table.status")}</th>
                  <th scope="col" className={th}>
                    <span className="sr-only">{t("table.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.isPending
                  ? [0, 1, 2].map((i) => (
                      <tr key={i}>
                        <td colSpan={6} className="px-2 py-3">
                          <Skeleton className="h-6" />
                        </td>
                      </tr>
                    ))
                  : items.map((i) => <InviteRow key={i.id} invite={i} />)}
              </tbody>
            </table>
          </div>
          {list.hasNextPage && (
            <div className="mt-3.5 flex justify-center">
              <Button variant="light" size="sm" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
                {t("more")}
              </Button>
            </div>
          )}
        </Card>
      )}
    </section>
  );
}

function InviteRow({ invite }: { invite: Invitation }) {
  const t = useTranslations("invites");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const change = useInviteChange();
  const state = inviteState(invite, now.getTime());
  const act = (kind: "resend" | "revoke") =>
    change.mutate(
      { kind, id: invite.id },
      {
        onSuccess: () => toast(t(kind === "resend" ? "toast.resent" : "toast.revoked"), { icon: <Check /> }),
        onError: (e) => {
          if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return;
          // Someone else resent, cancelled or it was accepted meanwhile; the list is refreshed either way.
          toast(t(e instanceof ApiError && e.status < 500 ? "toast.changed" : "toast.failed"));
        },
      },
    );
  // A recent invitation reads "2 days ago", an older one a date, as on the screen.
  const sent = now.getTime() - new Date(invite.createdAt).getTime() < 7 * 86_400_000
    ? format.relativeTime(new Date(invite.createdAt), now)
    : format.dateTime(new Date(invite.createdAt), { day: "numeric", month: "short" });

  return (
    <tr className="group transition-colors duration-150 hover:bg-[#FFF8E8]">
      <td dir="ltr" className={`${td} text-start`}>
        {invite.email}
      </td>
      <td className={td}>{t(`roles.${invite.role}`)}</td>
      <td className={`${td} text-ink-2`}>
        {invite.courses.length ? <bdi>{format.list(invite.courses.map((c) => c.title))}</bdi> : "—"}
      </td>
      <td className={`${td} text-ink-2`}>{sent}</td>
      <td className={td}>
        <Badge variant={CHIP[state]} className="text-xs">
          {state === "waiting" ? t("state.waiting", { when: format.relativeTime(new Date(invite.expiresAt), now) }) : t(`state.${state}`)}
        </Badge>
      </td>
      <td className={td}>
        <span className="flex flex-wrap items-center gap-2.5">
          {state === "waiting" && (
            <>
              <Button variant="light" size="sm" disabled={change.isPending} onClick={() => act("resend")} aria-label={t("actions.resendFor", { email: invite.email })}>
                {t("actions.resend")}
              </Button>
              <Button variant="ghost" size="sm" disabled={change.isPending} onClick={() => act("revoke")} aria-label={t("actions.revokeFor", { email: invite.email })}>
                {t("actions.revoke")}
              </Button>
            </>
          )}
          {state === "expired" && (
            <Button variant="light" size="sm" disabled={change.isPending} onClick={() => act("resend")} aria-label={t("actions.sendAgainFor", { email: invite.email })}>
              {t("actions.sendAgain")}
            </Button>
          )}
        </span>
      </td>
    </tr>
  );
}
