"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { PASSWORD_TOO_SHORT } from "@itqan/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AUTH_TITLE } from "@/components/auth/auth-ids";
import { AuthFoot, FieldError, Lead, newPasswordSchema, PasswordInput, PasswordRules, STAFF_MIN, StepHeading } from "@/components/auth/fields";
import { adminMeOutcome, adminSignInOutcome, type AdminBanner } from "@/lib/admin-auth";
import { callApi } from "@/lib/browser-api";

const signInSchema = z.object({
  email: z.string().trim().pipe(z.email()),
  password: z.string().min(1),
});

const codeOf = (body: unknown) => (body as { code?: unknown } | null)?.code;

function AdminAuthBanner({ kind, seconds }: { kind: AdminBanner; seconds: number }) {
  const t = useTranslations("admin.login.banners");
  const variant = kind === "ok" || kind === "signedOut" ? "ok" : kind === "expired" ? "default" : "danger";
  const Icon =
    kind === "ok" || kind === "signedOut"
      ? CheckCircle2
      : kind === "notAdmin" || kind === "suspended"
        ? ShieldAlert
        : TriangleAlert;

  return (
    <Alert variant={variant} className="mb-5">
      <Icon aria-hidden className="size-6 shrink-0" />
      <AlertTitle>{t(`${kind}.title`)}</AlertTitle>
      <AlertDescription>{kind === "limited" ? t("limited.body", { seconds }) : t(`${kind}.body`)}</AlertDescription>
    </Alert>
  );
}

/**
 * Super Admin sign-in on admin.<root> (Step 11.2.2a).
 * Signs in through Better Auth, then verifies `user.isSuperAdmin === true` via GET /api/me.
 * Non-admin accounts are signed out immediately and refused with the `notAdmin` banner.
 */
