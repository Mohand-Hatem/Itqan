"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FieldError } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";
import { FilterTrigger } from "@/components/ui/filter";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type Question, type QuestionBank, useQuestionChange } from "@/lib/questions";
import { useQuizToast } from "./quiz-toast";

const GLOBAL = "global";

/** "New bank" (not on the screen, which only toasts): a name, and global or one course. */
export function NewBankDialog({
  open,
  onOpenChange,
  courses,
  defaultCourseId,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courses: readonly { id: string; title: string }[];
  defaultCourseId?: string | null;
  onCreated: (bank: QuestionBank) => void;
}) {
  const t = useTranslations("quizzes.newBank");
  const initialWhere = defaultCourseId || GLOBAL;
  const [title, setTitle] = useState("");
  const [where, setWhere] = useState(initialWhere);
  const [tried, setTried] = useState(false);
  const change = useQuestionChange();
  const note = useQuizToast();
  const close = (next: boolean) => {
    if (!next) {
      setTitle("");
      setWhere(initialWhere);
      setTried(false);
    }
    onOpenChange(next);
  };
  const bad = tried && !title.trim();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!title.trim()) return document.getElementById("nb-title")?.focus();
    change.mutate(
      { kind: "bank", title: title.trim(), courseId: where === GLOBAL ? null : where },
      {
        onSuccess: (bank) => {
          note.done("bankCreated");
          close(false);
          onCreated(bank as QuestionBank);
        },
        onError: note.failed,
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent aria-describedby={undefined}>
        <form noValidate onSubmit={submit} className="grid gap-4">
          <DialogTitle>{t("title")}</DialogTitle>
          <div className="grid gap-2">
            <Label htmlFor="nb-title">{t("name")}</Label>
            <Input
              id="nb-title"
              dir="auto"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("namePlaceholder")}
              maxLength={200}
              aria-invalid={bad || undefined}
              aria-describedby={bad ? "err-nb-title" : undefined}
            />
            <FieldError id="err-nb-title">{bad && t("nameError")}</FieldError>
          </div>
          <div className="grid justify-items-start">
            <DropdownMenu>
              <FilterTrigger label={t("whereKey")} value={where === GLOBAL ? t("global") : (courses.find((c) => c.id === where)?.title ?? "")} set={false} />
              <DropdownMenuContent aria-label={t("where")}>
                <DropdownMenuRadioGroup value={where} onValueChange={setWhere}>
                  <DropdownMenuRadioItem value={GLOBAL}>{t("global")}</DropdownMenuRadioItem>
                  {courses.map((c) => (
                    <DropdownMenuRadioItem key={c.id} value={c.id}>
                      {c.title}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <DialogActions>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                {t("cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" busy={change.isPending}>
              {t("create")}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Design §5: a destructive action asks first. */
export function DeleteQuestionDialog({ question, onOpenChange }: { question: Question | null; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("quizzes.remove");
  const change = useQuestionChange();
  const note = useQuizToast();
  return (
    <AlertDialog open={question !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogTitle>{t("title")}</AlertDialogTitle>
        <AlertDialogDescription>{t("body")}</AlertDialogDescription>
        <AlertDialogActions>
          <AlertDialogCancel asChild>
            <Button variant="ghost">{t("cancel")}</Button>
          </AlertDialogCancel>
          <Button
            variant="danger"
            busy={change.isPending}
            onClick={() =>
              question &&
              change.mutate(
                { kind: "delete", id: question.id },
                {
                  onSuccess: () => {
                    note.done("deleted");
                    onOpenChange(false);
                  },
                  onError: note.failed,
                },
              )
            }
          >
            <Trash2 aria-hidden />
            {t("confirm")}
          </Button>
        </AlertDialogActions>
      </AlertDialogContent>
    </AlertDialog>
  );
}
