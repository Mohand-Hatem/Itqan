"use client";

import * as React from "react";
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Eye,
  EyeOff,
  ExternalLink,
  Info,
  Mail,
  ShieldAlert,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { StudentBanner } from "@/lib/sign-in";

export function FieldError({ id, children }: { id: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1 flex items-center gap-1.5 text-[13.5px] font-medium text-error">
      <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** Password input with physical-right eye button inside a dir="ltr" wrapper (matches 10R.4 fix). */
export const PasswordField = React.forwardRef<HTMLInputElement, Omit<React.ComponentProps<"input">, "type">>(
  function PasswordField({ className, ...props }, ref) {
    const t = useTranslations("auth");
    const [visible, setVisible] = useState(false);

    return (
      <div dir="ltr" className="relative">
        <Input
          ref={ref}
          type={visible ? "text" : "password"}
          className={`pe-12 ${className ?? ""}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t("hidePassword") : t("showPassword")}
          className="absolute inset-y-0 end-0 inline-flex w-11 cursor-pointer items-center justify-center rounded-e-lg text-muted-foreground hover:text-foreground"
        >
          {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </div>
    );
  },
);

export function AuthBanner({
  banner,
  primaryHost,
  waitSeconds,
  onResendVerify,
  resending,
  resent,
}: {
  banner: StudentBanner;
  primaryHost?: string | null;
  waitSeconds?: number;
  onResendVerify?: () => void;
  resending?: boolean;
  resent?: boolean;
}) {
  const t = useTranslations("login");

  const tone: "error" | "warning" | "success" | "default" =
    banner === "verified" || banner === "signedOut"
      ? "success"
      : banner === "pending" || banner === "limited" || banner === "paused" || banner === "primaryDomain" || banner === "expired"
        ? "warning"
        : banner === "useDashboard" || banner === "adminOnly"
          ? "default"
          : "error";

  const Icon =
    tone === "success"
      ? CheckCircle2
      : banner === "pending"
        ? Mail
        : banner === "limited"
          ? Clock3
          : tone === "default"
            ? Info
            : ShieldAlert;

  const primaryUrl =
    primaryHost && typeof window !== "undefined"
      ? `${window.location.protocol}//${primaryHost}${window.location.port ? `:${window.location.port}` : ""}/login`
      : primaryHost
        ? `https://${primaryHost}/login`
        : null;

  return (
    <Alert variant={tone} className="mb-6">
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="space-y-2">
        <p className="font-display text-[15px] font-semibold">{t(`banners.${banner}Title`)}</p>
        <p className="text-[14px] leading-relaxed">{t(`banners.${banner}Body`)}</p>

        {banner === "limited" && waitSeconds && waitSeconds > 0 ? (
          <p className="font-code text-[13px] font-medium nums">{t("waitSeconds", { seconds: waitSeconds })}</p>
        ) : null}

        {banner === "pending" && onResendVerify ? (
          <div className="pt-1">
            <Button type="button" size="sm" variant="outline" busy={resending} disabled={resent} onClick={onResendVerify}>
              {resent ? t("resentVerify") : t("resendVerify")}
            </Button>
          </div>
        ) : null}

        {banner === "primaryDomain" && primaryUrl && primaryHost ? (
          <div className="pt-1">
            <a
              href={primaryUrl}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-primary px-3.5 text-[14px] font-semibold text-on-primary hover:bg-primary-hover"
            >
              <span dir="ltr">{t("primaryDomainCta", { host: primaryHost })}</span>
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          </div>
        ) : null}
      </div>
    </Alert>
  );
}
