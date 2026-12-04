"use client";

import { BookMarked, ChevronDown, Folder, Plus, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { EmptyState } from "@/components/states/empty-state";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { Course } from "@/lib/courses";
import { addParent, findNode, type Kind, type TreeNode, useContentChange, useDeleted, useTree } from "@/lib/content";
import { useUploads } from "@/lib/uploads";
import { CourseHeader } from "./course-header";
import { CourseTree } from "./course-tree";
import { TreeDetails } from "./tree-details";
import { AddMenu, DeletedPanel, useContentToast } from "./tree-parts";
import { UploadDetails, UploadDrop, useUploadedToast, useUploadIntake } from "./uploads";

const walkIds = (list: TreeNode[], out: string[] = []) => {
  for (const n of list) {
    out.push(n.id);
    walkIds(n.children, out);
  }
  return out;
};

/** courses.html view 2 (steps 6.2, 7.3 and 7.5): the course header, its content tree with uploads, the side panel and Deleted items. */
export function CourseEditor({ initial }: { initial: Course }) {
  const t = useTranslations("content");
  const format = useFormatter();
  const courseId = initial.id;
  const tree = useTree(courseId);
  const deleted = useDeleted(courseId);
  const [selected, setSelected] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [showDeleted, setShowDeleted] = useState(false);
  const uploaded = useUploadedToast();
  // A finished upload becomes its item: the item takes over the selection.
  const uploads = useUploads(courseId, (item, u) => (setSelected((s) => (s === u.id ? item.id : s)), uploaded(u.title)));
  const nodes = tree.data ?? [];
  const pickedUpload = uploads.uploads.find((u) => u.id === selected);
  const picked = pickedUpload ? pickedUpload.id : selected && findNode(nodes, selected) ? selected : (nodes[0]?.id ?? null);
  const empty = nodes.length === 0 && uploads.uploads.length === 0;
  /** Where a new item of this kind goes: beside a picked upload, else by the Add rule. */
  const placeOf = (kind: Kind) => (pickedUpload ? (kind === "chapter" ? null : pickedUpload.parentId) : addParent(nodes, picked, kind));

  const toggle = (id: string, open: boolean) =>
    setClosed((s) => {
      if (open === !s.has(id)) return s;
      const next = new Set(s);
      if (open) next.delete(id);
      else next.add(id);
      return next;
    });
  const added = (item: { id: string; parentId: string | null }) => {
    if (item.parentId) toggle(item.parentId, true);
    setSelected(item.id);
    setFresh(item.id);
  };
  const select = (id: string | null) => (setSelected(id), setFresh(null));
  const intake = useUploadIntake(uploads, (first) => {
    if (first.parentId) toggle(first.parentId, true);
    select(first.id);
  });
  const placeTitle = (id: string | null) => (id ? (findNode(nodes, id)?.node.title ?? null) : null);
  const where = placeTitle(placeOf("lecture"));
  const dropId = placeOf("video");
  const dropTitle = placeTitle(dropId);
  const deletedCount = deleted.data?.length ?? 0;

  const actions = (
    <>
      <Button
        variant="light"
        size="sm"
        aria-expanded={showDeleted}
        aria-controls="deleted"
        onClick={() => setShowDeleted((v) => !v)}
        className="min-h-11 text-base"
      >
        <Trash2 aria-hidden />
        {t("deleted.button")}
        {deletedCount > 0 && <span className="tabular-nums">({format.number(deletedCount)})</span>}
      </Button>
      <AddMenu
        courseId={courseId}
        where={where ? t("add.inside", { name: where }) : t("add.top")}
        parentOf={placeOf}
        onAdded={added}
        onFiles={intake}
      >
        <Button size="sm" className="min-h-11 text-base">
          <Plus aria-hidden />
          {t("add.button")}
          <ChevronDown aria-hidden className="size-[17px]" />
        </Button>
      </AddMenu>
    </>
  );

  return (
    <>
      <CourseHeader initial={initial} actions={actions} />
      {tree.isError ? (
        <Alert variant="danger" className="mt-[18px]">
          <AlertTitle>{t("loadError")}</AlertTitle>
          <AlertDescription>
            <Button variant="light" size="sm" onClick={() => void tree.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <div className="mt-[18px] grid grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)] items-start gap-[18px] max-[1100px]:grid-cols-[minmax(0,1fr)]">
          <Card aria-labelledby="t-tree" className={empty && !tree.isPending ? "col-span-full" : undefined}>
            {tree.isPending ? (
              <div role="status" aria-busy aria-label={t("loading")} className="grid gap-2">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-[52px] rounded-xl" />
                ))}
              </div>
            ) : empty ? (
              <EmptyCourse courseId={courseId} onAdded={added} />
            ) : (
              <>
                <CardHeader className="mb-2">
                  <CardTitle id="t-tree">{t("tree.title")}</CardTitle>
                  <div role="group" aria-label={t("tree.openClose")} className="inline-flex gap-[3px] rounded-xl bg-[#F3EBDA] p-[3px]">
                    <SegButton onClick={() => setClosed(new Set())}>{t("tree.expand")}</SegButton>
                    <SegButton onClick={() => setClosed(new Set(walkIds(nodes)))}>{t("tree.collapse")}</SegButton>
                  </div>
                  <CardDescription className="mt-0 text-[13px]">{t("tree.hint")}</CardDescription>
                </CardHeader>
                <CourseTree
                  courseId={courseId}
                  tree={nodes}
                  uploads={uploads.uploads}
                  closed={closed}
                  onToggle={toggle}
                  selected={picked}
                  onSelect={select}
                />
                <UploadDrop target={dropId && dropTitle ? { id: dropId, title: dropTitle } : null} onFiles={intake} />
              </>
            )}
          </Card>
          {pickedUpload ? (
            <UploadDetails
              upload={pickedUpload}
              onRetry={() => uploads.retry(pickedUpload)}
              onCancel={() => (uploads.cancel(pickedUpload.id), select(pickedUpload.parentId))}
            />
          ) : (
            !empty && (
              <TreeDetails
                courseId={courseId}
                tree={nodes}
                selected={picked}
                fresh={fresh === picked}
                onSelect={select}
                onAdded={added}
                onFiles={intake}
              />
            )
          )}
        </div>
      )}
      {showDeleted && <DeletedPanel courseId={courseId} onRestored={(id) => select(id)} />}
    </>
  );
}

