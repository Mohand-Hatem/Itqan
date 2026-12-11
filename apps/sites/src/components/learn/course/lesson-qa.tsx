"use client";

import type { CommentItemDto } from "@itqan/shared";
import { AlertCircle, MessageSquare, Pencil, Send, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  groupComments,
  useCreateComment,
  useDeleteComment,
  useLessonComments,
  useUpdateComment,
} from "@/lib/comments";

type LessonQaProps = {
  itemId: string;
  currentUserId: string;
};

export function LessonQa({ itemId, currentUserId }: LessonQaProps) {
  const t = useTranslations("lessonQa");
  const format = useFormatter();

  const commentsQuery = useLessonComments(itemId);
  const createMutation = useCreateComment(itemId);
  const updateMutation = useUpdateComment(itemId);
  const deleteMutation = useDeleteComment(itemId);

  const [draft, setDraft] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const flatItems = useMemo(
    () => commentsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [commentsQuery.data],
  );
  const threads = useMemo(() => groupComments(flatItems), [flatItems]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setActionError(null);
    try {
      await createMutation.mutateAsync({ body: trimmed });
      setDraft("");
    } catch {
      setActionError(t("error"));
    }
  };

  const handleSaveEdit = async (commentId: string, body: string) => {
    setActionError(null);
    try {
      await updateMutation.mutateAsync({ commentId, body });
      return true;
    } catch {
      setActionError(t("error"));
      return false;
    }
  };

  const handleDelete = async (commentId: string) => {
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(commentId);
      return true;
    } catch {
      setActionError(t("error"));
      return false;
    }
  };

  const roleLabel = (role: CommentItemDto["author"]["role"]) => {
    if (role === "teacher") return t("roleTeacher");
    if (role === "assistant") return t("roleAssistant");
    return t("roleStudent");
  };

  const roleVariant = (role: CommentItemDto["author"]["role"]) => {
    if (role === "teacher") return "primary" as const;
    if (role === "assistant") return "accent" as const;
    return "default" as const;
  };

  return (
    <Card>
      <CardContent className="space-y-6 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-low text-primary">
            <MessageSquare className="size-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <h2 className="font-display text-[19px] font-semibold text-primary">{t("heading")}</h2>
            <p className="text-[14px] text-muted-foreground">{t("subtitle")}</p>
          </div>
        </div>

        {/* New question composer */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            maxLength={5000}
            placeholder={t("placeholder")}
            aria-label={t("placeholder")}
            className="w-full resize-y rounded-lg border border-control-border bg-surface px-3.5 py-2.5 text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:outline-3 focus-visible:outline-accent"
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              busy={createMutation.isPending}
              disabled={!draft.trim()}
            >
              <Send className="flip-rtl size-4" aria-hidden="true" />
              <span>{createMutation.isPending ? t("sending") : t("submit")}</span>
            </Button>
          </div>
        </form>

        {actionError ? (
          <Alert variant="error">
            <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </Alert>
        ) : null}

        {/* Threads list */}
        {commentsQuery.isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : commentsQuery.isError ? (
          <Alert variant="error">
            <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <span>{t("error")}</span>
          </Alert>
        ) : threads.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-background px-4 py-8 text-center text-[14.5px] text-muted-foreground">
            {t("empty")}
          </p>
        ) : (
          <ul className="space-y-4">
            {threads.map((thread) => {
              const awaitingReply =
                thread.replies.length === 0 && thread.root.author.role === "student";
              return (
                <li
                  key={thread.root.id}
                  className="space-y-3 rounded-xl border border-border bg-background p-4"
                >
                  <CommentRow
                    comment={thread.root}
                    isMine={thread.root.author.userId === currentUserId}
                    awaitingReply={awaitingReply}
                    roleLabel={roleLabel(thread.root.author.role)}
                    roleVariant={roleVariant(thread.root.author.role)}
                    relativeTime={format.relativeTime(new Date(thread.root.createdAt))}
                    onSave={handleSaveEdit}
                    onDelete={handleDelete}
                  />

                  {thread.replies.length > 0 ? (
                    <ul className="space-y-3 border-s-2 border-primary/25 ps-4">
                      {thread.replies.map((reply) => (
                        <li key={reply.id}>
                          <CommentRow
                            comment={reply}
                            isMine={reply.author.userId === currentUserId}
                            awaitingReply={false}
                            roleLabel={roleLabel(reply.author.role)}
                            roleVariant={roleVariant(reply.author.role)}
                            relativeTime={format.relativeTime(new Date(reply.createdAt))}
                            onSave={handleSaveEdit}
                            onDelete={handleDelete}
                          />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        {commentsQuery.hasNextPage ? (
          <div className="flex justify-center pt-1">
            <Button
              variant="outline"
              size="sm"
              busy={commentsQuery.isFetchingNextPage}
              onClick={() => void commentsQuery.fetchNextPage()}
            >
              {t("loadMore")}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function CommentRow({
  comment,
  isMine,
  awaitingReply,
  roleLabel,
  roleVariant,
  relativeTime,
  onSave,
  onDelete,
}: {
  comment: CommentItemDto;
  isMine: boolean;
  awaitingReply: boolean;
  roleLabel: string;
  roleVariant: "primary" | "accent" | "default";
  relativeTime: string;
  onSave: (commentId: string, body: string) => Promise<boolean>;
  onDelete: (commentId: string) => Promise<boolean>;
}) {
  const t = useTranslations("lessonQa");
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState(comment.body);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSave = async () => {
    const trimmed = editBody.trim();
    if (!trimmed) return;
    setSaving(true);
    const ok = await onSave(comment.id, trimmed);
    setSaving(false);
    if (ok) setEditing(false);
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    const ok = await onDelete(comment.id);
    setDeleting(false);
    if (ok) setConfirmingDelete(false);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-[14.5px] font-semibold text-foreground">
            <bdi>{comment.author.name}</bdi>
          </span>
          <Badge variant={roleVariant} className="px-2.5 py-0.5 text-[11.5px]">
            {roleLabel}
          </Badge>
          {isMine ? (
            <Badge variant="default" className="px-2 py-0.5 text-[11.5px]">
              {t("youBadge")}
            </Badge>
          ) : null}
          {awaitingReply ? (
            <Badge variant="warning" className="px-2.5 py-0.5 text-[11.5px]">
              {t("waitingReply")}
            </Badge>
          ) : null}
          <span className="text-[12.5px] text-muted-foreground">{relativeTime}</span>
        </div>

        {isMine && !editing && !confirmingDelete ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setEditBody(comment.body);
                setEditing(true);
              }}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md px-2.5 text-[13px] font-medium text-muted-foreground hover:bg-surface-low hover:text-foreground"
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              <span>{t("edit")}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md px-2.5 text-[13px] font-medium text-error hover:bg-error-bg"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>{t("delete")}</span>
            </button>
          </div>
        ) : null}
      </div>

      {editing ? (
        <div className="space-y-2">
          <textarea
            value={editBody}
            onChange={(e) => setEditBody(e.target.value)}
            rows={3}
            maxLength={5000}
            className="w-full resize-y rounded-lg border border-control-border bg-surface px-3 py-2 text-[14.5px] leading-relaxed text-foreground focus-visible:outline-3 focus-visible:outline-accent"
          />
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              busy={saving}
              disabled={!editBody.trim()}
              onClick={() => void handleSave()}
            >
              {t("save")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={saving}
              onClick={() => setEditing(false)}
            >
              {t("cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground">
          <bdi>{comment.body}</bdi>
        </p>
      )}

      {confirmingDelete ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-error/30 bg-error-bg px-3.5 py-2.5 text-[13.5px] text-error">
          <span className="font-medium">{t("confirmDelete")}</span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="danger"
              busy={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {t("confirmDeleteYes")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={deleting}
              onClick={() => setConfirmingDelete(false)}
            >
              {t("cancel")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
