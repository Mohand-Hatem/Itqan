"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Clock3, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callApi } from "@/lib/browser-api";
import { FieldError } from "./auth-fields";

const forgotSchema = z.object({
  email: z.string().trim().email(),
});

export function ForgotForm() {
  const t = useTranslations("forgot");
  const tAuth = useTranslations("auth");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [limited, setLimited] = useState(false);
  const [resent, setResent] = useState(false);
  const [resending, setResending] = useState(false);

  const form = useForm({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  async function requestReset(email: string): Promise<boolean> {
    try {
      const res = await callApi("/auth/request-password-reset", {
        email,
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (res.status === 429) {
        setLimited(true);
        setSentTo(null);
        return false;
      }
      if (res.status >= 300) {
        toast.error(tAuth("failed"));
        return false;
      }
      setLimited(false);
      return true;
    } catch {
      toast.error(tAuth("failed"));
      return false;
    }
  }

  const onSubmit = form.handleSubmit(async ({ email }) => {
    const clean = email.trim();
    if (!(await requestReset(clean))) return;
    setResent(false);
    setSentTo(clean);
  });

  if (sentTo) {
    return (
      <div className="space-y-5">
        <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Mail className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-[24px] font-bold text-primary">{t("sentTitle")}</h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            {t("sentBody", { email: sentTo })}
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
              const ok = await requestReset(sentTo);
              setResending(false);
              if (ok) setResent(true);
            }}
          >
            {resent ? t("resent") : t("resend")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSentTo(null);
              setResent(false);
            }}
          >
            {t("otherEmail")}
          </Button>
        </div>
        <div className="border-t border-border pt-4">
          <Link href="/login" className="text-[14.5px] font-semibold text-primary hover:underline underline-offset-4">
            {tAuth("backToSignIn")}
          </Link>
        </div>
      </div>
    );
  }

  const { errors, isSubmitting } = form.formState;

  return (
    <div>
      <div className="mb-6 space-y-1.5">
        <h1 className="font-display text-[26px] leading-[36px] font-bold text-primary sm:text-[30px]">
          {t("title")}
        </h1>
        <p className="text-[15px] leading-[25px] text-muted-foreground">{t("lead")}</p>
      </div>

      {limited ? (
        <Alert variant="warning" className="mb-5">
          <Clock3 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-display text-[15px] font-semibold">{t("limitedTitle")}</p>
            <p className="text-[14px]">{t("limitedBody")}</p>
          </div>
        </Alert>
      ) : null}

      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="forgot-email">{tAuth("email")}</Label>
          <Input
            id="forgot-email"
            type="email"
            dir="ltr"
            autoComplete="username"
            placeholder={tAuth("emailPlaceholder")}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby="err-forgot-email"
            {...form.register("email")}
          />
          <FieldError id="err-forgot-email">{errors.email && tAuth("emailError")}</FieldError>
        </div>

        <div className="pt-2">
          <Button type="submit" variant="primary" busy={isSubmitting} className="w-full">
            {t("submit")}
          </Button>
        </div>
      </form>

      <div className="mt-6 border-t border-border pt-5 text-center">
        <Link href="/login" className="text-[14.5px] font-semibold text-primary hover:underline underline-offset-4">
          {tAuth("backToSignIn")}
        </Link>
      </div>
    </div>
  );
}
