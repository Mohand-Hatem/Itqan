"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, AtSign, LogIn } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callApi } from "@/lib/browser-api";
import {
  retryAfterSeconds,
  studentMeOutcome,
  studentSignInOutcome,
  type StudentBanner,
} from "@/lib/sign-in";
import { AuthBanner, FieldError, PasswordField } from "./auth-fields";
import { BlockedView } from "./blocked-view";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(256),
});

export function LoginForm({ initialBanner }: { initialBanner: StudentBanner | null }) {
  const t = useTranslations("login");
  const tAuth = useTranslations("auth");
  const [banner, setBanner] = useState<StudentBanner | null>(initialBanner);
  const [primaryHost, setPrimaryHost] = useState<string | null>(null);
  const [waitSeconds, setWaitSeconds] = useState(0);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const [blockedState, setBlockedState] = useState<{
    kind: "deviceLimit" | "sessionOther";
    email: string;
  } | null>(null);

  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => {
    if (waitSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setWaitSeconds((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [waitSeconds]);

  const handleResendVerify = async () => {
    const email = form.getValues("email").trim();
    if (!email) return;
    setResending(true);
    try {
      const res = await callApi("/auth/send-verification-email", {
        email,
        callbackURL: `${window.location.origin}/login?reason=verified`,
      });
      if (res.status < 300) {
        setResent(true);
      } else if (res.status === 429) {
        setBanner("limited");
        setWaitSeconds(retryAfterSeconds(res.headers));
      } else {
        toast.error(tAuth("failed"));
      }
    } catch {
      toast.error(tAuth("failed"));
    } finally {
      setResending(false);
    }
  };

  const onSubmit = form.handleSubmit(async ({ email, password }) => {
    setBanner(null);
    setPrimaryHost(null);
    setResent(false);
    try {
      const res = await callApi("/auth/sign-in/student", { email: email.trim(), password });
      const outcome = studentSignInOutcome(res.status, res.body);

      if (outcome.kind === "blocked") {
        setBlockedState({ kind: outcome.blocked, email: email.trim() });
        return;
      }
      if (outcome.kind === "banner") {
        setBanner(outcome.banner);
        setPrimaryHost(outcome.primaryHost ?? null);
        if (outcome.banner === "limited") {
          setWaitSeconds(retryAfterSeconds(res.headers));
        }
        return;
      }
      if (outcome.kind === "failed") {
        toast.error(tAuth("failed"));
        return;
      }

      // Sign-in succeeded: check /me to catch mustChangePassword or any post-login refusal.
      const meRes = await callApi("/me");
      const meOut = studentMeOutcome(meRes.status, meRes.body, true);
      if (meOut.kind === "ok") {
        window.location.assign("/learn");
      } else if (meOut.kind === "changePassword") {
        window.location.assign("/change-password");
      } else if (meOut.kind === "blocked") {
        window.location.assign(`/blocked?reason=${meOut.blocked}`);
      } else if (meOut.kind === "redirectLogin" && meOut.banner) {
        setBanner(meOut.banner);
      } else {
        toast.error(tAuth("failed"));
      }
    } catch {
      toast.error(tAuth("failed"));
    }
  });

  if (blockedState) {
    return (
      <BlockedView
        initialKind={blockedState.kind}
        initialEmail={blockedState.email}
        onBackToLogin={() => {
          setBlockedState(null);
          form.setValue("password", "");
        }}
      />
    );
  }

  const { errors, isSubmitting } = form.formState;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-[26px] leading-[36px] font-bold text-foreground sm:text-[28px] sm:leading-[38px]">
            {t("title")}
          </h1>
          <p className="text-[14.5px] leading-[24px] text-muted-foreground">{t("lead")}</p>
        </div>

        {/* Mode toggle pill matching screens/al-awal a4a_1 */}
        <nav
          aria-label={tAuth("tabs.label")}
          className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-low p-1"
        >
          <span
            aria-current="page"
            className="inline-flex min-h-9 items-center rounded-md bg-primary px-3.5 font-display text-[13px] font-semibold text-on-primary shadow-xs"
          >
            {tAuth("tabs.login")}
          </span>
          <Link
            href="/redeem"
            className="inline-flex min-h-9 items-center rounded-md px-3.5 font-display text-[13px] font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            {tAuth("tabs.code")}
          </Link>
        </nav>
      </div>

      {banner ? (
        <AuthBanner
          banner={banner}
          primaryHost={primaryHost}
          waitSeconds={waitSeconds}
          onResendVerify={banner === "pending" ? handleResendVerify : undefined}
          resending={resending}
          resent={resent}
        />
      ) : null}

      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">{tAuth("email")}</Label>
          <div dir="ltr" className="relative">
            <Input
              id="login-email"
              type="email"
              dir="ltr"
              autoComplete="username"
              placeholder={tAuth("emailPlaceholder")}
              className="ps-10 font-code text-[14.5px]"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby="err-login-email"
              {...form.register("email")}
            />
            <AtSign
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
          </div>
          <FieldError id="err-login-email">{errors.email && tAuth("emailError")}</FieldError>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="login-password">{tAuth("password")}</Label>
            <Link
              href="/forgot-password"
              className="text-[13.5px] font-medium text-primary underline-offset-4 hover:underline"
            >
              {t("forgot")}
            </Link>
          </div>
          <PasswordField
            id="login-password"
            autoComplete="current-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby="err-login-password"
            {...form.register("password")}
          />
          <FieldError id="err-login-password">{errors.password && tAuth("passwordRequired")}</FieldError>
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            variant="primary"
            busy={isSubmitting}
            disabled={waitSeconds > 0}
            className="w-full"
          >
            <span>{t("submit")}</span>
            <LogIn className="flip-rtl size-4" aria-hidden="true" />
          </Button>
        </div>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-5 text-[14px]">
        <span className="text-muted-foreground">{t("noAccount")}</span>
        <Link
          href="/redeem"
          className="inline-flex items-center gap-1 font-display font-semibold text-primary underline-offset-4 hover:underline"
        >
          <span>{t("registerWithCode")}</span>
          <ArrowRight className="flip-rtl size-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
