"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PASSWORD_MIN_LENGTH, PASSWORD_TOO_SHORT } from "@itqan/shared";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { callApi } from "@/lib/browser-api";
import { reasonOf } from "@/lib/sign-in";
import { FieldError, PasswordField } from "./auth-fields";

const changeSchema = z
  .object({
    currentPassword: z.string().min(1).max(256),
    newPassword: z.string().min(PASSWORD_MIN_LENGTH.student).max(128),
    repeat: z.string(),
  })
  .refine((v) => v.newPassword === v.repeat, { path: ["repeat"] });

export function ChangePasswordForm() {
  const t = useTranslations("changePassword");
  const tAuth = useTranslations("auth");

  const form = useForm({
    resolver: zodResolver(changeSchema),
    defaultValues: { currentPassword: "", newPassword: "", repeat: "" },
  });

  const onSubmit = form.handleSubmit(async ({ currentPassword, newPassword }) => {
    try {
      const res = await callApi("/auth/change-password", {
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (res.status < 300) {
        toast.success(t("done"));
        window.location.assign("/learn");
        return;
      }
      if (res.status === 401) {
        window.location.assign("/login?reason=expired");
        return;
      }
      const code = reasonOf(res.body);
      if (code === "INVALID_PASSWORD") {
        form.setError("currentPassword", { type: "wrong" }, { shouldFocus: true });
      } else if (code === PASSWORD_TOO_SHORT) {
        form.setError("newPassword", { type: "min" }, { shouldFocus: true });
      } else {
        toast.error(tAuth("failed"));
      }
    } catch {
      toast.error(tAuth("failed"));
    }
  });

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
          <Label htmlFor="cp-current">{tAuth("currentPassword")}</Label>
          <PasswordField
            id="cp-current"
            autoComplete="current-password"
            aria-invalid={errors.currentPassword ? true : undefined}
            aria-describedby="err-cp-current"
            {...form.register("currentPassword")}
          />
          <FieldError id="err-cp-current">
            {errors.currentPassword &&
              (errors.currentPassword.type === "wrong" ? t("wrongCurrent") : tAuth("passwordRequired"))}
          </FieldError>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cp-new">{tAuth("newPassword")}</Label>
          <PasswordField
            id="cp-new"
            autoComplete="new-password"
            aria-invalid={errors.newPassword ? true : undefined}
            aria-describedby="err-cp-new"
            {...form.register("newPassword")}
          />
          <FieldError id="err-cp-new">{errors.newPassword && tAuth("passwordMin")}</FieldError>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cp-repeat">{tAuth("confirmPassword")}</Label>
          <PasswordField
            id="cp-repeat"
            autoComplete="new-password"
            aria-invalid={errors.repeat ? true : undefined}
            aria-describedby="err-cp-repeat"
            {...form.register("repeat")}
          />
          <FieldError id="err-cp-repeat">{errors.repeat && tAuth("passwordMismatch")}</FieldError>
        </div>

        <div className="pt-2">
          <Button type="submit" variant="primary" busy={isSubmitting} className="w-full">
            {t("submit")}
          </Button>
        </div>
      </form>
    </div>
  );
}
