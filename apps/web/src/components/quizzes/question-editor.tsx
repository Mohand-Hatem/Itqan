"use client";

import type { QuestionDifficulty, QuestionType } from "@itqan/shared";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { FieldError } from "@/components/auth/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import {
  type Question,
  type QuestionDraft,
  type QuestionField,
  draftOf,
  emptyDraft,
  questionErrors,
  refusalField,
  useQuestionChange,
  withType,
} from "@/lib/questions";
import { cn } from "@/lib/utils";
import { useQuizToast } from "./quiz-toast";

// quizzes.html `#q-editor`: a new question, or (with `question`) the stored one, above the bank's list.

const TYPES: QuestionType[] = ["single", "multiple", "true_false"];
const DIFFICULTIES: QuestionDifficulty[] = ["easy", "medium", "hard"];
const textarea =
  "w-full resize-y rounded-ctl border-2 border-line bg-paper px-4 py-3 text-[15px] leading-[1.6] text-ink caret-coral outline-none placeholder:text-ink-3 hover:border-[#d9c69a] focus:border-ink focus:bg-white focus:shadow-[0_0_0_4px_var(--sun-tint)] aria-invalid:border-coral aria-invalid:shadow-[0_0_0_4px_var(--coral-tint)]";
const field = "grid content-start gap-2";

