"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { setLocale } from "@/i18n/actions";
import { localeOf } from "@/i18n/locales";

/** The language button (top bar and sign-in pages): switches ar ↔ en and remembers it in a cookie. */
export function LanguageSwitch({ className }: { className?: string }) {
  const t = useTranslations("shell");
  const locale = localeOf(useLocale());
  const router = useRouter();
  const [switching, startSwitch] = useTransition();
  return (
    <button
      type="button"
      lang={locale === "ar" ? "en" : "ar"}
      aria-busy={switching || undefined}
      onClick={() =>
        startSwitch(async () => {
          await setLocale(locale === "ar" ? "en" : "ar");
          router.refresh();
        })
      }
      className={className}
    >
      {t("switchLanguage")}
    </button>
  );
}
