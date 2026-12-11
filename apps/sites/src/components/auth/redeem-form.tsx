"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { PASSWORD_MIN_LENGTH } from "@itqan/shared";
import { AlertCircle, KeyRound, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callApi } from "@/lib/browser-api";
import { formatAccessCode, isCompleteAccessCode } from "@/lib/code-format";
import { reasonOf } from "@/lib/sign-in";
import { FieldError, PasswordField } from "./auth-fields";

const redeemSchema = z
  .object({
    code: z.string().refine(isCompleteAccessCode),
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email(),
    password: z.string().min(PASSWORD_MIN_LENGTH.student).max(100),
    repeat: z.string(),
    phone: z.string().trim().max(40).optional(),
    acceptedTerms: z.boolean().refine((v) => v === true),
  })
  .refine((v) => v.password === v.repeat, { path: ["repeat"] });

export function RedeemForm() {
  const t = useTranslations("redeem");
  const tAuth = useTranslations("auth");
  const tLogin = useTranslations("login");
  const tPublic = useTranslations("public");
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  const form = useForm({
    resolver: zodResolver(redeemSchema),
    defaultValues: {
      code: "",
      name: "",
      email: "",
      password: "",
      repeat: "",
      phone: "",
      acceptedTerms: false,
    },
  });

  const codeField = form.register("code");

  const onSubmit = form.handleSubmit(async ({ code, name, email, password, phone }) => {
    setBannerError(null);
    try {
      const res = await callApi("/register-with-code", {
        code: formatAccessCode(code),
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        ...(phone?.trim() ? { phone: phone.trim() } : {}),
      });
      if (res.status < 300) {
        setRegisteredEmail(email.trim().toLowerCase());
        return;
      }
      if (res.status === 429) {
        setBannerError(t("limited"));
        return;
      }
      const reason = reasonOf(res.body);
      if (reason === "CODE_NOT_FOUND" || reason === "CODE_NOT_AVAILABLE") {
        setBannerError(t("codeNotAvailable"));
      } else if (reason === "USER_ALREADY_EXISTS" || reason === "EMAIL_NOT_AVAILABLE") {
        setBannerError(t("userExists"));
      } else {
        toast.error(tAuth("failed"));
      }
    } catch {
      toast.error(tAuth("failed"));
    }
  });

  if (registeredEmail) {
    return (
      <div className="space-y-5">
        <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Mail className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-[24px] font-bold text-primary">{t("verifyTitle")}</h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            {t("verifyBody", { email: registeredEmail })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            busy={resending}
            disabled={resent}
            onClick={async () => {
              setResending(true);
              try {
                const res = await callApi("/auth/send-verification-email", {
                  email: registeredEmail,
                  callbackURL: `${window.location.origin}/login?reason=verified`,
                });
                if (res.status < 300) setResent(true);
                else toast.error(tAuth("failed"));
              } catch {
                toast.error(tAuth("failed"));
              } finally {
                setResending(false);
              }
            }}
          >
            {resent ? tLogin("resentVerify") : tLogin("resendVerify")}
          </Button>
          <Button asChild variant="primary" size="sm">
            <Link href="/login">{tAuth("backToSignIn")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const { errors, isSubmitting } = form.formState;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-[26px] leading-[36px] font-bold text-foreground sm:text-[28px]">
            {t("title")}
          </h1>
          <p className="text-[14.5px] leading-[24px] text-muted-foreground">{t("lead")}</p>
        </div>

        <nav
          aria-label={tAuth("tabs.label")}
          className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-low p-1"
        >
          <Link
            href="/login"
            className="inline-flex min-h-9 items-center rounded-md px-3.5 font-display text-[13px] font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            {tAuth("tabs.login")}
          </Link>
          <span
            aria-current="page"
            className="inline-flex min-h-9 items-center rounded-md bg-primary px-3.5 font-display text-[13px] font-semibold text-on-primary shadow-xs"
          >
            {tAuth("tabs.code")}
          </span>
        </nav>
      </div>

      {bannerError ? (
        <Alert variant="error" className="mb-5">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <span>{bannerError}</span>
        </Alert>
      ) : null}

      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="rd-code">{t("codeLabel")}</Label>
          <Input
            id="rd-code"
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            placeholder={t("codePlaceholder")}
            className="font-code text-center text-[17px] tracking-widest uppercase"
            aria-invalid={errors.code ? true : undefined}
            aria-describedby="err-rd-code"
            {...codeField}
            onChange={(e) => {
              const formatted = formatAccessCode(e.target.value);
              e.target.value = formatted;
              form.setValue("code", formatted, { shouldValidate: form.formState.isSubmitted });
            }}
          />
          <FieldError id="err-rd-code">{errors.code && t("codeError")}</FieldError>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rd-name">{tAuth("fullName")}</Label>
          <Input
            id="rd-name"
            autoComplete="name"
            maxLength={100}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby="err-rd-name"
            {...form.register("name")}
          />
          <FieldError id="err-rd-name">{errors.name && tAuth("nameError")}</FieldError>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rd-email">{tAuth("email")}</Label>
          <Input
            id="rd-email"
            type="email"
            dir="ltr"
            autoComplete="email"
            placeholder={tAuth("emailPlaceholder")}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby="err-rd-email"
            {...form.register("email")}
          />
          <FieldError id="err-rd-email">{errors.email && tAuth("emailError")}</FieldError>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rd-phone">{tAuth("phoneOptional")}</Label>
          <Input id="rd-phone" type="tel" dir="ltr" autoComplete="tel" maxLength={40} {...form.register("phone")} />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="rd-pass">{tAuth("password")}</Label>
            <PasswordField
              id="rd-pass"
              autoComplete="new-password"
              aria-invalid={errors.password ? true : undefined}
              aria-describedby="err-rd-pass"
              {...form.register("password")}
            />
            <FieldError id="err-rd-pass">{errors.password && tAuth("passwordMin")}</FieldError>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rd-repeat">{tAuth("confirmPassword")}</Label>
            <PasswordField
              id="rd-repeat"
              autoComplete="new-password"
              aria-invalid={errors.repeat ? true : undefined}
              aria-describedby="err-rd-repeat"
              {...form.register("repeat")}
            />
            <FieldError id="err-rd-repeat">{errors.repeat && tAuth("passwordMismatch")}</FieldError>
          </div>
        </div>

        <div className="pt-1">
          <label className="flex cursor-pointer items-start gap-2.5 text-[14px] leading-relaxed text-foreground">
            <input
              type="checkbox"
              className="mt-1 size-5 shrink-0 rounded border-control-border accent-primary"
              aria-invalid={errors.acceptedTerms ? true : undefined}
              aria-describedby="err-rd-terms"
              {...form.register("acceptedTerms")}
            />
            <span>
              {t("termsPrefix")}{" "}
              <Link href="/terms" target="_blank" className="font-medium text-primary underline underline-offset-4">
                {tPublic("terms")}
              </Link>{" "}
              {t("termsAnd")}{" "}
              <Link href="/privacy" target="_blank" className="font-medium text-primary underline underline-offset-4">
                {tPublic("privacy")}
              </Link>
            </span>
          </label>
          <FieldError id="err-rd-terms">{errors.acceptedTerms && t("termsError")}</FieldError>
        </div>

        <div className="pt-2">
          <Button type="submit" variant="primary" busy={isSubmitting} className="w-full">
            <span>{t("submit")}</span>
            <KeyRound className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-5 text-[14px]">
        <span className="text-muted-foreground">{t("alreadyHaveAccount")}</span>
        <Link
          href="/login"
          className="font-display font-semibold text-primary underline-offset-4 hover:underline"
        >
          {t("signInToRedeem")}
        </Link>
      </div>
    </div>
  );
}
