"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";
import { PASSWORD_TOO_SHORT } from "@itqan/shared";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callApi } from "@/lib/browser-api";
import { meOutcome, signInOutcome, type Banner } from "@/lib/sign-in";
import { AuthBanner } from "./auth-banner";
import { AUTH_TITLE } from "./auth-ids";
import { AuthFoot, FieldError, Lead, newPasswordSchema, PasswordInput, PasswordRules, STAFF_MIN, StepHeading } from "./fields";

const signInSchema = z.object({ email: z.string().trim().pipe(z.email()), password: z.string().min(1) });

const codeOf = (body: unknown) => (body as { code?: unknown } | null)?.code;

/**
 * login.html: staff sign-in (POST /api/auth/sign-in/email), every refusal as a banner, and the
 * first-sign-in password change. After signing in, GET /api/me decides: open the dashboard, ask
 * for a new password, or explain the refusal and sign out (a paused academy, a removed membership).
 */
export function LoginForm({ initialBanner }: { initialBanner: Banner | null }) {
  const t = useTranslations();
  const router = useRouter();
  const [banner, setBanner] = useState<Banner | null>(initialBanner);
  const [wait, setWait] = useState(0);
  const [resent, setResent] = useState(false);
  const [step, setStep] = useState<"signIn" | "first">("signIn");
  // The first password, kept in memory only for /change-password's currentPassword.
  const firstPassword = useRef("");

  const signIn = useForm({ resolver: zodResolver(signInSchema), defaultValues: { email: "", password: "" } });
  const first = useForm({ resolver: zodResolver(newPasswordSchema), defaultValues: { newPassword: "", repeat: "" } });

  // Too many tries: count the server's wait down, then let the person try again.
  useEffect(() => {
    if (banner !== "limited") return;
    if (wait <= 0) {
      setBanner(null);
      return;
    }
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [banner, wait]);

  useEffect(() => {
    if (step === "first") first.setFocus("newPassword");
  }, [step, first]);

  const failed = () => toast.error(t("auth.failed"));

  /** Signed in: may this person open the dashboard? */
  async function openDashboard() {
    const me = await callApi("/me");
    const next = meOutcome(me.status, me.body);
    if (next === "changePassword") {
      setBanner(null);
      setStep("first");
      return;
    }
    firstPassword.current = "";
    if (next === "open") {
      setBanner("ok");
      router.replace("/");
      return;
    }
    // A session the dashboard won't serve: end it, then say why.
    await callApi("/auth/sign-out", {}).catch(() => undefined);
    setStep("signIn");
    if (next === "failed") failed();
    else setBanner(next);
  }

  const onSignIn = signIn.handleSubmit(async ({ email, password }) => {
    setResent(false);
    try {
      const res = await callApi("/auth/sign-in/email", { email, password });
      const outcome = signInOutcome(res.status, res.body);
      if (outcome === "limited") {
        setWait(Number(res.headers.get("x-retry-after")) || 60);
        setBanner("limited");
      } else if (outcome === "failed") {
        failed();
      } else if (outcome) {
        setBanner(outcome);
      } else {
        firstPassword.current = password;
        await openDashboard();
      }
    } catch {
      failed();
    }
  });

  const onFirst = first.handleSubmit(async ({ newPassword }) => {
    try {
      const res = await callApi("/auth/change-password", { currentPassword: firstPassword.current, newPassword });
      if (res.status < 300) await openDashboard();
      else if (codeOf(res.body) === PASSWORD_TOO_SHORT) first.setError("newPassword", { type: "min" }, { shouldFocus: true });
      else failed();
    } catch {
      failed();
    }
  });

  async function resendLink() {
    try {
      const res = await callApi("/auth/send-verification-email", { email: signIn.getValues("email").trim(), callbackURL: `${location.origin}/login` });
      if (res.status < 300) setResent(true);
      else failed();
    } catch {
      failed();
    }
  }

  if (step === "first") {
    const { errors, isSubmitting } = first.formState;
    return (
      <div>
        <StepHeading id={AUTH_TITLE}>{t("login.first.heading")}</StepHeading>
        <Lead>{t("login.first.lead")}</Lead>
        <form noValidate onSubmit={onFirst} className="grid">
          <div className="grid gap-2">
            <Label htmlFor="np">{t("auth.newPassword")}</Label>
            <PasswordInput
              id="np"
              autoComplete="new-password"
              required
              minLength={STAFF_MIN}
              aria-invalid={errors.newPassword ? true : undefined}
              aria-describedby="rules err-np"
              {...first.register("newPassword")}
            />
            <PasswordRules id="rules" value={first.watch("newPassword")} />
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
              {...first.register("repeat")}
            />
            <FieldError id="err-rp">{errors.repeat && t("auth.mismatch")}</FieldError>
          </div>
          <div className="mt-[26px] grid gap-3">
            <Button type="submit" busy={isSubmitting} className="w-full">
              {t("login.first.submit")}
            </Button>
          </div>
        </form>
      </div>
    );
  }

  const { errors, isSubmitting } = signIn.formState;
  return (
    <div>
      <StepHeading id={AUTH_TITLE}>{t("login.heading")}</StepHeading>
      <Lead>{t("login.lead")}</Lead>
      <div className="-mt-2 mb-6 flex items-center gap-2.5 rounded-[14px] bg-[#fbf5e8] px-3 py-2.5 text-[13.5px] text-ink-2">
        {/* The screen's letters in both languages: decorative, the sentence says it. */}
        <Avatar kind="teacher" initial="ك" aria-hidden className="size-[34px] border-[1.5px]" />
        <Avatar kind="assistant" initial="ن" aria-hidden className="-ms-3.5 size-[34px] border-[1.5px]" />
        <span>{t("login.roles")}</span>
      </div>

      {banner && (
        <AuthBanner kind={banner} seconds={wait}>
          {banner === "pending" && (
            <Button type="button" size="sm" variant="light" disabled={resent} onClick={resendLink}>
              {t(resent ? "login.banners.pending.resent" : "login.banners.pending.resend")}
            </Button>
          )}
          {banner === "revoked" && (
            <Button asChild size="sm" variant="light">
              <Link href="/forgot-password">{t("login.banners.revoked.action")}</Link>
            </Button>
          )}
        </AuthBanner>
      )}

      <form id="form" noValidate onSubmit={onSignIn} className="grid">
        <div className="grid gap-2">
          <Label htmlFor="email">{t("auth.email")}</Label>
          <Input
            id="email"
            type="email"
            dir="ltr"
            autoComplete="username"
            required
            placeholder="name@example.com"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby="err-email"
            {...signIn.register("email")}
          />
          <FieldError id="err-email">{errors.email && t("auth.emailError")}</FieldError>
        </div>
        <div className="mt-[18px] grid gap-2">
          <Label htmlFor="pass">
            <span>{t("login.password")}</span>
            {/* 44px tap area without moving the label (itqan.css `.label a`). */}
            <Link href="/forgot-password" className="-my-[11px] py-[11px] text-sm font-medium text-blue">
              {t("login.forgot")}
            </Link>
          </Label>
          <PasswordInput
            id="pass"
            autoComplete="current-password"
            required
            aria-invalid={errors.password ? true : undefined}
            aria-describedby="err-pass"
            {...signIn.register("password")}
          />
          <FieldError id="err-pass">{errors.password && t("login.passwordError")}</FieldError>
        </div>
        <div className="mt-[26px] grid gap-3">
          <Button type="submit" busy={isSubmitting} className="w-full">
            {t("login.submit")}
          </Button>
        </div>
      </form>
      <AuthFoot>
        <span>{t("login.foot")}</span>
      </AuthFoot>
    </div>
  );
}