export function QuestionEditor({
  bank,
  question,
  onSaved,
  onClose,
}: {
  bank: { id: string; title: string };
  question?: Question;
  onSaved?: (question: Question) => void;
  onClose: () => void;
}) {
  const t = useTranslations("quizzes.editor");
  const tf = useTranslations("quizzes.tf");
  const words = { true: tf("true"), false: tf("false") };
  const [draft, setDraft] = useState<QuestionDraft>(() => (question ? draftOf(question) : emptyDraft(words)));
  const [tried, setTried] = useState(false);
  const [refused, setRefused] = useState<QuestionField | null>(null);
  const change = useQuestionChange();
  const note = useQuizToast();
  const form = useRef<HTMLFormElement>(null);

  // The editor opens with the question text ready to type.
  useEffect(() => form.current?.querySelector<HTMLElement>("#qe-text")?.focus(), []);

  const errors = tried ? questionErrors(draft) : new Set<QuestionField>();
  if (refused) errors.add(refused);
  const edit = (next: QuestionDraft) => {
    setDraft(next);
    setRefused(null);
  };
  const setOption = (i: number, o: Partial<QuestionDraft["options"][number]>) =>
    edit({ ...draft, options: draft.options.map((x, j) => (j === i ? { ...x, ...o } : draft.type !== "multiple" && o.isCorrect ? { ...x, isCorrect: false } : x)) });

  const focusFirst = (bad: Set<QuestionField>) => {
    const id = bad.has("text") ? "qe-text" : bad.has("options") ? "qe-opt-0" : bad.has("correct") ? "qe-ok-0" : bad.has("marks") ? "qe-marks" : null;
    if (id) form.current?.querySelector<HTMLElement>(`#${id}`)?.focus();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    const bad = questionErrors(draft);
    if (bad.size) return focusFirst(bad);
    change.mutate(question ? { kind: "edit", id: question.id, draft } : { kind: "create", bankId: bank.id, draft }, {
      onSuccess: (saved) => {
        note.done("saved");
        if (saved && typeof saved === "object" && "text" in saved) onSaved?.(saved as Question);
        onClose();
      },
      onError: (err) => {
        const f = refusalField(err);
        if (f) {
          setRefused(f);
          focusFirst(new Set([f]));
        } else note.failed(err);
      },
    });
  };

  const err = (f: QuestionField) => (errors.has(f) ? { "aria-invalid": true as const, "aria-describedby": `err-qe-${f}` } : {});
  const fixed = draft.type === "true_false";
  const choicesError = errors.has("options") ? "options" : errors.has("correct") ? "correct" : null;

  return (
    <Card className="border-2 border-ink">
      <form ref={form} noValidate onSubmit={submit} aria-labelledby="t-qe" className="grid gap-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 id="t-qe" className="me-auto text-lg font-bold">
            {t(question ? "editTitle" : "newTitle")}
          </h3>
          <Badge variant="off">{bank.title}</Badge>
        </div>

        <Segmented
          value={draft.type}
          onValueChange={(v) => edit(withType(draft, v as QuestionType, words))}
          aria-label={t("typeLabel")}
          className="flex w-fit max-w-full flex-wrap"
        >
          {TYPES.map((ty) => (
            <SegmentedItem key={ty} value={ty}>
              {t(`type.${ty}`)}
            </SegmentedItem>
          ))}
        </Segmented>

        <div className={field}>
          <Label htmlFor="qe-text">{t("text")}</Label>
          <textarea
            id="qe-text"
            dir="auto"
            value={draft.text}
            onChange={(e) => edit({ ...draft, text: e.target.value })}
            placeholder={t("textPlaceholder")}
            maxLength={10000}
            className={cn(textarea, "min-h-20")}
            {...err("text")}
          />
          <FieldError id="err-qe-text">{errors.has("text") && t("textError")}</FieldError>
        </div>

        <div role="group" aria-labelledby="qe-choices" aria-describedby={choicesError ? `err-qe-${choicesError}` : undefined} className={field}>
          <div className="flex items-center justify-between gap-3 text-[15px] font-semibold">
            <span id="qe-choices">{t(draft.type === "multiple" ? "choicesMany" : "choices")}</span>
              {!fixed && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-9"
                  onClick={() => {
                    edit({ ...draft, options: [...draft.options, { text: "", isCorrect: false }] });
                    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(`#qe-opt-${draft.options.length}`)?.focus());
                  }}
                >
                  {t("addChoice")}
                </Button>
              )}
          </div>
          <div className="grid gap-2">
            {draft.options.map((o, i) => (
              <div key={i} className="flex items-center gap-2.5">
                <input
                  id={`qe-ok-${i}`}
                  type={draft.type === "multiple" ? "checkbox" : "radio"}
                  name="qe-correct"
                  checked={o.isCorrect}
                  onChange={(e) => setOption(i, { isCorrect: draft.type === "multiple" ? e.target.checked : true })}
                  aria-label={t("choiceCorrect", { n: i + 1 })}
                  className="m-0 size-[22px] flex-none accent-[#22694F]"
                />
                <Input
                  id={`qe-opt-${i}`}
                  dir="auto"
                  value={o.text}
                  readOnly={fixed}
                  onChange={(e) => setOption(i, { text: e.target.value })}
                  placeholder={t("choice", { n: i + 1 })}
                  aria-label={t("choice", { n: i + 1 })}
                  maxLength={1000}
                  className="min-h-11 text-[14.5px]"
                  aria-invalid={(errors.has("options") && i < 2 && !o.text.trim()) || undefined}
                />
              </div>
            ))}
          </div>
          <FieldError id="err-qe-options">{errors.has("options") && t("optionsError")}</FieldError>
          <FieldError id="err-qe-correct">{errors.has("correct") && t(draft.type === "multiple" ? "correctErrorMany" : "correctError")}</FieldError>
        </div>

        <div className="grid grid-cols-[120px_minmax(0,1fr)] items-end gap-2.5 max-phone:grid-cols-1">
          <div className={field}>
            <Label htmlFor="qe-marks">{t("marks")}</Label>
            <Input
              id="qe-marks"
              type="number"
              inputMode="decimal"
              min={0.5}
              step={0.5}
              value={draft.marks}
              onChange={(e) => edit({ ...draft, marks: e.target.value })}
              className="min-h-11 tabular-nums max-phone:w-[120px]"
              {...err("marks")}
            />
          </div>
          <div className={field}>
            <span id="qe-diff" className="text-[15px] font-semibold">
              {t("difficulty")}
            </span>
            <Segmented
              value={draft.difficulty}
              onValueChange={(v) => edit({ ...draft, difficulty: v as QuestionDifficulty })}
              aria-labelledby="qe-diff"
              className="w-fit"
            >
              {DIFFICULTIES.map((d) => (
                <SegmentedItem key={d} value={d}>
                  {t(`level.${d}`)}
                </SegmentedItem>
              ))}
            </Segmented>
          </div>
        </div>
        <FieldError id="err-qe-marks">{errors.has("marks") && t("marksError")}</FieldError>

        <div className={field}>
          <Label htmlFor="qe-exp">
            {t("explanation")}
            <span className="text-[13px] font-normal text-ink-2">{t("explanationHint")}</span>
          </Label>
          <textarea
            id="qe-exp"
            dir="auto"
            value={draft.explanation}
            onChange={(e) => edit({ ...draft, explanation: e.target.value })}
            placeholder={t("explanationPlaceholder")}
            className={cn(textarea, "min-h-15")}
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2.5">
          <Button type="button" variant="ghost" className="min-h-11 text-[15.5px]" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" busy={change.isPending} className="min-h-11 text-[15.5px]">
            {t("save")}
          </Button>
        </div>
      </form>
    </Card>
  );
}
