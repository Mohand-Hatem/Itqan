"use client";

import { ClipboardCheck, LibraryBig } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";

/** quizzes.html `.tabs-top`: the quiz list and the question banks. */
export function QuizTabs({ current }: { current: "quizzes" | "banks" }) {
  const t = useTranslations("quizzes.tabs");
  const router = useRouter();
  return (
    <Segmented
      value={current}
      onValueChange={(v) => router.push(v === "banks" ? "/quizzes/banks" : "/quizzes")}
      aria-label={t("label")}
      className="mt-[22px]"
    >
      <SegmentedItem value="quizzes">
        <ClipboardCheck aria-hidden />
        {t("quizzes")}
      </SegmentedItem>
      <SegmentedItem value="banks">
        <LibraryBig aria-hidden />
        {t("banks")}
      </SegmentedItem>
    </Segmented>
  );
}
