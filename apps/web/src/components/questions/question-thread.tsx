"use client";

import {
  Check,
  Eye,
  EyeOff,
  NotebookText,
  Pencil,
  Reply,
  Send,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type FormEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { useAgo } from "@/components/requests/request-parts";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  type QuestionReply,
  type QuestionThread,
  REPLY_MAX,
  useDeleteComment,
  useEditReply,
  useReplyQuestion,
  useToggleHideQuestion,
} from "@/lib/lesson-questions";
import { cn } from "@/lib/utils";

const STATUS_BADGE: Record<QuestionThread["status"], "bad" | "ok" | "off"> = {
  open: "bad",
  answered: "ok",
  hidden: "off",
};

const toolBtn =
  "inline-flex min-h-9 items-center gap-1.5 rounded-xl border-2 border-transparent px-2.5 font-display text-[13.5px] font-bold text-ink transition-colors duration-180 hover:bg-sun-tint focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-progress disabled:opacity-60 [&>svg]:size-4 [&>svg]:shrink-0";

const textareaCls =
  "min-h-[90px] w-full min-w-0 resize-y rounded-ctl border-2 border-line bg-paper px-4 py-3 font-body text-[15px] leading-[1.7] text-ink caret-coral transition-[border-color,box-shadow,background-color] duration-180 outline-none placeholder:text-ink-3 hover:border-[#d9c69a] focus:border-ink focus:bg-white focus:shadow-[0_0_0_4px_var(--sun-tint)] aria-invalid:border-coral aria-invalid:shadow-[0_0_0_4px_var(--coral-tint)]";

const initialOf = (name: string) => name.trim().charAt(0) || "?";

