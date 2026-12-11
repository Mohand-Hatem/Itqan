"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { disableBrowserPush } from "@/lib/push";

/** Ends the session through the API (same origin behind Nginx), then goes to sign-in. */
export function useSignOut() {
  const router = useRouter();
  const t = useTranslations("shell");
  return async () => {
    try {
      await disableBrowserPush();
      const res = await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      if (!res.ok) throw new Error(`sign-out ${res.status}`);
    } catch {
      toast.error(t("signOutFailed"));
      return;
    }
    router.replace("/login");
    router.refresh();
  };
}
