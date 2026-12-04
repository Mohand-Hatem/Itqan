"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Check, Clock3, LogIn, LogOut, Mail } from "lucide-react";
import { PASSWORD_TOO_SHORT } from "@itqan/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callApi } from "@/lib/browser-api";
import { AUTH_TITLE } from "./auth-ids";
import { AuthFoot, BigIcon, FieldError, Lead, linkButton, newPasswordSchema, PasswordInput, PasswordRules, STAFF_MIN, StepHeading } from "./fields";

const codeOf = (body: unknown) => (body as { code?: unknown } | null)?.code;

/**
 * forgot-password.html, steps 3 to 5, opened from the emailed link: pick a new password
 * (POST /api/auth/reset-password). Better Auth lands here with ?token=, or ?error= when the link
 * expired or was used. Saving ends every session (revokeSessionsOnPasswordReset).
 */
export function ResetForm({ token }: { token: string | null }) {
  const t = useTranslations();
  const [state, setState] = useState<"reset" | "expired" | "done">(token ? "reset" : "expired");
  const [moved, setMoved] = useState(false);
  const form = useForm({ resolver: zodResolver(newPasswordSchema), defaultValues: { newPassword: "", repeat: "" } });
  const go = (next: "expired" | "done") => {
    setMoved(true);
    setState(next);
  };

  const onSubmit = form.handleSubmit(async ({ newPassword }) => {
    try {
      const res = await callApi("/auth/reset-password", { newPassword, token });
      if (res.status < 300) go("done");
      else if (codeOf(res.body) === "INVALID_TOKEN") go("expired");
      else if (codeOf(res.body) === PASSWORD_TOO_SHORT) form.setError("newPassword", { type: "min" }, { shouldFocus: true });
      else if (res.status === 429) toast.error(t("forgot.limited.title"));
      else toast.error(t("auth.failed"));
    } catch {
      toast.error(t("auth.failed"));
    }
  });

  const enter = moved ? "animate-[enter_.6s_var(--ease-out)_both]" : undefined;

  if (state === "expired") {
    return (
      <div className={enter}>
        <BigIcon tone="warn">
          <Clock3 />
        </BigIcon>
        <StepHeading id={AUTH_TITLE} focus={moved}>
          {t("reset.expired.heading")}
        </StepHeading>
        <Lead>{t("reset.expired.lead")}</Lead>
        <div className="grid justify-items-center gap-2">
          <Button asChild className="w-full">
            <Link href="/forgot-password">
              <Mail aria-hidden />
              {t("reset.expired.askNew")}
            </Link>
          </Button>
          <Link href="/login" className={linkButton}>
            {t("auth.backToSignIn")}
          </Link>
        </div>
      </div>
    );
  }

  if (state === "done") {
    return (
      <div className={enter}>
        <BigIcon tone="ok">
          <Check />
        </BigIcon>
        <StepHeading id={AUTH_TITLE} focus={moved}>
          {t("reset.done.heading")}
        </StepHeading>
        <Lead>{t("reset.done.lead")}</Lead>
        <div className="grid justify-items-center gap-2">
          <Button asChild className="w-full">
            <Link href="/login">
              <LogIn aria-hidden />
              {t("auth.signIn")}
            </Link>
          </Button>
        </div>
        <AuthFoot>{t("reset.done.foot")}</AuthFoot>
      </div>
    );
  }

  const { errors, isSubmitting } = form.formState;
  return (
    <div>
      <StepHeading id={AUTH_TITLE}>{t("reset.heading")}</StepHeading>
      <Lead>{t("reset.lead")}</Lead>
      <form noValidate onSubmit={onSubmit} className="grid">
        <div className="grid gap-2">
          <Label htmlFor="np">{t("auth.newPassword")}</Label>
          <PasswordInput
            id="np"
            autoComplete="new-password"
            required
            minLength={STAFF_MIN}
            aria-invalid={errors.newPassword ? true : undefined}
            aria-describedby="rules err-np"
            {...form.register("newPassword")}
          />
          <PasswordRules id="rules" value={form.watch("newPassword")} />
          <FieldError id="err-np">{errors.newPassword && t("auth.newPasswordError", { min: STAFF_MIN })}</FieldError>
        </div>
        <div className="mt-[18px] grid gap-2">
          <Label htmlFor="rp">{t("auth.repeat")}</Label>
          <Input
            id="rp"
            type="password"
            autoComplete="new-password"
            required
            aria-invalid={errors.repeat ? true : undefined}
            aria-describedby="err-rp"
            {...form.register("repeat")}
          />
          <FieldError id="err-rp">{errors.repeat && t("auth.mismatch")}</FieldError>
        </div>
        <p className="mt-1 mb-[18px] flex items-start gap-2.5 rounded-[14px] bg-[#fbf5e8] px-3.5 py-3 text-sm leading-[1.6] text-ink-2">
          <LogOut aria-hidden className="mt-0.5 size-[18px] shrink-0" />
          <span>{t("reset.headsUp")}</span>
        </p>
        <div className="mt-[26px] grid gap-3">
          <Button type="submit" busy={isSubmitting} className="w-full">
            {t("reset.submit")}
          </Button>
        </div>
      </form>
    </div>
  );
}
