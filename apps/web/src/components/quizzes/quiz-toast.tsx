"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ApiError } from "@/lib/browser-api";

type Done = "saved" | "deleted" | "bankCreated" | "quizSaved" | "quizPublished" | "quizDeleted" | "released" | "extended" | "moved" | "reviewOpened";

/** A toast for a finished change, or "didn't go through" (401/403 are handled by the query client). */
export function useQuizToast() {
  const t = useTranslations("quizzes.toast");
  return {
    done: (key: Done, values?: Record<string, string | number>) => toast(t(key, values), { icon: <Check /> }),
    failed: (e: unknown) => {
      if (!(e instanceof ApiError && (e.status === 401 || e.status === 403))) toast(t("failed"));
    },
  };
}
