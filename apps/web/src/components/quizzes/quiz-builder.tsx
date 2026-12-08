"use client";

import type { QuizSelection } from "@itqan/shared";
import { Check, ChevronRight, LibraryBig, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { FieldError } from "@/components/auth/fields";
import { ErrorState } from "@/components/states/error-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";
import { FilterTrigger } from "@/components/ui/filter";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/browser-api";
import { useTree } from "@/lib/content";
import { useAllCourses } from "@/lib/courses";
import { type Question, type QuestionBank, groupBanks, useBanks } from "@/lib/questions";
import {
  type Quiz,
  type QuizDraft,
  type QuizField,
  draftOfQuiz,
  emptyQuiz,
  partsOf,
  quizBody,
  quizErrors,
  quizPatch,
  quizRefusal,
  quizStatus,
  toggleTarget,
  useQuiz,
  useQuizChange,
} from "@/lib/quizzes";
import { cn } from "@/lib/utils";
import { NewBankDialog } from "./bank-dialogs";
import { BankPicker } from "./bank-picker";
import { QuestionCard } from "./question-card";
import { QuestionEditor } from "./question-editor";
import { QuizSettings } from "./quiz-settings";
import { useQuizToast } from "./quiz-toast";

// quizzes.html, the builder (step 8.4): /quizzes/new (nothing saved until "Save as draft") and /quizzes/[id].

const ST = { live: "ok", scheduled: "info", awaiting: "bad", released: "off", draft: "warn" } as const;
/** The field each error moves focus to, in the order they read. */
const FOCUS: [QuizField, string][] = [
  ["title", "qz-title"],
  ["course", "qz-course"],
  ["targets", "qz-part-0"],
  ["questions", "qz-add"],
  ["banks", "qz-bank-0"],
  ["randomCount", "qz-count"],
  ["opensAt", "qz-opens"],
  ["closesAt", "qz-closes"],
  ["durationMin", "qz-dur"],
  ["graceSec", "qz-grace"],
  ["maxAttempts", "qz-att"],
  ["passMark", "qz-pass"],
];
const panel = "grid min-w-0 grid-cols-1 gap-3.5";
const pick =
  "relative grid cursor-pointer gap-1 rounded-[14px] border-2 border-line bg-paper py-3.5 ps-[46px] pe-4 transition-colors duration-150 hover:border-[#D9C69A] has-[:checked]:border-ink has-[:checked]:bg-[#FFFBF0] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue";
const partsBox = "grid gap-1.5 rounded-xl bg-[#FBF5E8] p-3";
const partRow = "flex min-h-9 cursor-pointer items-center gap-2.5 text-sm";

export function QuizBuilder({ id }: { id: string | null }) {
  const quiz = useQuiz(id);
  if (id === null) return <Builder quiz={null} />;
  if (quiz.isError) return <ErrorState kind={quiz.error instanceof ApiError && quiz.error.status === 404 ? 404 : 500} onRetry={() => void quiz.refetch()} />;
  if (!quiz.data)
    return (
      <div className="mt-[22px] grid gap-4">
        <Skeleton className="h-16 rounded-card" />
        <Skeleton className="h-[420px] rounded-card" />
      </div>
    );
  // Saving reloads the quiz; the new version starts a fresh form.
  return <Builder key={quiz.data.updatedAt} quiz={quiz.data} />;
}

function Builder({ quiz }: { quiz: Quiz | null }) {
  const t = useTranslations("quizzes.builder");
  const te = useTranslations("quizzes.errors");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const router = useRouter();
  const courses = useAllCourses();
  const banks = useBanks();
  const change = useQuizChange();
  const note = useQuizToast();
  const root = useRef<HTMLDivElement>(null);

  const [d, setD] = useState<QuizDraft>(() => (quiz ? draftOfQuiz(quiz) : emptyQuiz()));
  const [tried, setTried] = useState<"save" | "publish" | null>(null);
  const [refused, setRefused] = useState<QuizField | null>(null);
  const [picker, setPicker] = useState(false);
  const [newBankOpen, setNewBankOpen] = useState(false);
  const [openEditorAfterBank, setOpenEditorAfterBank] = useState(false);
  const [editorBank, setEditorBank] = useState<{ id: string; title: string } | null>(null);
  // What the hand-picked list shows: the saved questions' details, then anything added from a bank.
  const [known, setKnown] = useState<Record<string, Question & { removed?: boolean }>>(() =>
    Object.fromEntries(
      (quiz?.questions ?? []).flatMap((x) => (x.question ? [[x.questionId, { id: x.questionId, ...x.question }]] : [])),
    ),
  );

  const locked = Boolean(quiz?.publishedAt);
  const edit = (patch: Partial<QuizDraft>) => {
    setD((x) => ({ ...x, ...patch }));
    setRefused(null);
  };
  const courseBanks = (banks.data ?? []).filter((b) => b.courseId === null || b.courseId === d.courseId);
  const groupedCourseBanks = groupBanks(courseBanks, courses.data ?? []);
  const startNewQuestion = (targetBank?: QuestionBank) => {
    const bank = targetBank ?? courseBanks[0] ?? null;
    if (bank) {
      setEditorBank({ id: bank.id, title: bank.title });
    } else {
      setOpenEditorAfterBank(true);
      setNewBankOpen(true);
    }
  };
  const available = courseBanks.filter((b) => d.randomBankIds.includes(b.id)).reduce((n, b) => n + b.questionCount, 0);
  const check = (publishing: boolean) => {
    const all = quizErrors(d, { available, publishing });
    // Published: only the times are sent, so only they are checked.
    return locked ? new Set([...all].filter((f) => f === "opensAt" || f === "closesAt")) : all;
  };
  const errors = tried ? check(tried === "publish") : new Set<QuizField>();
  if (refused) errors.add(refused);
  const field = (f: QuizField) => (errors.has(f) ? { "aria-invalid": true as const, "aria-describedby": `err-qz-${f}` } : {});
  const focusFirst = (bad: Set<QuizField>) => {
    const target = FOCUS.find(([f]) => bad.has(f))?.[1];
    if (target) root.current?.querySelector<HTMLElement>(`#${target}`)?.focus();
  };

  const run = async (publish: boolean) => {
    setTried(publish ? "publish" : "save");
    const bad = check(publish);
    if (bad.size) return focusFirst(bad);
    try {
      if (locked) {
        await change.mutateAsync({ kind: "edit", id: quiz!.id, body: quizPatch(d, true) });
        return note.done("quizSaved");
      }
      const saved = quiz
        ? await change.mutateAsync({ kind: "edit", id: quiz.id, body: quizPatch(d, false) })
        : await change.mutateAsync({ kind: "create", body: quizBody(d) });
      if (publish) await change.mutateAsync({ kind: "publish", id: saved.id });
      note.done(publish ? "quizPublished" : "quizSaved");
      if (!quiz) router.replace(`/quizzes/${saved.id}`);
    } catch (err) {
      const f = quizRefusal(err);
      if (f) {
        setRefused(f);
        focusFirst(new Set([f]));
      } else note.failed(err);
    }
  };

  const courseTitle = courses.data?.find((c) => c.id === d.courseId)?.title;
  const picked = d.questionIds.map((qid) => known[qid]).filter((q): q is NonNullable<typeof q> => Boolean(q));
  const marks = picked.filter((q) => !q.removed).reduce((n, q) => n + Number(q.marks), 0);
  // Questions removed from their bank are skipped by attempts, so they are not counted.
  const count = d.selection === "random" ? Number(d.randomCount) || 0 : d.questionIds.filter((qid) => !known[qid]?.removed).length;
  const status = quiz ? quizStatus(quiz, now) : "draft";
  const title = d.title.trim() || quiz?.title || t("newTitle");

  return (
    <div ref={root}>
      <nav aria-label={t("crumbs")} className="mt-[22px] flex flex-wrap items-center gap-1.5 text-sm text-ink-2">
        <Link href="/quizzes" className="inline-flex min-h-8 items-center no-underline hover:text-ink hover:underline">
          {t("quizzes")}
        </Link>
        <ChevronRight aria-hidden className="size-[15px] rtl:-scale-x-100" />
        <bdi aria-current="page" className="font-semibold text-ink">
          {title}
        </bdi>
      </nav>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="t-b" className="flex flex-wrap items-center gap-3 text-[26px] font-extrabold max-tablet:text-[21px]">
            <bdi>{title}</bdi>
            <Badge variant={ST[status]} className={cn(status === "live" && "before:animate-live")}>
              {t(`status.${status}`)}
            </Badge>
          </h2>
          {quiz && (
            <p className="mt-1 text-sm text-ink-2">
              <bdi>{courseTitle}</bdi> · {t("saved", { when: format.relativeTime(Math.min(Date.parse(quiz.updatedAt), now.getTime()), now) })}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2.5">
          {locked ? (
            <Button className="min-h-11 px-[18px] text-base" busy={change.isPending} onClick={() => void run(false)}>
              {t("saveTimes")}
            </Button>
          ) : (
            <>
              <Button variant="light" className="min-h-11 px-[18px] text-base" disabled={change.isPending} onClick={() => void run(false)}>
                {t("saveDraft")}
              </Button>
              <Button className="min-h-11 px-[18px] text-base" busy={change.isPending} onClick={() => void run(true)}>
                <Check aria-hidden />
                {t("publish")}
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="mt-[18px] grid grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)] items-start gap-[18px] max-[1150px]:grid-cols-[minmax(0,1fr)]">
        <div className="grid min-w-0 gap-[18px]">
          {/* Name and course: the screen shows them in the header only. */}
          <Card aria-labelledby="t-name" className={panel}>
            <h3 id="t-name" className="text-lg font-bold">
              {t("details")}
            </h3>
            <div className="grid grid-cols-2 gap-3.5 max-[760px]:grid-cols-1">
              <div className="grid content-start gap-2">
                <Label htmlFor="qz-title">{t("name")}</Label>
                <Input
                  id="qz-title"
                  dir="auto"
                  value={d.title}
                  disabled={locked}
                  maxLength={200}
                  placeholder={t("namePlaceholder")}
                  onChange={(e) => edit({ title: e.target.value })}
                  className="min-h-12 text-[15px]"
                  {...field("title")}
                />
                <FieldError id="err-qz-title">{errors.has("title") && te("title")}</FieldError>
              </div>
              <div className="grid content-start gap-2">
                <span id="qz-course-l" className="text-[15px] font-semibold">
                  {t("course")}
                </span>
                {quiz ? (
                  <p className="flex min-h-12 items-center text-[15px]">
                    <bdi>{courseTitle}</bdi>
                  </p>
                ) : (
                  <DropdownMenu>
                    <FilterTrigger
                      id="qz-course"
                      label=""
                      value={courseTitle ?? t("pickCourse")}
                      set={false}
                      className={cn("min-h-12 w-full justify-between", errors.has("course") && "border-coral")}
                    />
                    <DropdownMenuContent aria-labelledby="qz-course-l">
                      <DropdownMenuRadioGroup
                        value={d.courseId}
                        // Targets and questions belong to one course; picking another starts them over.
                        onValueChange={(v) => {
                          setEditorBank(null);
                          edit({ courseId: v, targets: [], questionIds: [], randomBankIds: d.randomBankIds.filter((b) => banks.data?.find((x) => x.id === b)?.courseId === null) });
                        }}
                      >
                        {(courses.data ?? [])
                          .filter((c) => c.status !== "archived")
                          .map((c) => (
                            <DropdownMenuRadioItem key={c.id} value={c.id}>
                              <bdi>{c.title}</bdi>
                            </DropdownMenuRadioItem>
                          ))}
                      </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                <FieldError id="err-qz-course">{errors.has("course") && te("course")}</FieldError>
              </div>
            </div>
          </Card>

          <Card aria-labelledby="t-aud" className={panel}>
            <div>
              <h3 id="t-aud" className="text-lg font-bold">
                {t("audience")}
              </h3>
              <p className="text-[13.5px] text-ink-2">{t("audienceSub")}</p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 max-[560px]:grid-cols-1" role="radiogroup" aria-labelledby="t-aud">
              {(["course", "parts"] as const).map((s) => (
                <label key={s} className={cn(pick, locked && "cursor-default opacity-70")}>
                  <input
                    type="radio"
                    name="qz-scope"
                    value={s}
                    checked={d.scope === s}
                    disabled={locked}
                    onChange={() => edit({ scope: s })}
                    className="absolute start-3.5 top-4 m-0 size-5 accent-ink"
                  />
                  <b className="text-[15px]">{t(`scope.${s}`)}</b>
                  <small className="text-[13px] text-ink-2">{t(`scope.${s}Hint`)}</small>
                </label>
              ))}
            </div>
            {d.scope === "parts" &&
              (d.courseId ? (
                <Parts courseId={d.courseId} ticked={d.targets} locked={locked} invalid={errors.has("targets")} onChange={(targets) => edit({ targets })} />
              ) : (
                <p className="text-sm text-ink-2">{t("pickCourseFirst")}</p>
              ))}
            <FieldError id="err-qz-targets">{errors.has("targets") && te("targets")}</FieldError>
          </Card>

          <Card aria-labelledby="t-qs" className={panel}>
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 id="t-qs" className="me-auto text-lg font-bold">
                {t("questions")}{" "}
                <span className="text-[15px] font-medium text-ink-2 tabular-nums">
                  {d.selection === "manual" ? t("totals", { count, marks }) : t("perStudent", { count })}
                </span>
              </h3>
              <Segmented value={d.selection} onValueChange={(v) => edit({ selection: v as QuizSelection })} aria-label={t("how")} disabled={locked}>
                <SegmentedItem value="manual">{t("manual")}</SegmentedItem>
                <SegmentedItem value="random">{t("random")}</SegmentedItem>
              </Segmented>
            </div>

            {d.selection === "manual" ? (
              <div className="grid min-w-0 grid-cols-1 gap-3.5">
                {picked.length > 0 && (
                  <ol className="m-0 grid list-none gap-2.5 p-0">
                    {picked.map((q, i) => (
                      <QuestionCard
                        key={q.id}
                        question={q}
                        n={i + 1}
                        removed={q.removed}
                        deleteLabel={t("removeQuestion")}
                        onDelete={locked ? undefined : () => edit({ questionIds: d.questionIds.filter((x) => x !== q.id) })}
                      />
                    ))}
                  </ol>
                )}
                {picked.length === 0 && !editorBank && (
                  <p className="text-sm text-ink-2">{d.courseId ? t("noQuestions") : t("pickCourseForQuestions")}</p>
                )}
                {!locked && editorBank && (
                  <div className="grid gap-2.5">
                    {courseBanks.length > 1 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <DropdownMenu>
                          <FilterTrigger label={t("saveInBank")} value={editorBank.title} set={false} />
                          <DropdownMenuContent align="start" aria-label={t("saveInBank")}>
                            <DropdownMenuRadioGroup
                              value={editorBank.id}
                              onValueChange={(id) => {
                                const next = courseBanks.find((b) => b.id === id);
                                if (next) setEditorBank({ id: next.id, title: next.title });
                              }}
                            >
                              {groupedCourseBanks.map((g) => (
                                <div key={g.courseId ?? "global"}>
                                  <DropdownMenuLabel>{g.courseId === null ? t("global") : <bdi>{g.title}</bdi>}</DropdownMenuLabel>
                                  {g.banks.map((b) => (
                                    <DropdownMenuRadioItem key={b.id} value={b.id}>
                                      <bdi>{b.title}</bdi>
                                    </DropdownMenuRadioItem>
                                  ))}
                                </div>
                              ))}
                            </DropdownMenuRadioGroup>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    )}
                    <QuestionEditor
                      key={editorBank.id}
                      bank={editorBank}
                      onSaved={(q) => {
                        setKnown((k) => ({ ...k, [q.id]: q }));
                        edit({ questionIds: d.questionIds.includes(q.id) ? d.questionIds : [...d.questionIds, q.id] });
                      }}
                      onClose={() => setEditorBank(null)}
                    />
                  </div>
                )}
                {!locked && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={!d.courseId}
                      onClick={() => startNewQuestion()}
                    >
                      <Plus aria-hidden />
                      {t("newQuestion")}
                    </Button>
                    <Button
                      id="qz-add"
                      variant="light"
                      size="sm"
                      disabled={!d.courseId}
                      onClick={() => setPicker(true)}
                      {...field("questions")}
                    >
                      <LibraryBig aria-hidden />
                      {t("addFromBank")}
                    </Button>
                    <Link
                      href="/quizzes/banks"
                      className="ms-auto text-sm font-semibold text-ink-2 no-underline hover:text-ink hover:underline"
                    >
                      {t("manageBanks")}
                    </Link>
                  </div>
                )}
                <FieldError id="err-qz-questions">{errors.has("questions") && te("questions")}</FieldError>
              </div>
            ) : (
              <div className="grid min-w-0 grid-cols-1 gap-2.5">
                <p className="text-sm text-ink-2">{t("randomHint")}</p>
                {courseBanks.length === 0 ? (
                  <div className="grid gap-2.5 rounded-xl bg-[#FBF5E8] p-3.5">
                    <p className="text-sm text-ink-2">{t("noBanks")}</p>
                    {!locked && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            setOpenEditorAfterBank(false);
                            setNewBankOpen(true);
                          }}
                        >
                          <Plus aria-hidden />
                          {t("newBank")}
                        </Button>
                        <Button asChild variant="light" size="sm">
                          <Link href="/quizzes/banks">{t("manageBanks")}</Link>
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className={partsBox} role="group" aria-label={t("banks")} {...field("banks")}>
                      {groupedCourseBanks
                        .flatMap((g) => g.banks.map((b) => ({ b, group: g.courseId === null ? t("global") : g.title })))
                        .map(({ b, group }, i) => (
                          <label key={b.id} className={partRow}>
                            <Checkbox
                              id={`qz-bank-${i}`}
                              checked={d.randomBankIds.includes(b.id)}
                              disabled={locked}
                              onCheckedChange={(on) => edit({ randomBankIds: on ? [...d.randomBankIds, b.id] : d.randomBankIds.filter((x) => x !== b.id) })}
                            />
                            <span>
                              <bdi>{group}</bdi> · <bdi>{b.title}</bdi>
                            </span>
                            <span className="ms-auto text-[12.5px] text-ink-3 tabular-nums">{t("bankCount", { count: b.questionCount })}</span>
                          </label>
                        ))}
                    </div>
                    {!locked && (
                      <div className="flex flex-wrap items-center gap-3">
                        <Button
                          type="button"
                          variant="light"
                          size="sm"
                          onClick={() => {
                            setOpenEditorAfterBank(false);
                            setNewBankOpen(true);
                          }}
                        >
                          <Plus aria-hidden />
                          {t("newBank")}
                        </Button>
                        <Link
                          href="/quizzes/banks"
                          className="text-sm font-semibold text-ink-2 no-underline hover:text-ink hover:underline"
                        >
                          {t("manageBanks")}
                        </Link>
                      </div>
                    )}
                  </>
                )}
                <FieldError id="err-qz-banks">{errors.has("banks") && te("banks")}</FieldError>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <label htmlFor="qz-count">{t("countLabel")}</label>
                  <Input
                    id="qz-count"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={available || undefined}
                    value={d.randomCount}
                    disabled={locked}
                    onChange={(e) => edit({ randomCount: e.target.value })}
                    className="min-h-11 w-[90px] px-2.5 text-center tabular-nums"
                    {...field("randomCount")}
                  />
                  <span className="text-ink-2">{t("ofAvailable", { count: available })}</span>
                </div>
                <FieldError id="err-qz-randomCount">{errors.has("randomCount") && te("randomCount", { available })}</FieldError>
              </div>
            )}
          </Card>
        </div>

        <QuizSettings draft={d} edit={edit} errors={errors} field={field} locked={locked} />
      </div>

      {d.courseId && (
        <BankPicker
          open={picker}
          onOpenChange={setPicker}
          courseId={d.courseId}
          picked={d.questionIds}
          onAdd={(qs) => {
            setKnown((k) => ({ ...k, ...Object.fromEntries(qs.map((q) => [q.id, q])) }));
            edit({ questionIds: [...d.questionIds, ...qs.map((q) => q.id).filter((x) => !d.questionIds.includes(x))] });
          }}
          onCreateBank={() => {
            setOpenEditorAfterBank(true);
            setNewBankOpen(true);
          }}
          onCreateQuestion={(bank) => startNewQuestion(bank)}
        />
      )}

      <NewBankDialog
        key={d.courseId || "global"}
        open={newBankOpen}
        onOpenChange={(open) => {
          setNewBankOpen(open);
          if (!open) setOpenEditorAfterBank(false);
        }}
        courses={courses.data ?? []}
        defaultCourseId={d.courseId || null}
        onCreated={(bank) => {
          if (d.selection === "random") {
            edit({ randomBankIds: [...d.randomBankIds, bank.id] });
          } else if (openEditorAfterBank) {
            setEditorBank({ id: bank.id, title: bank.title });
          }
          setOpenEditorAfterBank(false);
        }}
      />
    </div>
  );
}

/** quizzes.html `.parts`: the course's chapters, folders, and lectures. */
function Parts({
  courseId,
  ticked,
  locked,
  invalid,
  onChange,
}: {
  courseId: string;
  ticked: string[];
  locked: boolean;
  invalid: boolean;
  onChange: (targets: string[]) => void;
}) {
  const t = useTranslations("quizzes.builder");
  const tree = useTree(courseId);
  if (tree.isPending) return <Skeleton className="h-24 rounded-xl" />;
  const parts = partsOf(tree.data ?? []);
  if (parts.length === 0) return <p className="text-sm text-ink-2">{t("noParts")}</p>;
  return (
    <div className={partsBox} role="group" aria-label={t("scope.parts")} aria-invalid={invalid || undefined} aria-describedby={invalid ? "err-qz-targets" : undefined}>
      {parts.map((p, i) => (
        <label key={p.id} className={partRow} style={p.depth > 0 ? { paddingInlineStart: `${p.depth * 26}px` } : undefined}>
          <Checkbox id={`qz-part-${i}`} checked={ticked.includes(p.id)} disabled={locked} onCheckedChange={() => onChange(toggleTarget(parts, ticked, p.id))} />
          <bdi className="min-w-0 truncate">{p.title}</bdi>
          <span className="ms-auto shrink-0 text-[12.5px] text-ink-3">{t(`partKind.${p.kind}`)}</span>
        </label>
      ))}
    </div>
  );
}
