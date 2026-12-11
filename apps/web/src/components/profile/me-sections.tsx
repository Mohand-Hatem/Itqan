"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PASSWORD_TOO_SHORT } from "@itqan/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, KeyRound, Radio, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FieldError, PasswordInput, STAFF_MIN } from "@/components/auth/fields";
import { useAgo, useDeviceName } from "@/components/requests/request-parts";
import { useShellData } from "@/components/shell/shell-context";
import { deviceIcon } from "@/components/students/student-parts";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { callApi, fetchApi } from "@/lib/browser-api";
import { useBrowserPush } from "@/lib/push";
import { field, grid2, grid3, hint, Section, softRow } from "./profile-parts";

// profile.html `#me` and `#security`: the person's own name, and Better Auth's password and sessions.

/** profile.html `#me`: the display name joins the save bar; the sign-in email is read-only. */
export function MeSection({
  name,
  onName,
  error,
}: {
  name: string;
  onName: (v: string) => void;
  error: boolean;
}) {
  const t = useTranslations("profile.me");
  const tShell = useTranslations("shell");
  const shell = useShellData();
  if (!shell) return null;
  const { person, academy } = shell;
  return (
    <Section id="me" icon={UserRound} title={t("title")} sub={t("sub")}>
      <div className="flex items-center gap-4 rounded-2xl bg-[#FBF5E8] p-4">
        <Avatar
          kind={person.role}
          initial={[...person.name.trim()][0] ?? "?"}
          className="size-16 text-[26px]"
        />
        <span className="grid min-w-0 gap-1">
          <b className="font-display text-xl">{person.name}</b>
          <small className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-2">
            <Badge variant={person.role === "teacher" ? "warn" : "info"}>
              {tShell(`roles.${person.role}`)}
            </Badge>
            <bdi>{academy.name}</bdi>
          </small>
        </span>
      </div>
      <div className={grid2}>
        <div className={field}>
          <Label htmlFor="p-name">{t("name")}</Label>
          <Input
            id="p-name"
            dir="auto"
            value={name}
            maxLength={120}
            autoComplete="name"
            onChange={(e) => onName(e.target.value)}
            aria-invalid={error || undefined}
            aria-describedby={error ? "err-p-name" : undefined}
          />
          <FieldError id="err-p-name">{error && t("nameError")}</FieldError>
        </div>
        <div className={field}>
          <Label htmlFor="p-email">{t("email")}</Label>
          <Input
            id="p-email"
            value={person.email}
            dir="ltr"
            readOnly
            aria-describedby="h-email"
            className="bg-[#F7F1E4] text-ink-2"
          />
          <span id="h-email" className={hint}>
            {t("emailHint")}
          </span>
        </div>
      </div>
    </Section>
  );
}

const passwordSchema = z
  .object({
    current: z.string().min(1),
    newPassword: z.string().min(STAFF_MIN),
    repeat: z.string(),
  })
  .refine((v) => v.repeat === v.newPassword, { path: ["repeat"] });

// A server clock a little ahead would read "in 9 seconds", so the last use is never later than now.
type Session = { id: string; token: string; userAgent?: string | null; updatedAt: string };
const SESSIONS_KEY = ["auth", "sessions"] as const;

/** profile.html `#security`: change password (the other sessions end), and where you are signed in. */
export function SecuritySection() {
  const t = useTranslations("profile.security");
  const tAuth = useTranslations("auth");
  const email = useShellData()?.person.email ?? "";
  const client = useQueryClient();
  const form = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current: "", newPassword: "", repeat: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async ({ current, newPassword }) => {
    const res = await callApi("/auth/change-password", {
      currentPassword: current,
      newPassword,
      revokeOtherSessions: true,
    }).catch(() => null);
    const code = (res?.body as { code?: string } | null)?.code;
    if (res?.status === 200) {
      form.reset();
      toast(t("changed"), { icon: <Check /> });
      void client.invalidateQueries({ queryKey: SESSIONS_KEY });
    } else if (code === "INVALID_PASSWORD")
      form.setError("current", { type: "wrong" }, { shouldFocus: true });
    else if (code === PASSWORD_TOO_SHORT)
      form.setError("newPassword", { type: "min" }, { shouldFocus: true });
    else toast(tAuth("failed"));
  });

  const err = (name: "current" | "newPassword" | "repeat") => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `err-${name}` : undefined,
  });

  return (
    <Section id="security" icon={KeyRound} title={t("title")} sub={t("sub", { min: STAFF_MIN })}>
      <form className={grid3} noValidate onSubmit={submit}>
        <input
          type="text"
          autoComplete="username"
          value={email}
          readOnly
          hidden
          aria-hidden
          tabIndex={-1}
        />
        <div className={field}>
          <Label htmlFor="pw-current">{t("current")}</Label>
          <PasswordInput
            id="pw-current"
            autoComplete="current-password"
            {...form.register("current")}
            {...err("current")}
          />
          <FieldError id="err-current">
            {errors.current && t(errors.current.type === "wrong" ? "wrongCurrent" : "writeCurrent")}
          </FieldError>
        </div>
        <div className={field}>
          <Label htmlFor="pw-new">{tAuth("newPassword")}</Label>
          <PasswordInput
            id="pw-new"
            autoComplete="new-password"
            {...form.register("newPassword")}
            {...err("newPassword")}
          />
          <FieldError id="err-newPassword">
            {errors.newPassword && tAuth("newPasswordError", { min: STAFF_MIN })}
          </FieldError>
        </div>
        <div className={field}>
          <Label htmlFor="pw-repeat">{tAuth("repeat")}</Label>
          <PasswordInput
            id="pw-repeat"
            autoComplete="new-password"
            {...form.register("repeat")}
            {...err("repeat")}
          />
          <FieldError id="err-repeat">{errors.repeat && tAuth("mismatch")}</FieldError>
        </div>
        <div className="col-span-full flex justify-end">
          <Button type="submit" busy={isSubmitting} className="min-h-[46px] text-base">
            {t("change")}
          </Button>
        </div>
      </form>
      <Sessions />
    </Section>
  );
}

