"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { AccessReasonCode, SupportRequestReason } from "@itqan/shared";
import { CheckCircle2, Clock3, MonitorSmartphone, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callApi } from "@/lib/browser-api";
import { reasonOf, type BlockedKind } from "@/lib/sign-in";
import { FieldError, PasswordField } from "./auth-fields";

const requestSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(256),
  message: z.string().trim().max(500).optional(),
});

type RequestOutcome = "form" | "sent" | "alreadyOpen" | "notNeeded";

export function BlockedView({
  initialKind,
  initialEmail = "",
  onBackToLogin,
}: {
  initialKind: BlockedKind;
  initialEmail?: string;
  onBackToLogin?: () => void;
}) {
  const t = useTranslations("blocked");
  const tAuth = useTranslations("auth");
  const [kind, setKind] = useState<BlockedKind>(initialKind);
  const [outcome, setOutcome] = useState<RequestOutcome>("form");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [offerDeviceChange, setOfferDeviceChange] = useState(false);

  const form = useForm({
    resolver: zodResolver(requestSchema),
    defaultValues: { email: initialEmail, password: "", message: "" },
  });

  const canSubmitRequest = kind === "deviceLimit" || kind === "sessionOther";

  const onSubmit = form.handleSubmit(async ({ email, password, message }) => {
    setErrorMsg(null);
    setOfferDeviceChange(false);
    const endpoint = kind === "deviceLimit" ? "/device-requests" : "/signout-requests";
    try {
      const res = await callApi(endpoint, {
        email: email.trim(),
        password,
        ...(message?.trim() ? { message: message.trim() } : {}),
      });
      if (res.status >= 200 && res.status < 300) {
        setOutcome("sent");
        return;
      }
      const reason = reasonOf(res.body);
      if (res.status === 401) {
        setErrorMsg(t("wrongPassword"));
      } else if (res.status === 429) {
        setErrorMsg(t("limited"));
      } else if (reason === SupportRequestReason.REQUEST_ALREADY_OPEN) {
        setOutcome("alreadyOpen");
      } else if (
        reason === SupportRequestReason.DEVICE_REQUEST_NOT_NEEDED ||
        reason === SupportRequestReason.SIGN_OUT_REQUEST_NOT_NEEDED
      ) {
        setOutcome("notNeeded");
      } else if (kind === "sessionOther" && reason === AccessReasonCode.DEVICE_LIMIT) {
        setOfferDeviceChange(true);
      } else {
        toast.error(tAuth("failed"));
      }
    } catch {
      toast.error(tAuth("failed"));
    }
  });

  const backAction = onBackToLogin ? (
    <Button type="button" variant="outline" onClick={onBackToLogin} className="w-full">
      {tAuth("backToSignIn")}
    </Button>
  ) : (
    <Button asChild variant="outline" className="w-full">
      <Link href="/login">{tAuth("backToSignIn")}</Link>
    </Button>
  );

  if (outcome === "sent") {
    return (
      <div className="space-y-5">
        <div className="flex size-12 items-center justify-center rounded-xl bg-success/10 text-success">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-[24px] font-bold text-primary">{t("requestSentTitle")}</h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            {kind === "deviceLimit" ? t("requestSentDeviceBody") : t("requestSentSignOutBody")}
          </p>
        </div>
        {backAction}
      </div>
    );
  }

  if (outcome === "alreadyOpen") {
    return (
      <div className="space-y-5">
        <div className="flex size-12 items-center justify-center rounded-xl bg-warning-bg text-warning-text">
          <Clock3 className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-[24px] font-bold text-primary">{t("alreadyOpenTitle")}</h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground">{t("alreadyOpenBody")}</p>
        </div>
        {backAction}
      </div>
    );
  }

  if (outcome === "notNeeded") {
    return (
      <div className="space-y-5">
        <div className="flex size-12 items-center justify-center rounded-xl bg-success/10 text-success">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-[24px] font-bold text-primary">{t("notNeededTitle")}</h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground">{t("notNeededBody")}</p>
        </div>
        {onBackToLogin ? (
          <Button type="button" variant="primary" onClick={onBackToLogin} className="w-full">
            {tAuth("backToSignIn")}
          </Button>
        ) : (
          <Button asChild variant="primary" className="w-full">
            <Link href="/login">{tAuth("backToSignIn")}</Link>
          </Button>
        )}
      </div>
    );
  }

  const { errors, isSubmitting } = form.formState;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex size-12 items-center justify-center rounded-xl bg-warning-bg text-warning-text">
          {canSubmitRequest || kind === "deviceRevoked" ? (
            <MonitorSmartphone className="size-6" aria-hidden="true" />
          ) : (
            <ShieldAlert className="size-6" aria-hidden="true" />
          )}
        </div>
        <h1 className="font-display text-[24px] leading-[34px] font-bold text-primary sm:text-[26px]">
          {t(`${kind}Title`)}
        </h1>
        <p className="text-[15px] leading-relaxed text-muted-foreground">{t(`${kind}Body`)}</p>
      </div>

      {errorMsg ? (
        <Alert variant="error">
          <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </Alert>
      ) : null}

      {offerDeviceChange ? (
        <Alert variant="warning">
          <MonitorSmartphone className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="space-y-2">
            <p className="text-[14px]">{t("deviceLimitBody")}</p>
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => {
                setKind("deviceLimit");
                setOfferDeviceChange(false);
                setErrorMsg(null);
              }}
            >
              {t("switchToDeviceRequest")}
            </Button>
          </div>
        </Alert>
      ) : null}

      {canSubmitRequest ? (
        <form noValidate onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="blk-email">{tAuth("email")}</Label>
            <Input
              id="blk-email"
              type="email"
              dir="ltr"
              autoComplete="username"
              placeholder={tAuth("emailPlaceholder")}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby="err-blk-email"
              {...form.register("email")}
            />
            <FieldError id="err-blk-email">{errors.email && tAuth("emailError")}</FieldError>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="blk-password">{tAuth("password")}</Label>
            <PasswordField
              id="blk-password"
              autoComplete="current-password"
              aria-invalid={errors.password ? true : undefined}
              aria-describedby="err-blk-password"
              {...form.register("password")}
            />
            <FieldError id="err-blk-password">{errors.password && tAuth("passwordRequired")}</FieldError>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="blk-message">{t("messageLabel")}</Label>
            <textarea
              id="blk-message"
              rows={3}
              maxLength={500}
              placeholder={t("messagePlaceholder")}
              className="flex w-full rounded-lg border border-control-border bg-surface px-3.5 py-2.5 text-[15px] text-foreground placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-accent/30"
              {...form.register("message")}
            />
          </div>

          <div className="space-y-3 pt-2">
            <Button type="submit" variant="accent" busy={isSubmitting} className="w-full">
              {kind === "deviceLimit" ? t("submitDeviceRequest") : t("submitSignOutRequest")}
            </Button>
            {backAction}
          </div>
        </form>
      ) : (
        <div className="space-y-3 pt-2">
          {kind === "deviceRevoked" ? (
            <Button
              type="button"
              variant="accent"
              className="w-full"
              onClick={() => {
                setKind("deviceLimit");
                setErrorMsg(null);
              }}
            >
              {t("submitDeviceRequest")}
            </Button>
          ) : null}
          {backAction}
        </div>
      )}
    </div>
  );
}
