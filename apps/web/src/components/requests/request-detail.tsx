"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Check, Info, LogOut, MonitorX, Send, Smartphone, TriangleAlert, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FieldError } from "@/components/auth/fields";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { RequestItem, Verdict } from "@/lib/requests";
import { cn } from "@/lib/utils";
import { DeviceCard, TypeChip, useAgo, useDeviceName } from "./request-parts";

export type DetailBanner = "conflict" | "stale" | null;
type Decide = (verdict: Verdict, response?: string) => void;

/** Student-written text keeps its own direction inside the page's (an Arabic message on the English page). */
const bidi = (chunks: React.ReactNode) => <bdi>{chunks}</bdi>;

const replySchema = z.object({ reply: z.string().trim().min(1).max(5000) });

/** requests.html `#detail`: the selected request, what deciding it does, and the decision. */
export function RequestDetail({
  item,
  banner,
  busy,
  onDecide,
}: {
  item: RequestItem;
  banner: DetailBanner;
  busy: Verdict | null;
  onDecide: Decide;
}) {
  const t = useTranslations("requests");
  const ago = useAgo();
  const open = item.status === "open" && banner !== "conflict";

  return (
    <>
      <div className="flex flex-wrap items-center gap-3.5">
        <Avatar kind="student" initial={item.student.name.slice(0, 1)} className="size-14" />
        <span className="min-w-0">
          <b className="block font-display text-[21px] leading-[1.3]">{item.student.name}</b>
          <small className="flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
            <span dir="ltr">{item.student.email}</span>
            <TypeChip type={item.type} />
          </small>
        </span>
        <Button asChild variant="light" size="sm" className="ms-auto min-h-10 text-[14.5px] max-[680px]:ms-0">
          <Link href={`/students/${item.student.membershipId}`}>
            <UserRound aria-hidden />
            {t("profile")}
          </Link>
        </Button>
      </div>

      {banner === "conflict" && item.decidedAt && (
        <Alert variant="danger">
          <TriangleAlert aria-hidden />
          <AlertTitle>{t("conflict.title")}</AlertTitle>
          <AlertDescription>
            {t("conflict.body", {
              status: item.status,
              name: item.decidedBy?.name ?? t("outcome.someone"),
              when: ago(item.decidedAt),
            })}
          </AlertDescription>
        </Alert>
      )}
      {banner === "stale" && (
        <Alert variant="danger">
          <TriangleAlert aria-hidden />
          <AlertTitle>{t("stale.title")}</AlertTitle>
          <AlertDescription>{t("stale.body")}</AlertDescription>
        </Alert>
      )}

      <div className="rounded-[14px] bg-[#FBF5E8] px-4 py-3.5 text-[15px] leading-[1.7]">
        {item.message ? t.rich("quote", { message: item.message, m: bidi }) : t("wroteNothing")}
        <small className="mt-1 block text-[12.5px] text-ink-2">{ago(item.createdAt)}</small>
      </div>

      {open && item.type === "device_change" && <DeviceChange item={item} busy={busy} onDecide={onDecide} />}
      {open && item.type === "sign_out_other" && <SignOut item={item} busy={busy} onDecide={onDecide} />}
      {open && item.type === "general" && <Reply key={item.id} busy={busy} onDecide={onDecide} />}
      {item.status !== "open" && banner !== "conflict" && <Outcome item={item} />}
    </>
  );
}