function SegButton(props: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="inline-flex min-h-[38px] cursor-pointer items-center rounded-[9px] px-3.5 text-sm text-ink-2 outline-none hover:bg-paper hover:text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue"
      {...props}
    />
  );
}

/** courses.html `.when-empty-course`: start with a chapter or a folder. */
function EmptyCourse({ courseId, onAdded }: { courseId: string; onAdded: (item: { id: string; parentId: string | null }) => void }) {
  const t = useTranslations("content");
  const change = useContentChange(courseId);
  const toast = useContentToast();
  const first = (kind: "chapter" | "folder") =>
    change.mutate(
      { kind: "add", courseId, parentId: null, itemKind: kind, title: t(`newTitle.${kind}`) },
      { onSuccess: onAdded, onError: toast.failed },
    );
  return (
    <EmptyState
      icon={BookMarked}
      title={t("empty.title")}
      className="py-10"
      action={
        <div className="mt-1.5 flex flex-wrap justify-center gap-2.5">
          <Button size="sm" busy={change.isPending && change.variables?.kind === "add" && change.variables.itemKind === "chapter"} onClick={() => first("chapter")}>
            <BookMarked aria-hidden />
            {t("empty.chapter")}
          </Button>
          <Button variant="light" size="sm" disabled={change.isPending} onClick={() => first("folder")}>
            <Folder aria-hidden />
            {t("empty.folder")}
          </Button>
        </div>
      }
    >
      {t("empty.body")}
    </EmptyState>
  );
}
