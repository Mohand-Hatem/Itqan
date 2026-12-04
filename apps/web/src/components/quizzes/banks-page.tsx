"use client";

import type { QuestionDifficulty } from "@itqan/shared";
import { BookOpen, Globe, LibraryBig, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { EmptyState } from "@/components/states/empty-state";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { useAllCourses } from "@/lib/courses";
import { type BankGroup, type Question, type QuestionBank, groupBanks, useBankQuestions, useBanks } from "@/lib/questions";
import { cn } from "@/lib/utils";
import { DeleteQuestionDialog, NewBankDialog } from "./bank-dialogs";
import { QuestionCard } from "./question-card";
import { QuestionEditor } from "./question-editor";
import { QuizTabs } from "./quiz-tabs";

// quizzes.html, the "Question banks" view (step 8.2). The picked bank is in `?bank=`; the first one by default.

const FILTERS = ["all", "easy", "medium", "hard"] as const;
/** quizzes.html `.toolbar .btn`: 44px tall, 16px text. */
const toolbarBtn = "min-h-11 px-[18px] text-base";

export function BanksPage({ bankId }: { bankId: string | null }) {
  const t = useTranslations("quizzes");
  const router = useRouter();
  const banks = useBanks();
  const courses = useAllCourses();
  const groups = groupBanks(banks.data ?? [], courses.data ?? []);
  const ordered = groups.flatMap((g) => g.banks);
  const bank = ordered.find((b) => b.id === bankId) ?? ordered[0] ?? null;

  const [editor, setEditor] = useState<{ question?: Question } | null>(null);
  const [newBank, setNewBank] = useState(false);
  const pick = (id: string) => {
    setEditor(null);
    router.replace(`/quizzes/banks?bank=${id}`, { scroll: false });
  };

  const loading = banks.isPending || courses.isPending;
  const noBanks = banks.isSuccess && banks.data.length === 0;

  return (
    <>
      <QuizTabs current="banks" />

      <section aria-labelledby="t-banks">
        <div className="mt-[26px] mb-4 flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 id="t-banks" className="text-2xl font-extrabold max-tablet:text-[19px]">
              {t("banks.title")}
            </h2>
            <p className="text-sm text-ink-2">{t("banks.lead")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="light" className={toolbarBtn} onClick={() => setNewBank(true)}>
              <Plus aria-hidden />
              {t("banks.newBank")}
            </Button>
            {bank && (
              <Button className={toolbarBtn} onClick={() => setEditor({})}>
                <Plus aria-hidden />
                {t("banks.newQuestion")}
              </Button>
            )}
          </div>
        </div>

        {banks.isError || courses.isError ? (
          <Alert variant="danger">
            <AlertTitle>{t("banks.loadError")}</AlertTitle>
            <AlertDescription>
              <Button variant="light" size="sm" onClick={() => void Promise.all([banks.refetch(), courses.refetch()])}>
                {t("banks.retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : noBanks ? (
          <Card>
            <EmptyState
              icon={LibraryBig}
              title={t("banks.empty.title")}
              action={
                <Button className="mt-1.5" onClick={() => setNewBank(true)}>
                  <Plus aria-hidden />
                  {t("banks.empty.action")}
                </Button>
              }
            >
              {t("banks.empty.body")}
            </EmptyState>
          </Card>
        ) : (
          <div className="grid grid-cols-[300px_minmax(0,1fr)] items-start gap-[18px] max-[1150px]:grid-cols-[minmax(0,1fr)]">
            {loading ? (
              <>
                <Skeleton className="h-[260px] rounded-card" />
                <Skeleton className="h-[360px] rounded-card" />
              </>
            ) : (
              <>
                <BankList groups={groups} current={bank?.id ?? null} onPick={pick} />
                {bank && (
                  <div className="grid gap-3.5">
                    {editor && (
                      <QuestionEditor key={`${bank.id}:${editor.question?.id ?? "new"}`} bank={bank} question={editor.question} onClose={() => setEditor(null)} />
                    )}
                    <BankQuestions key={bank.id} bank={bank} onEdit={(q) => setEditor({ question: q })} />
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      <NewBankDialog open={newBank} onOpenChange={setNewBank} courses={courses.data ?? []} onCreated={(b) => pick(b.id)} />
    </>
  );
}

/** quizzes.html `.bank-list`: the banks under "Global" and each course's name. */
function BankList({ groups, current, onPick }: { groups: BankGroup[]; current: string | null; onPick: (id: string) => void }) {
  const t = useTranslations("quizzes.banks");
  const format = useFormatter();
  return (
    // A nav with the panel's look (Card is a section).
    <nav aria-label={t("listLabel")} className="sticky top-4 grid min-w-0 gap-1 rounded-card bg-paper px-5.5 py-5 text-ink shadow-card max-[1150px]:static">
      {groups.map((g, i) => (
        <div key={g.courseId ?? "global"} className="contents">
          <div className={cn("flex items-center gap-1.5 px-2.5 pt-3 pb-1 text-[12.5px] font-semibold text-ink-2 [&_svg]:size-[15px]", i === 0 && "pt-0")}>
            {g.courseId === null ? <Globe aria-hidden /> : <BookOpen aria-hidden />}
            {g.courseId === null ? t("global") : (g.title ?? t("otherCourse"))}
          </div>
          {g.banks.map((b) => (
            <button
              key={b.id}
              type="button"
              aria-current={b.id === current}
              onClick={() => onPick(b.id)}
              className="flex min-h-[46px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-start text-[14.5px] text-ink outline-none hover:bg-[#FFF8E8] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue aria-[current=true]:bg-sun-tint aria-[current=true]:font-semibold"
            >
              <span dir="auto" className="min-w-0">
                {b.title}
              </span>
              <span className="ms-auto text-[12.5px] font-medium text-ink-2 tabular-nums">{format.number(b.questionCount)}</span>
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}

/** The picked bank's questions, newest first, with the difficulty filter. */
function BankQuestions({ bank, onEdit }: { bank: QuestionBank; onEdit: (q: Question) => void }) {
  const t = useTranslations("quizzes.banks");
  const tq = useTranslations("quizzes.question");
  const [filter, setFilter] = useState<QuestionDifficulty | "all">("all");
  const list = useBankQuestions(bank.id, filter);
  const questions = list.data?.pages.flatMap((p) => p.items) ?? [];
  const [toDelete, setToDelete] = useState<Question | null>(null);

  return (
    <Card aria-labelledby="t-bq" className="grid gap-3.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <h3 id="t-bq" className="me-auto text-lg font-bold">
          <span dir="auto">{bank.title}</span> <span className="text-[15px] font-medium text-ink-2 tabular-nums">{t("count", { count: bank.questionCount })}</span>
        </h3>
        <Segmented value={filter} onValueChange={(v) => setFilter(v as typeof filter)} aria-label={t("filter")} className="max-w-full flex-wrap">
          {FILTERS.map((f) => (
            <SegmentedItem key={f} value={f}>
              {f === "all" ? t("all") : tq(`difficulty.${f}`)}
            </SegmentedItem>
          ))}
        </Segmented>
      </div>

      {list.isError ? (
        <Alert variant="danger">
          <AlertTitle>{t("questionsError")}</AlertTitle>
          <AlertDescription>
            <Button variant="light" size="sm" onClick={() => void list.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : list.isPending ? (
        <div className="grid gap-2.5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[84px] rounded-[14px]" />
          ))}
        </div>
      ) : questions.length === 0 ? (
        <p className="py-6 text-center text-ink-2">{filter === "all" ? t("noQuestions") : t("noMatch")}</p>
      ) : (
        <ol className="m-0 grid list-none gap-2.5 p-0">
          {questions.map((q, i) => (
            <QuestionCard key={q.id} question={q} n={i + 1} onEdit={() => onEdit(q)} onDelete={() => setToDelete(q)} />
          ))}
        </ol>
      )}
      {list.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="light" size="sm" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
            {t("more")}
          </Button>
        </div>
      )}

      <DeleteQuestionDialog question={toDelete} onOpenChange={(o) => !o && setToDelete(null)} />
    </Card>
  );
}
