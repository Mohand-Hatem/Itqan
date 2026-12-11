"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { PASSWORD_MIN_LENGTH, PASSWORD_TOO_SHORT } from "@itqan/shared";
import { CheckCircle2, Clock3, LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { callApi } from "@/lib/browser-api";
import { reasonOf } from "@/lib/sign-in";
import { FieldError, PasswordField } from "./auth-fields";

const resetSchema = z
  .object({
    newPassword: z.string().min(PASSWORD_MIN_LENGTH.student).max(128),
    repeat: z.string(),
  })
  .refine((v) => v.newPassword === v.repeat, { path: ["repeat"] });

export function ResetForm({ token }: { token: string | null }) {
  const t = useTranslations("reset");
  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const [state, setState] = useState<"form" | "expired" | "done">(token ? "form" : "expired");

  const form = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: { newPassword: "", repeat: "" },
  });

  const onSubmit = form.handleSubmit(async ({ newPassword }) => {
    try {
      const res = await callApi("/auth/reset-password", { newPassword, token });
      if (res.status < 300) {
        setState("done");
        return;
      }
      const code = reasonOf(res.body);
      if (code === "INVALID_TOKEN") {
        setState("expired");
      } else if (code === PASSWORD_TOO_SHORT) {
        form.setError("newPassword", { type: "min" }, { shouldFocus: true });
      } else {
        toast.error(tAuth("failed"));
      }
    } catch {
      toast.error(tAuth("failed"));
    }
  });

  if (state === "expired") {
    return (
      <div className="space-y-5">
        <div className="flex size-12 items-center justify-center rounded-xl bg-warning-bg text-warning-text">
          <Clock3 className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-[24px] font-bold text-primary">{t("expiredTitle")}</h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground">{t("expiredBody")}</p>
        </div>
        <div className="space-y-3 pt-1">
          <Button asChild variant="primary" className="w-full">
            <Link href="/forgot-password">{t("askNew")}</Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href="/login">{tAuth("backToSignIn")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (state === "done") {
    return (
      <div className="space-y-5">
        <div className="flex size-12 items-center justify-center rounded-xl bg-success/10 text-success">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-[24px] font-bold text-primary">{t("doneTitle")}</h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground">{t("doneBody")}</p>
        </div>
        <Button asChild variant="primary" className="w-full">
          <Link href="/login">{tCommon("signIn")}</Link>
        </Button>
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

      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="reset-new">{tAuth("newPassword")}</Label>
          <PasswordField
            id="reset-new"
            autoComplete="new-password"
            aria-invalid={errors.newPassword ? true : undefined}
            aria-describedby="err-reset-new"
            {...form.register("newPassword")}
          />
          <FieldError id="err-reset-new">{errors.newPassword && tAuth("passwordMin")}</FieldError>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reset-repeat">{tAuth("confirmPassword")}</Label>
          <PasswordField
            id="reset-repeat"
            autoComplete="new-password"
            aria-invalid={errors.repeat ? true : undefined}
            aria-describedby="err-reset-repeat"
            {...form.register("repeat")}
          />
          <FieldError id="err-reset-repeat">{errors.repeat && tAuth("passwordMismatch")}</FieldError>
        </div>

        <p className="flex items-start gap-2.5 rounded-lg bg-surface-low px-4 py-3 text-[14px] text-muted-foreground">
          <LogOut className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>{t("headsUp")}</span>
        </p>

        <div className="pt-2">
          <Button type="submit" variant="primary" busy={isSubmitting} className="w-full">
            {t("submit")}
          </Button>
        </div>
      </form>
    </div>
  );
}