export function AdminLoginForm({ initialBanner }: { initialBanner: AdminBanner | null }) {
  const t = useTranslations();
  const router = useRouter();
  const [banner, setBanner] = useState<AdminBanner | null>(initialBanner);
  const [wait, setWait] = useState(0);
  const [step, setStep] = useState<"signIn" | "first">("signIn");
  const firstPassword = useRef("");

  const signIn = useForm({ resolver: zodResolver(signInSchema), defaultValues: { email: "", password: "" } });
  const first = useForm({ resolver: zodResolver(newPasswordSchema), defaultValues: { newPassword: "", repeat: "" } });

  useEffect(() => {
    if (banner !== "limited") return;
    if (wait <= 0) {
      setBanner(null);
      return;
    }
    const id = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [banner, wait]);

  useEffect(() => {
    if (step === "first") first.setFocus("newPassword");
  }, [step, first]);

  const failed = () => toast.error(t("auth.failed"));

  async function openConsole() {
    const me = await callApi("/me");
    const next = adminMeOutcome(me.status, me.body);
    if (next === "changePassword") {
      setBanner(null);
      setStep("first");
      return;
    }
    firstPassword.current = "";
    if (next === "open") {
      setBanner("ok");
      router.replace("/");
      router.refresh();
      return;
    }
    await callApi("/auth/sign-out", {}).catch(() => undefined);
    setStep("signIn");
    if (next === "failed") failed();
    else setBanner(next);
  }

  const onSignIn = signIn.handleSubmit(async ({ email, password }) => {
    try {
      const res = await callApi("/auth/sign-in/email", { email, password });
      const outcome = adminSignInOutcome(res.status, res.body);
      if (outcome === "limited") {
        setWait(Number(res.headers.get("x-retry-after")) || 60);
        setBanner("limited");
      } else if (outcome === "failed") {
        failed();
      } else if (outcome) {
        setBanner(outcome);
      } else {
        firstPassword.current = password;
        await openConsole();
      }
    } catch {
      failed();
    }
  });

  const onFirst = first.handleSubmit(async ({ newPassword }) => {
    try {
      const res = await callApi("/auth/change-password", { currentPassword: firstPassword.current, newPassword });
      if (res.status < 300) await openConsole();
      else if (codeOf(res.body) === PASSWORD_TOO_SHORT) first.setError("newPassword", { type: "min" }, { shouldFocus: true });
      else failed();
    } catch {
      failed();
    }
  });

  if (step === "first") {
    const { errors, isSubmitting } = first.formState;
    return (
      <div>
        <StepHeading id={AUTH_TITLE}>{t("admin.login.first.heading")}</StepHeading>
        <Lead>{t("admin.login.first.lead")}</Lead>
        <form noValidate onSubmit={onFirst} className="grid">
          <div className="grid gap-2">
            <Label htmlFor="admin-np">{t("auth.newPassword")}</Label>
            <PasswordInput
              id="admin-np"
              autoComplete="new-password"
              required
              minLength={STAFF_MIN}
              aria-invalid={errors.newPassword ? true : undefined}
              aria-describedby="admin-rules admin-err-np"
              {...first.register("newPassword")}
            />
            <PasswordRules id="admin-rules" value={first.watch("newPassword")} />
            <FieldError id="admin-err-np">{errors.newPassword && t("auth.newPasswordError", { min: STAFF_MIN })}</FieldError>
          </div>
          <div className="mt-[18px] grid gap-2">
            <Label htmlFor="admin-rp">{t("auth.repeat")}</Label>
            <Input
              id="admin-rp"
              type="password"
              autoComplete="new-password"
              required
              aria-invalid={errors.repeat ? true : undefined}
              aria-describedby="admin-err-rp"
              {...first.register("repeat")}
            />
            <FieldError id="admin-err-rp">{errors.repeat && t("auth.mismatch")}</FieldError>
          </div>
          <div className="mt-[26px] grid gap-3">
            <Button type="submit" busy={isSubmitting} className="w-full">
              {t("admin.login.first.submit")}
            </Button>
          </div>
        </form>
      </div>
    );
  }

  const { errors, isSubmitting } = signIn.formState;
  return (
    <div>
      <StepHeading id={AUTH_TITLE}>{t("admin.login.heading")}</StepHeading>
      <Lead>{t("admin.login.lead")}</Lead>
      <div className="-mt-2 mb-6 flex items-center gap-2.5 rounded-[14px] border border-line bg-sun-tint px-3.5 py-2.5 text-[13.5px] font-medium text-ink">
        <ShieldCheck aria-hidden className="size-5 shrink-0 text-ink" />
        <span>{t("admin.login.badge")}</span>
      </div>

      {banner && <AdminAuthBanner kind={banner} seconds={wait} />}

      <form id="form" noValidate onSubmit={onSignIn} className="grid">
        <div className="grid gap-2">
          <Label htmlFor="admin-email">{t("auth.email")}</Label>
          <Input
            id="admin-email"
            type="email"
            dir="ltr"
            autoComplete="username"
            required
            placeholder="admin@itqan.local"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby="admin-err-email"
            {...signIn.register("email")}
          />
          <FieldError id="admin-err-email">{errors.email && t("auth.emailError")}</FieldError>
        </div>
        <div className="mt-[18px] grid gap-2">
          <Label htmlFor="admin-pass">
            <span>{t("login.password")}</span>
            <Link href="/forgot-password" className="-my-[11px] py-[11px] text-sm font-medium text-blue">
              {t("admin.login.forgot")}
            </Link>
          </Label>
          <PasswordInput
            id="admin-pass"
            autoComplete="current-password"
            required
            aria-invalid={errors.password ? true : undefined}
            aria-describedby="admin-err-pass"
            {...signIn.register("password")}
          />
          <FieldError id="admin-err-pass">{errors.password && t("login.passwordError")}</FieldError>
        </div>
        <div className="mt-[26px] grid gap-3">
          <Button type="submit" busy={isSubmitting} disabled={banner === "limited"} className="w-full">
            {t("admin.login.submit")}
          </Button>
        </div>
      </form>
      <AuthFoot>
        <span>{t("admin.login.foot")}</span>
      </AuthFoot>
    </div>
  );
}