/** Better Auth's sessions of this person: this one first, then the rest by last use, each with "Sign out". */
function Sessions() {
  const t = useTranslations("profile.security");
  const deviceName = useDeviceName();
  const ago = useAgo();
  const client = useQueryClient();
  const sessions = useQuery({
    queryKey: SESSIONS_KEY,
    queryFn: async () => {
      const [list, mine] = await Promise.all([
        fetchApi<Session[]>("/auth/list-sessions"),
        fetchApi<{ session: { id: string } } | null>("/auth/get-session"),
      ]);
      const currentId = mine?.session.id;
      return list
        .map((s) => ({ ...s, current: s.id === currentId }))
        .sort(
          (a, b) => Number(b.current) - Number(a.current) || b.updatedAt.localeCompare(a.updatedAt),
        );
    },
  });
  const revoke = useMutation({
    mutationFn: (s: Session) => fetchApi("/auth/revoke-session", { token: s.token }),
    onSuccess: (_, s) =>
      toast(t("signedOut", { device: deviceName(s.userAgent) }), { icon: <Check /> }),
    onError: () => toast(t("signOutFailed")),
    onSettled: () => client.invalidateQueries({ queryKey: SESSIONS_KEY }),
  });

  return (
    <div className="grid gap-2">
      <span className="text-[15px] font-semibold">{t("where")}</span>
      {sessions.isPending ? (
        <Skeleton className="h-[62px] rounded-xl" />
      ) : sessions.isError ? (
        <p className={hint}>{t("loadFailed")}</p>
      ) : (
        <ul className="grid list-none gap-2 p-0">
          {sessions.data.map((s) => {
            const Icon = deviceIcon(s.userAgent ?? null);
            return (
              <li key={s.id} className={softRow}>
                <span className="grid size-[38px] flex-none place-items-center rounded-[10px] bg-paper">
                  <Icon aria-hidden className="size-[19px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block text-[14.5px]">
                    {s.current
                      ? t("thisDevice", { device: deviceName(s.userAgent) })
                      : deviceName(s.userAgent)}
                  </b>
                  <small className="block text-[12.5px] text-ink-2">
                    {s.current ? t("now") : t("lastActive", { ago: ago(new Date(Math.min(Date.parse(s.updatedAt), Date.now()))) })}
                  </small>
                </div>
                {s.current ? (
                  <Badge variant="ok">{t("currentChip")}</Badge>
                ) : (
                  <Button
                    variant="light"
                    size="sm"
                    className="min-h-9 px-3 text-[13.5px] shadow-[0_2px_0_var(--ink)]"
                    busy={revoke.isPending && revoke.variables?.id === s.id}
                    onClick={() => revoke.mutate(s)}
                  >
                    {t("signOut")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** profile.html `#notifications` (step 9.4): browser push alerts + live updates status. */
export function NotificationsSection() {
  const t = useTranslations("profile.notifications");
  const { status, busy, enable, disable } = useBrowserPush();

  const handleEnable = async () => {
    const result = await enable();
    if (result === "enabled") {
      toast(t("enabledToast"), { icon: <Check /> });
    } else if (result === "denied") {
      toast(t("deniedToast"));
    } else {
      toast(t("failedToast"));
    }
  };

  const handleDisable = async () => {
    await disable();
    toast(t("disabledToast"), { icon: <Check /> });
  };

  return (
    <Section id="notifications" icon={Bell} title={t("title")} sub={t("sub")}>
      <div className="grid gap-2.5">
        <div className={softRow}>
          <span className="grid size-[38px] flex-none place-items-center rounded-[10px] bg-paper">
            <Bell aria-hidden className="size-[19px]" />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[14.5px]">{t("browserTitle")}</b>
            <small className="block text-[12.5px] text-ink-2">
              {status === "denied"
                ? t("browserDenied")
                : status === "unsupported"
                  ? t("browserUnsupported")
                  : status === "unavailable"
                    ? t("browserUnavailable")
                    : t("browserSub")}
            </small>
          </div>
          {status === "loading" ? (
            <Skeleton className="h-9 w-24 rounded-lg" />
          ) : status === "enabled" ? (
            <div className="flex items-center gap-2">
              <Badge variant="ok">{t("onChip")}</Badge>
              <Button
                variant="light"
                size="sm"
                className="min-h-9 px-3 text-[13.5px] shadow-[0_2px_0_var(--ink)]"
                busy={busy}
                onClick={() => void handleDisable()}
              >
                {t("turnOff")}
              </Button>
            </div>
          ) : status === "off" ? (
            <Button
              size="sm"
              className="min-h-9 px-3.5 text-[13.5px]"
              busy={busy}
              onClick={() => void handleEnable()}
            >
              {t("turnOn")}
            </Button>
          ) : status === "denied" ? (
            <Badge variant="warn">{t("blockedChip")}</Badge>
          ) : (
            <Badge variant="off">{t("offChip")}</Badge>
          )}
        </div>

        <div className={softRow}>
          <span className="grid size-[38px] flex-none place-items-center rounded-[10px] bg-paper">
            <Radio aria-hidden className="size-[19px]" />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[14.5px]">{t("liveTitle")}</b>
            <small className="block text-[12.5px] text-ink-2">{t("liveSub")}</small>
          </div>
          <Badge variant="ok">{t("onChip")}</Badge>
        </div>
      </div>
    </Section>
  );
}
