"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { useTranslations } from "next-intl";
import { setLocale } from "@/i18n/actions";
import type { Locale } from "@/i18n/locales";
import { Button } from "./button";

export function LanguageSwitch({ locale, className }: { locale: Locale; className?: string }) {
  const router = useRouter();
  const t = useTranslations("common");
  const [pending, startTransition] = useTransition();
  const nextLocale: Locale = locale === "ar" ? "en" : "ar";

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      aria-label={t("switchLanguageLabel")}
      className={className}
      onClick={() => {
        startTransition(async () => {
          await setLocale(nextLocale);
          router.refresh();
        });
      }}
    >
      <Languages className="size-4" aria-hidden="true" />
      <span>{t("switchLanguage")}</span>
    </Button>
  );
}
