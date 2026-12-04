"use client";

import type { QuestionDifficulty } from "@itqan/shared";
import { Check, Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Question } from "@/lib/questions";
import { cn } from "@/lib/utils";

// quizzes.html `.qlist .q`: one question with its type, difficulty and marks; the eye shows its choices.

/** quizzes.html DIFF: the chip colour of each difficulty. */
export const DIFF: Record<QuestionDifficulty, "ok" | "warn" | "bad"> = { easy: "ok", medium: "warn", hard: "bad" };

/** `.q .meta .chip`: smaller, without the dot. */
const meta = "min-h-[22px] text-xs before:hidden";

export function QuestionCard({
  question: q,
  n,
  onEdit,
  onDelete,
  deleteLabel,
  removed = false,
}: {
  question: Question;
  n: number;
  /** Left out in the quiz builder: a question is edited in its bank. */
  onEdit?: () => void;
  /** Left out when nothing may change (a published quiz). */
  onDelete?: () => void;
  deleteLabel?: string;
  /** Deleted from its bank since it was picked (the quiz builder). */
  removed?: boolean;
}) {
  const t = useTranslations("quizzes.question");
  const format = useFormatter();
  const [open, setOpen] = useState(false);
  const marks = Number(q.marks);
  const detailsId = `q-${q.id}-details`;
  return (
    <li
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2.5 rounded-[14px] max-phone:grid-cols-[auto_minmax(0,1fr)] border-2 bg-paper px-3.5 py-3",
        open ? "border-ink" : "border-line",
      )}
    >
      <span aria-hidden className="grid size-[30px] place-items-center rounded-full bg-ink text-[13px] font-semibold text-paper tabular-nums">
        {format.number(n)}
      </span>
      <div className="min-w-0">
        {/* Outside the paragraph, so dir="auto" follows the question's own language. */}
        <span className="sr-only">{t("number", { n })} </span>
        <p dir="auto" className="text-[14.5px] leading-[1.6] font-medium whitespace-pre-wrap">
          {q.text}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <Badge variant="off" className={meta}>
            {t(`type.${q.type}`)}
          </Badge>
          <Badge variant={DIFF[q.difficulty]} className={meta}>
            {t(`difficulty.${q.difficulty}`)}
          </Badge>
          <Badge variant="off" className={cn(meta, "tabular-nums")}>
            {t("marks", { marks })}
          </Badge>
          {removed && (
            <Badge variant="bad" className={meta}>
              {t("removed")}
            </Badge>
          )}
        </div>
      </div>
      {/* Phones: the buttons get their own row, so the question keeps the width. */}
      <div className="flex gap-0.5 max-phone:col-[2/-1] max-phone:-my-1.5 max-phone:-ms-2.5">
        <Button variant="icon" aria-label={t(open ? "hideChoices" : "showChoices")} aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen((o) => !o)}>
          {open ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
        </Button>
        {onEdit && (
          <Button variant="icon" aria-label={t("edit")} onClick={onEdit}>
            <Pencil aria-hidden />
          </Button>
        )}
        {onDelete && (
          <Button variant="icon" aria-label={deleteLabel ?? t("delete")} onClick={onDelete}>
            <Trash2 aria-hidden />
          </Button>
        )}
      </div>
      <div id={detailsId} hidden={!open} className="col-[2/-1] grid gap-2">
        <ul className="m-0 grid list-none gap-1.5 p-0">
          {q.options.map((o) => (
            <li
              key={o.id}
              dir="auto"
              className={cn("flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm", o.isCorrect ? "bg-mint-tint font-semibold" : "bg-[#FBF5E8]")}
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-[22px] flex-none place-items-center border-2",
                  q.type === "multiple" ? "rounded-md" : "rounded-full",
                  o.isCorrect ? "border-[#22694F] bg-[#22694F] text-white" : "border-ink-3",
                )}
              >
                {o.isCorrect && <Check className="size-3.5" />}
              </span>
              {o.text}
              {o.isCorrect && <span className="sr-only"> {t("correct")}</span>}
            </li>
          ))}
        </ul>
        {q.explanation && (
          <p dir="auto" className="rounded-[10px] border border-dashed border-[#D9C69A] px-3 py-2.5 text-[13px] whitespace-pre-wrap text-ink-2">
            {t("explanation", { text: q.explanation })}
          </p>
        )}
      </div>
    </li>
  );
}
