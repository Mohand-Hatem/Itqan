"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogActions, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";
import { FilterTrigger } from "@/components/ui/filter";
import { Skeleton } from "@/components/ui/skeleton";
import { useAllCourses } from "@/lib/courses";
import { type Question, type QuestionBank, groupBanks, useBankQuestions, useBanks } from "@/lib/questions";
import { DIFF } from "./question-card";

// "Add from a bank" in the builder (not on the screen, which jumps to the banks view): tick questions from
// the global banks and this course's banks; the API refuses another course's.

export function BankPicker({
  open,
  onOpenChange,
  courseId,
  picked,
  onAdd,
  onCreateBank,
  onCreateQuestion,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseId: string;
  picked: readonly string[];
  onAdd: (questions: Question[]) => void;
  onCreateBank?: () => void;
  onCreateQuestion?: (bank: QuestionBank) => void;
}) {
  const t = useTranslations("quizzes.picker");
  const tq = useTranslations("quizzes.question");
  const banks = useBanks();
  const courses = useAllCourses();
  const groups = groupBanks(
    (banks.data ?? []).filter((b) => b.courseId === null || b.courseId === courseId),
    courses.data ?? [],
  );
  const usable = groups.flatMap((g) => g.banks);
  const [bankId, setBankId] = useState<string | null>(null);
  const bank = usable.find((b) => b.id === bankId) ?? usable[0] ?? null;
  const list = useBankQuestions(open ? (bank?.id ?? null) : null, "all");
  const questions = list.data?.pages.flatMap((p) => p.items) ?? [];
  const [ticked, setTicked] = useState<Question[]>([]);

  const close = (next: boolean) => {
    if (!next) setTicked([]);
    onOpenChange(next);
  };
  const toggle = (q: Question) => setTicked((s) => (s.some((x) => x.id === q.id) ? s.filter((x) => x.id !== q.id) : [...s, q]));

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="w-[min(680px,calc(100vw-32px))]">
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription className="text-[13.5px] text-ink-2">{t("hint")}</DialogDescription>
        {usable.length === 0 && banks.isSuccess ? (
          <div className="grid justify-items-center gap-3 py-5 text-center">
            <p className="text-ink-2">{t("noBanks")}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {onCreateBank && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    close(false);
                    onCreateBank();
                  }}
                >
                  <Plus aria-hidden />
                  {t("newBank")}
                </Button>
              )}
              <Button asChild variant="light" size="sm">
                <Link href="/quizzes/banks">{t("openBanks")}</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <DropdownMenu>
              <FilterTrigger label={t("bank")} value={bank?.title ?? ""} set={false} className="w-full justify-between [&>span:nth-child(2)]:me-auto" />
              <DropdownMenuContent align="start" aria-label={t("bank")}>
                <DropdownMenuRadioGroup value={bank?.id ?? ""} onValueChange={setBankId}>
                  {groups.map((g) => (
                    <div key={g.courseId ?? "global"}>
                      <DropdownMenuLabel>{g.courseId === null ? t("global") : <bdi>{g.title}</bdi>}</DropdownMenuLabel>
                      {g.banks.map((b) => (
                        <DropdownMenuRadioItem key={b.id} value={b.id}>
                          <bdi>{b.title}</bdi>
                          <span className="ms-auto text-[13px] text-ink-3 tabular-nums">{b.questionCount}</span>
                        </DropdownMenuRadioItem>
                      ))}
                    </div>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="grid max-h-[46dvh] gap-2 overflow-y-auto pe-1">
              {list.isPending && bank ? (
                [0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)
              ) : questions.length === 0 ? (
                <div className="grid justify-items-center gap-3 py-5 text-center">
                  <p className="text-ink-2">{t("emptyBank")}</p>
                  {bank && onCreateQuestion && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        close(false);
                        onCreateQuestion(bank);
                      }}
                    >
                      <Plus aria-hidden />
                      {t("newQuestion")}
                    </Button>
                  )}
                </div>
              ) : (
                questions.map((q) => {
                  const already = picked.includes(q.id);
                  const id = `pick-${q.id}`;
                  return (
                    <label
                      key={q.id}
                      htmlFor={id}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-line px-3.5 py-3 has-[[data-state=checked]]:border-ink has-[:disabled]:cursor-default has-[:disabled]:opacity-60"
                    >
                      <Checkbox
                        id={id}
                        className="mt-0.5"
                        checked={already || ticked.some((x) => x.id === q.id)}
                        disabled={already}
                        onCheckedChange={() => toggle(q)}
                      />
                      <span className="grid min-w-0 gap-1.5">
                        <span dir="auto" className="text-[14.5px] leading-[1.6] font-medium">
                          {q.text}
                        </span>
                        <span className="flex flex-wrap gap-1.5">
                          <Badge variant="off" className="min-h-[22px] text-xs before:hidden">
                            {tq(`type.${q.type}`)}
                          </Badge>
                          <Badge variant={DIFF[q.difficulty]} className="min-h-[22px] text-xs before:hidden">
                            {tq(`difficulty.${q.difficulty}`)}
                          </Badge>
                          <Badge variant="off" className="min-h-[22px] text-xs tabular-nums before:hidden">
                            {tq("marks", { marks: Number(q.marks) })}
                          </Badge>
                          {already && <span className="text-xs text-ink-2">{t("already")}</span>}
                        </span>
                      </span>
                    </label>
                  );
                })
              )}
              {list.hasNextPage && (
                <div className="flex justify-center">
                  <Button variant="light" size="sm" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
                    {t("more")}
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
        <DialogActions>
          <DialogClose asChild>
            <Button type="button" variant="ghost">
              {t("cancel")}
            </Button>
          </DialogClose>
          <Button
            disabled={ticked.length === 0}
            onClick={() => {
              onAdd(ticked);
              close(false);
            }}
          >
            {t("add", { count: ticked.length })}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
