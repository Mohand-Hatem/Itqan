"use client";

import { useTranslations } from "next-intl";
import { Check, Clock3, Lock, LogOut, Mail, TriangleAlert, type LucideIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { Banner } from "@/lib/sign-in";

// login.html banners: tone, icon, and whether it interrupts (alert) or just informs (status).
const LOOK: Record<Banner, { variant: "default" | "danger" | "ok"; icon: LucideIcon; role: "alert" | "status" }> = {
  wrong: { variant: "danger", icon: TriangleAlert, role: "alert" },
  suspended: { variant: "danger", icon: Lock, role: "alert" },
  pending: { variant: "default", icon: Mail, role: "alert" },
  limited: { variant: "default", icon: Clock3, role: "alert" },
  paused: { variant: "danger", icon: Lock, role: "alert" },
  staffOnly: { variant: "danger", icon: Lock, role: "alert" },
  expired: { variant: "default", icon: Clock3, role: "status" },
  revoked: { variant: "danger", icon: LogOut, role: "alert" },
  ok: { variant: "ok", icon: Check, role: "status" },
};

/** One sign-in banner. `seconds` fills the "too many tries" wait; `children` is its button, if any. */
export function AuthBanner({ kind, seconds = 0, children }: { kind: Banner; seconds?: number; children?: React.ReactNode }) {
  const t = useTranslations("login.banners");
  const { variant, icon: Icon, role } = LOOK[kind];
  return (
    <Alert variant={variant} role={role} className="mb-[22px]">
      <Icon aria-hidden className={variant === "danger" ? "mt-0.5 size-[26px] text-[#b8341a]" : "mt-0.5 size-[26px]"} />
      <AlertTitle>{t(`${kind}.title`)}</AlertTitle>
      <AlertDescription>
        <p>
          {kind === "limited"
            ? t.rich("limited.body", { seconds, b: (n) => <b className="font-bold tabular-nums">{n}</b> })
            : t(`${kind}.body`)}
        </p>
        {children}
      </AlertDescription>
    </Alert>
  );
}