function Effect({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex gap-2.5 rounded-xl bg-blue-tint px-3.5 py-3 text-sm text-[#183A8C]">
      <Info aria-hidden className="mt-0.5 size-[18px] shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function Actions({
  approveIcon: Icon,
  approveLabel,
  busy,
  onDecide,
}: {
  approveIcon: typeof Check;
  approveLabel: string;
  busy: Verdict | null;
  onDecide: Decide;
}) {
  const t = useTranslations("requests");
  return (
    <div className="flex flex-wrap gap-2.5">
      <Button className="min-h-12" busy={busy === "approve"} disabled={busy !== null} onClick={() => onDecide("approve")}>
        <Icon aria-hidden />
        {approveLabel}
      </Button>
      <Button variant="light" className="min-h-12" busy={busy === "reject"} disabled={busy !== null} onClick={() => onDecide("reject")}>
        <X aria-hidden />
        {t("reject")}
      </Button>
    </div>
  );
}

function DeviceChange({ item, busy, onDecide }: { item: RequestItem; busy: Verdict | null; onDecide: Decide }) {
  const t = useTranslations("requests.device");
  const ago = useAgo();
  const name = useDeviceName();
  const replaces = item.replaces ?? [];
  const max = item.maxDevices ?? 1;
  const fresh = item.pendingDevice && (
    <DeviceCard
      fresh
      label={t("new")}
      icon={Smartphone}
      name={name(item.pendingDevice.userAgent)}
      note={t("asked", { when: ago(item.pendingDevice.createdAt) })}
    />
  );
  return (
    <>
      {replaces.length > 0 ? (
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 max-[680px]:grid-cols-1">
          <div className="grid gap-3">
            {replaces.map((d, i) => (
              <DeviceCard
                key={i}
                label={t("approvedNow")}
                icon={Smartphone}
                name={name(d.userAgent)}
                note={d.lastSeenAt ? t("lastSeen", { when: ago(d.lastSeenAt) }) : t("neverSeen")}
              />
            ))}
          </div>
          <ArrowRight aria-hidden className="size-[22px] text-ink-2 rtl:-scale-x-100 max-[680px]:rotate-90 max-[680px]:justify-self-center max-[680px]:rtl:scale-x-100" />
          {fresh}
        </div>
      ) : (
        fresh
      )}
      <Effect>{t(replaces.length > 0 ? "effect" : "effectRoom", { max })}</Effect>
      <Actions approveIcon={Check} approveLabel={t("approve")} busy={busy} onDecide={onDecide} />
    </>
  );
}

function SignOut({ item, busy, onDecide }: { item: RequestItem; busy: Verdict | null; onDecide: Decide }) {
  const t = useTranslations("requests.signOut");
  const ago = useAgo();
  const name = useDeviceName();
  const sessions = item.sessions ?? [];
  return (
    <>
      {sessions.length > 0 ? (
        sessions.map((s, i) => (
          <DeviceCard
            key={i}
            label={t("session")}
            icon={MonitorX}
            name={name(s.userAgent)}
            note={t("opened", { when: ago(s.createdAt) })}
          />
        ))
      ) : (
        <p className="text-sm text-ink-2">{t("none")}</p>
      )}
      <Effect>{t("effect", { count: Math.max(sessions.length, 1) })}</Effect>
      <Actions approveIcon={LogOut} approveLabel={t("approve")} busy={busy} onDecide={onDecide} />
    </>
  );
}

function Reply({ busy, onDecide }: { busy: Verdict | null; onDecide: Decide }) {
  const t = useTranslations("requests.reply");
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(replySchema), defaultValues: { reply: "" } });
  const invalid = Boolean(formState.errors.reply);
  return (
    <form className="grid gap-2" noValidate onSubmit={handleSubmit(({ reply }) => onDecide("close", reply))}>
      <Label htmlFor="reply">{t("label")}</Label>
      <textarea
        id="reply"
        aria-describedby="hint-r err-r"
        aria-invalid={invalid || undefined}
        placeholder={t("placeholder")}
        maxLength={5000}
        className="min-h-[110px] w-full resize-y rounded-ctl border-2 border-line bg-paper px-4 py-3 text-[15px] leading-[1.7] text-ink caret-coral transition-[border-color,box-shadow,background-color] duration-180 outline-none placeholder:text-ink-3 hover:border-[#d9c69a] focus:border-ink focus:bg-white focus:shadow-[0_0_0_4px_var(--sun-tint)] aria-invalid:border-coral aria-invalid:shadow-[0_0_0_4px_var(--coral-tint)]"
        {...register("reply")}
      />
      <span id="hint-r" className="text-[13.5px] text-ink-3">
        {t("hint")}
      </span>
      <FieldError id="err-r">{invalid && t("required")}</FieldError>
      <div className={cn("mt-1.5 flex flex-wrap gap-2.5")}>
        <Button type="submit" className="min-h-12" busy={busy === "close"} disabled={busy !== null}>
          <Send aria-hidden />
          {t("send")}
        </Button>
        <Button type="button" variant="light" className="min-h-12" disabled={busy !== null} onClick={() => onDecide("close")}>
          {t("closeOnly")}
        </Button>
      </div>
    </form>
  );
}

const OUTCOME = {
  approved: { tone: "bg-mint-tint", icon: Check },
  rejected: { tone: "bg-coral-tint", icon: X },
  closed: { tone: "bg-[#F3EBDA]", icon: Check },
} as const;

function Outcome({ item }: { item: RequestItem }) {
  const t = useTranslations("requests.outcome");
  const ago = useAgo();
  if (item.status === "open") return null;
  const { tone, icon: Icon } = OUTCOME[item.status];
  return (
    <div className={cn("flex items-start gap-3 rounded-[14px] px-4 py-3.5", tone)}>
      <Icon aria-hidden className="size-[22px] shrink-0" />
      <div>
        <b className="block">
          {t(item.status, { name: item.decidedBy?.name ?? t("someone"), when: item.decidedAt ? ago(item.decidedAt) : "" })}
        </b>
        {item.response && <p className="mt-1 text-sm">{t.rich("reply", { text: item.response, m: bidi })}</p>}
      </div>
    </div>
  );
}