/** One thread card on /questions (questions.html `.panel.thread`). */
export function QuestionThreadCard({
  thread,
  currentUserId,
  composing,
  confirmingDelete,
  onStartReply,
  onCancelReply,
  onRequestDelete,
  onCancelDelete,
}: {
  thread: QuestionThread;
  currentUserId: string | undefined;
  composing: boolean;
  confirmingDelete: boolean;
  onStartReply: () => void;
  onCancelReply: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
}) {
  const t = useTranslations("questions");
  const ago = useAgo();

  const replyMutation = useReplyQuestion();
  const editMutation = useEditReply();
  const hideMutation = useToggleHideQuestion();
  const deleteMutation = useDeleteComment();

  const [replyBody, setReplyBody] = useState("");
  const [replyError, setReplyError] = useState(false);
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");
  const [editError, setEditError] = useState(false);
  const [deletingReplyId, setDeletingReplyId] = useState<string | null>(null);

  const replyRef = useRef<HTMLTextAreaElement>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const delConfirmRef = useRef<HTMLButtonElement>(null);

  const openReply = () => {
    setReplyError(false);
    onStartReply();
    requestAnimationFrame(() => replyRef.current?.focus());
  };

  const openDeleteConfirm = () => {
    onRequestDelete();
    requestAnimationFrame(() => delConfirmRef.current?.focus());
  };

  const submitReply = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = replyBody.trim();
    if (!trimmed) {
      setReplyError(true);
      replyRef.current?.focus();
      return;
    }
    setReplyError(false);
    replyMutation.mutate(
      { contentItemId: thread.contentItemId, parentId: thread.id, body: trimmed },
      {
        onSuccess: () => {
          setReplyBody("");
          onCancelReply();
          toast(t("toast.replied"), { icon: <Check /> });
        },
        onError: () => {
          toast(t("toast.failed"));
        },
      },
    );
  };

  const startEditReply = (reply: QuestionReply) => {
    setEditingReplyId(reply.id);
    setEditBody(reply.body);
    setEditError(false);
    requestAnimationFrame(() => editRef.current?.focus());
  };

  const submitEditReply = (e: FormEvent<HTMLFormElement>, replyId: string) => {
    e.preventDefault();
    const trimmed = editBody.trim();
    if (!trimmed) {
      setEditError(true);
      editRef.current?.focus();
      return;
    }
    setEditError(false);
    editMutation.mutate(
      { id: replyId, body: trimmed },
      {
        onSuccess: () => {
          setEditingReplyId(null);
          setEditBody("");
          toast(t("toast.edited"), { icon: <Check /> });
        },
        onError: () => {
          toast(t("toast.failed"));
        },
      },
    );
  };

  const toggleHide = (hidden: boolean) => {
    hideMutation.mutate(
      { id: thread.id, hidden },
      {
        onSuccess: () => {
          toast(t(hidden ? "toast.hidden" : "toast.shown"), { icon: <Check /> });
        },
        onError: () => {
          toast(t("toast.failed"));
        },
      },
    );
  };

  const confirmDeleteThread = () => {
    deleteMutation.mutate(thread.id, {
      onSuccess: () => {
        onCancelDelete();
        toast(t("toast.deleted"), { icon: <Check /> });
      },
      onError: () => {
        toast(t("toast.failed"));
      },
    });
  };

  const removeReply = (replyId: string) => {
    setDeletingReplyId(replyId);
    deleteMutation.mutate(replyId, {
      onSuccess: () => {
        if (editingReplyId === replyId) setEditingReplyId(null);
        toast(t("toast.replyDeleted"), { icon: <Check /> });
      },
      onError: () => {
        toast(t("toast.failed"));
      },
      onSettled: () => setDeletingReplyId(null),
    });
  };

  const hiddenWhen = thread.hiddenAt ? ago(thread.hiddenAt) : "";
  const isStaffAuthor = thread.author.role === "teacher" || thread.author.role === "assistant";

  return (
    <article
      aria-label={t("threadAria", { name: thread.author.name })}
      className={cn(
        "grid min-w-0 gap-3.5 rounded-card bg-paper p-[22px] text-ink shadow-card",
        thread.status === "hidden" && "bg-[#FBF7EF]",
      )}
    >
        {/* Breadcrumb path to course + status chip */}
        <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-2">
          <Link
            href={`/courses/${thread.courseId}`}
            className="inline-flex min-h-[30px] items-center gap-1.5 text-ink-2 no-underline hover:text-ink hover:underline hover:underline-offset-4"
          >
            <NotebookText aria-hidden className="size-[15px] shrink-0" />
            <span>{thread.path.join(" · ")}</span>
          </Link>
          <Badge variant={STATUS_BADGE[thread.status]} className="ms-auto">
            {t(`status.${thread.status}`)}
          </Badge>
        </div>

        {/* Hidden moderation banner */}
        {thread.hiddenAt && (
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl bg-[#F3EBDA] px-3.5 py-2.5 text-[13.5px]">
            <EyeOff aria-hidden className="size-[18px] shrink-0" />
            <span className="min-w-0 flex-1">
              {thread.hiddenBy
                ? t("hiddenNoteBy", { name: thread.hiddenBy.name, when: hiddenWhen })
                : t("hiddenNote", { when: hiddenWhen })}
            </span>
            <Button
              type="button"
              variant="light"
              busy={hideMutation.isPending}
              onClick={() => toggleHide(false)}
              className="ms-auto min-h-9 rounded-xl px-3 text-[13.5px] shadow-[0_2px_0_var(--ink)] [&_svg:not([class*='size-'])]:size-4"
            >
              <Eye aria-hidden />
              {t("actions.unhide")}
            </Button>
          </div>
        )}

        {/* Top-level question */}
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
          <Avatar
            kind={thread.author.role}
            initial={initialOf(thread.author.name)}
            aria-hidden
            className="row-span-3 size-10 text-base"
          />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <b className="font-bold">{thread.author.name}</b>
            {isStaffAuthor && (
              <Badge
                variant={thread.author.role === "teacher" ? "warn" : "info"}
                className="min-h-[22px] text-[11.5px] before:hidden"
              >
                {t(`roles.${thread.author.role}`)}
              </Badge>
            )}
            <time dateTime={thread.createdAt} className="text-[12.5px] text-ink-2">
              {ago(thread.createdAt)}
            </time>
          </div>
          <p className="text-[16px] leading-[1.75] break-words whitespace-pre-wrap">{thread.body}</p>
          <div className="mt-0.5 flex flex-wrap gap-0.5">
            <button type="button" className={toolBtn} onClick={openReply}>
              <Reply aria-hidden />
              {t("actions.reply")}
            </button>
            {!thread.hiddenAt && (
              <button
                type="button"
                className={toolBtn}
                disabled={hideMutation.isPending}
                onClick={() => toggleHide(true)}
              >
                <EyeOff aria-hidden />
                {t("actions.hide")}
              </button>
            )}
            <button
              type="button"
              className={cn(toolBtn, "text-[#B8341A]")}
              onClick={openDeleteConfirm}
            >
              <Trash2 aria-hidden />
              {t("actions.delete")}
            </button>
          </div>
        </div>

        {/* Inline delete confirmation */}
        {confirmingDelete && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-2.5 rounded-xl bg-coral-tint px-3.5 py-3 text-sm text-[#8E2A14]"
          >
            <TriangleAlert aria-hidden className="size-[18px] shrink-0" />
            <span>{t("confirmDelete.body")}</span>
            <Button
              ref={delConfirmRef}
              type="button"
              variant="light"
              busy={deleteMutation.isPending && deletingReplyId === null}
              onClick={confirmDeleteThread}
              className="ms-auto min-h-[38px] rounded-xl border-[#B8341A] bg-paper px-3 text-sm text-[#B8341A] shadow-[0_3px_0_#B8341A] not-disabled:hover:bg-[#FFF4F0] not-disabled:hover:shadow-[0_5px_0_#B8341A]"
            >
              {t("confirmDelete.yes")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={deleteMutation.isPending && deletingReplyId === null}
              onClick={onCancelDelete}
              className="min-h-[38px] rounded-xl px-3 text-sm"
            >
              {t("confirmDelete.no")}
            </Button>
          </div>
        )}

        {/* Threaded replies */}
        {thread.replies.length > 0 && (
          <div className="relative grid gap-3 ps-[52px] before:absolute before:inset-y-0 before:bottom-2 before:start-[19px] before:w-0.5 before:rounded-sm before:bg-line before:content-[''] max-[680px]:ps-0 max-[680px]:before:hidden">
            {thread.replies.map((reply) => {
              const replyIsStaff =
                reply.author.role === "teacher" || reply.author.role === "assistant";
              const isOwnReply = currentUserId !== undefined && reply.author.userId === currentUserId;
              const isEditing = editingReplyId === reply.id;

              return (
                <div
                  key={reply.id}
                  className={cn(
                    "grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1",
                    replyIsStaff && "rounded-[14px] bg-mint-tint px-3.5 py-3",
                  )}
                >
                  <Avatar
                    kind={reply.author.role}
                    initial={initialOf(reply.author.name)}
                    aria-hidden
                    className={cn("row-span-3", replyIsStaff ? "size-[34px] text-sm" : "size-10 text-base")}
                  />
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <b className="font-bold">{reply.author.name}</b>
                    {replyIsStaff && (
                      <Badge
                        variant={reply.author.role === "teacher" ? "warn" : "info"}
                        className="min-h-[22px] text-[11.5px] before:hidden"
                      >
                        {t(`roles.${reply.author.role}`)}
                      </Badge>
                    )}
                    <time dateTime={reply.createdAt} className="text-[12.5px] text-ink-2">
                      {ago(reply.createdAt)}
                    </time>
                  </div>

                  {isEditing ? (
                    <form
                      onSubmit={(e) => submitEditReply(e, reply.id)}
                      noValidate
                      className="mt-1 grid gap-2"
                    >
                      <label className="sr-only" htmlFor={`edit-${reply.id}`}>
                        {t("edit.label")}
                      </label>
                      <textarea
                        ref={editRef}
                        id={`edit-${reply.id}`}
                        maxLength={REPLY_MAX}
                        value={editBody}
                        aria-invalid={editError}
                        aria-describedby={editError ? `edit-err-${reply.id}` : undefined}
                        onChange={(e) => {
                          setEditBody(e.target.value);
                          if (editError && e.target.value.trim()) setEditError(false);
                        }}
                        className={textareaCls}
                      />
                      {editError && (
                        <span
                          id={`edit-err-${reply.id}`}
                          className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#B8341A]"
                        >
                          <TriangleAlert aria-hidden className="size-4 shrink-0" />
                          <span>{t("compose.error")}</span>
                        </span>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <Button type="submit" size="sm" busy={editMutation.isPending}>
                          {t("edit.save")}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={editMutation.isPending}
                          onClick={() => {
                            setEditingReplyId(null);
                            setEditError(false);
                          }}
                        >
                          {t("compose.cancel")}
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <p className="text-[15px] leading-[1.75] break-words whitespace-pre-wrap">
                        {reply.body}
                      </p>
                      <div className="mt-0.5 flex flex-wrap gap-0.5">
                        {isOwnReply && (
                          <button
                            type="button"
                            className={toolBtn}
                            onClick={() => startEditReply(reply)}
                          >
                            <Pencil aria-hidden />
                            {t("actions.edit")}
                          </button>
                        )}
                        <button
                          type="button"
                          className={cn(toolBtn, "text-[#B8341A]")}
                          disabled={deletingReplyId === reply.id}
                          onClick={() => removeReply(reply.id)}
                        >
                          <Trash2 aria-hidden />
                          {t("actions.delete")}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Inline reply composer */}
        {composing && (
          <form
            onSubmit={submitReply}
            noValidate
            className="grid gap-2 ps-[52px] max-[680px]:ps-0"
          >
            <label className="sr-only" htmlFor={`reply-${thread.id}`}>
              {t("compose.label")}
            </label>
            <textarea
              ref={replyRef}
              id={`reply-${thread.id}`}
              maxLength={REPLY_MAX}
              value={replyBody}
              aria-invalid={replyError}
              aria-describedby={replyError ? `reply-err-${thread.id}` : undefined}
              placeholder={t("compose.placeholder")}
              onChange={(e) => {
                setReplyBody(e.target.value);
                if (replyError && e.target.value.trim()) setReplyError(false);
              }}
              className={textareaCls}
            />
            {replyError && (
              <span
                id={`reply-err-${thread.id}`}
                className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#B8341A]"
              >
                <TriangleAlert aria-hidden className="size-4 shrink-0" />
                <span>{t("compose.error")}</span>
              </span>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" size="sm" busy={replyMutation.isPending}>
                <Send aria-hidden />
                {t("compose.submit")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={replyMutation.isPending}
                onClick={() => {
                  setReplyError(false);
                  onCancelReply();
                }}
              >
                {t("compose.cancel")}
              </Button>
              <span className="ms-auto text-[13px] text-ink-3">{t("compose.hint")}</span>
            </div>
          </form>
        )}
      </article>
  );
}
