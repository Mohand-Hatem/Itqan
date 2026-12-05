"use client";

import type { StaffQuestionStatus } from "@itqan/shared";
import { MessageSquare } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { useShellData } from "@/components/shell/shell-context";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import { FilterTrigger, FindBox, useDebounced } from "@/components/ui/filter";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { useAllCourses } from "@/lib/courses";
import { useLessonQuestions, useOpenQuestionsCount } from "@/lib/lesson-questions";
import { QuestionThreadCard } from "./question-thread";

const STATUSES: StaffQuestionStatus[] = ["open", "answered", "hidden", "all"];

/** questions.html: staff inbox of students' lesson questions across every course (step 9.7b). */
export function QuestionsInbox() {
  const t = useTranslations("questions");
  const format = useFormatter();
  const me = useShellData();

  const [status, setStatus] = useState<StaffQuestionStatus>("open");
  const [courseId, setCourseId] = useState<string>("all");
  const [typed, setTyped] = useState("");
  const q = useDebounced(typed);

  const [composingId, setComposingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const list = useLessonQuestions({ status, courseId, q });
  const liveOpenCount = useOpenQuestionsCount();
  const coursesQuery = useAllCourses();

  const firstPage = list.data?.pages[0];
  const openCount = firstPage?.openCount ?? liveOpenCount;
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const courses = coursesQuery.data ?? [];
  const selectedCourse = courseId === "all" ? null : courses.find((c) => c.id === courseId) ?? null;

  // Brand-new academy (zero questions anywhere) shows the full empty state without the toolbar.
  const noQuestionsAtAll = list.isSuccess && firstPage?.hasAny === false;

  return (
    <>
      <div className="mt-[26px] mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold max-tablet:text-[19px]">{t("heading")}</h2>
          <p className="mt-1 text-[15px] text-ink-2">{t("subtitle")}</p>
        </div>

        {!noQuestionsAtAll && (
          <div className="flex flex-wrap items-center gap-2.5">
            <FindBox
              label={t("searchLabel")}
              placeholder={t("searchPlaceholder")}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="max-[680px]:w-full max-[680px]:flex-1"
            />

            <Segmented
              value={status}
              onValueChange={(v) => {
                setStatus(v as StaffQuestionStatus);
                setComposingId(null);
                setConfirmingId(null);
              }}
              aria-label={t("filter.showLabel")}
            >
              {STATUSES.map((s) => (
                <SegmentedItem key={s} value={s}>
                  <span>{t(`filter.${s}`)}</span>
                  {s === "open" && typeof openCount === "number" && (
                    <span className="tabular-nums">({format.number(openCount)})</span>
                  )}
                </SegmentedItem>
              ))}
            </Segmented>

            <DropdownMenu>
              <FilterTrigger
                label={t("filter.courseLabel")}
                value={selectedCourse ? selectedCourse.title : t("filter.courseAllShort")}
                set={courseId !== "all"}
              />
              <DropdownMenuContent
                align="end"
                aria-label={t("filter.courseAria")}
                className="max-h-72 overflow-y-auto"
              >
                <DropdownMenuRadioGroup value={courseId} onValueChange={setCourseId}>
                  <DropdownMenuRadioItem value="all">{t("filter.courseAll")}</DropdownMenuRadioItem>
                  {courses.map((c) => (
                    <DropdownMenuRadioItem key={c.id} value={c.id}>
                      {c.title}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {list.isPending ? (
        <div className="grid max-w-[920px] gap-4" aria-label={t("loading")}>
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="grid gap-3.5 p-[22px]">
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-4 w-56" />
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
              <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2">
                <Skeleton className="row-span-2 size-10 rounded-full" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-5 w-full max-w-[520px]" />
              </div>
              <div className="flex gap-2 ps-[52px]">
                <Skeleton className="h-8 w-16 rounded-xl" />
                <Skeleton className="h-8 w-28 rounded-xl" />
                <Skeleton className="h-8 w-16 rounded-xl" />
              </div>
            </Card>
          ))}
        </div>
      ) : list.isError ? (
        <Alert variant="danger" className="max-w-[920px]">
          <AlertTitle>{t("loadErrorTitle")}</AlertTitle>
          <AlertDescription className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <span>{t("loadErrorBody")}</span>
            <Button type="button" variant="light" size="sm" onClick={() => void list.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : noQuestionsAtAll ? (
        <Card className="grid max-w-[920px] justify-items-center gap-2.5 px-3 py-12 text-center">
          <span className="grid size-[60px] place-items-center rounded-full bg-mint-tint text-[#22694F]">
            <MessageSquare aria-hidden className="size-7" />
          </span>
          <b className="font-display text-xl">{t("empty.title")}</b>
          <p className="max-w-[46ch] text-[14.5px] text-ink-2">{t("empty.body")}</p>
        </Card>
      ) : items.length === 0 ? (
        <Card className="max-w-[920px] p-7 text-center text-ink-2">{t("noMatch")}</Card>
      ) : (
        <div className="grid max-w-[920px] gap-4">
          {items.map((thread) => (
            <QuestionThreadCard
              key={thread.id}
              thread={thread}
              currentUserId={me?.person.id}
              composing={composingId === thread.id}
              confirmingDelete={confirmingId === thread.id}
              onStartReply={() => {
                setComposingId(thread.id);
                setConfirmingId(null);
              }}
              onCancelReply={() => setComposingId((cur) => (cur === thread.id ? null : cur))}
              onRequestDelete={() => {
                setConfirmingId(thread.id);
                setComposingId(null);
              }}
              onCancelDelete={() => setConfirmingId((cur) => (cur === thread.id ? null : cur))}
            />
          ))}

          {list.hasNextPage && (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                variant="light"
                size="sm"
                busy={list.isFetchingNextPage}
                onClick={() => void list.fetchNextPage()}
              >
                {t("showOlder")}
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
