"use client";

import { Download, Eye, ListTree, Play, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogActions, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { findNode, isContainer, moveTargets, type TreeNode, useContentChange } from "@/lib/content";
import { isDownloadOnlyMime } from "@/lib/review";
import { ReplaceFileButton } from "./replace-file-button";
import { AddMenu, FileChip, KindIcon, useContentToast, useMetaLine } from "./tree-parts";

const block = "grid min-w-0 grid-cols-1 gap-2 border-t border-line pt-3.5";
const label = "text-[13px] font-semibold text-ink-2";
const note = "text-[13px] text-ink-2";

/** courses.html `#details`: the picked item's title, who sees it, what it holds, Move to… and Delete. */
export function TreeDetails({
  courseId,
  tree,
  selected,
  fresh,
  onSelect,
  onAdded,
  onFiles,
}: {
  courseId: string;
  tree: TreeNode[];
  selected: string | null;
  /** Just added: its title is selected for typing. */
  fresh: boolean;
  onSelect: (id: string | null) => void;
  onAdded: (item: { id: string; parentId: string | null }) => void;
  onFiles: (files: File[], parentId: string | null) => void;
}) {
  const t = useTranslations("content.details");
  const kinds = useTranslations("content.kind");
  const meta = useMetaLine();
  const change = useContentChange(courseId);
  const toast = useContentToast();
  const [moving, setMoving] = useState(false);
  const hit = selected ? findNode(tree, selected) : null;

  if (!hit) {
    return (
      <Card aria-label={t("label")} className="sticky top-4 max-[1100px]:static">
        <p className={note}>{t("pick")}</p>
      </Card>
    );
  }
  const { node, parents } = hit;
  const published = !!node.publishedAt;
  const notReady = !!node.asset && node.asset.status !== "ready";
  const container = isContainer(node);
  const seen = published && parents.every((p) => !!p.publishedAt);
  const publish = (on: boolean) =>
    change.mutate(
      { kind: "publish", id: node.id, published: on },
      { onSuccess: () => toast.done(on ? "published" : "hidden", node.title), onError: toast.failed },
    );
  const remove = () =>
    change.mutate(
      { kind: "delete", id: node.id },
      { onSuccess: () => (toast.done("deleted", node.title), onSelect(parents.at(-1)?.id ?? null)), onError: toast.failed },
    );

  return (
    <Card aria-label={t("label")} className="sticky top-4 grid grid-cols-1 gap-4 max-[1100px]:static">
      <div className="flex min-w-0 items-center gap-2.5">
        <KindIcon node={node} className="size-[42px] rounded-xl" />
        <span className="grid min-w-0 flex-1 grid-cols-1">
          <small className="text-[12.5px] text-ink-2">{kinds(node.kind)}</small>
          <b className="font-display text-lg leading-snug [overflow-wrap:anywhere]"><bdi>{node.title}</bdi></b>
        </span>
      </div>

      <TitleField key={node.id} courseId={courseId} node={node} fresh={fresh} />

      <div className={block}>
        <span className={label}>{t("visible")}</span>
        <Switch checked={published} disabled={notReady} onCheckedChange={publish} className="justify-self-start">
          {published ? t("published") : t("notPublished")}
        </Switch>
        <div className="flex min-w-0 flex-wrap gap-1.5">
          {[...parents, node].map((x) => (
            <Badge key={x.id} variant={x.publishedAt ? "ok" : "warn"} className="text-xs">
              <bdi className="min-w-0 truncate">{x.title}</bdi>
            </Badge>
          ))}
        </div>
        <p className={note}>{seen ? t("seen") : notReady ? t("notReady") : t("unseen")}</p>
      </div>

      {(node.kind === "file" || node.kind === "video") && node.asset && (
        <FileBlock courseId={courseId} node={node} />
      )}

      {node.kind === "quiz" && (
        <div className={block}>
          <span className={label}>{t("linkedQuiz")}</span>
          <div className="flex min-w-0 items-center gap-3 rounded-xl bg-[#FBF5E8] p-3">
            <KindIcon node={node} className="bg-paper" />
            <b className="min-w-0 flex-1 truncate text-sm"><bdi>{meta(node)}</bdi></b>
          </div>
          <Link href="/quizzes" className="justify-self-start text-sm font-semibold text-ink underline decoration-2 underline-offset-4">
            {t("openQuizzes")}
          </Link>
        </div>
      )}

      {container && (
        <div className={block}>
          <span className={label}>{t("inside")}</span>
          <p className={note}>
            {meta(node)} · {t("level", { n: parents.length + 1 })}
          </p>
          <AddMenu courseId={courseId} where={t("addsInside", { name: node.title })} parentOf={() => node.id} onAdded={onAdded} onFiles={onFiles}>
            <Button variant="light" size="sm" className="min-h-10 justify-self-start px-3.5 text-[15px]">
              <Plus aria-hidden />
              {t("addInside")}
            </Button>
          </AddMenu>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-t border-line pt-3.5">
        <Button variant="light" size="sm" className="min-h-[42px] px-3.5 text-[15px]" onClick={() => setMoving(true)}>
          <ListTree aria-hidden />
          {t("move")}
        </Button>
        <Button
          variant="light"
          size="sm"
          busy={change.isPending && change.variables?.kind === "delete"}
          onClick={remove}
          className="min-h-[42px] border-[#B8341A] px-3.5 text-[15px] text-[#B8341A] shadow-[0_3px_0_#B8341A] not-disabled:hover:bg-coral-tint not-disabled:hover:shadow-[0_5px_0_#B8341A]"
        >
          <Trash2 aria-hidden />
          {t("delete")}
        </Button>
        <p className="w-full text-[13px] text-ink-2">{container ? t("deleteHintContainer") : t("deleteHint")}</p>
      </div>

      <MoveDialog courseId={courseId} tree={tree} node={node} open={moving} onOpenChange={setMoving} />
    </Card>
  );
}

/** Renames when the field is left or Enter is pressed; an empty title goes back to the old one. */
function TitleField({ courseId, node, fresh }: { courseId: string; node: TreeNode; fresh: boolean }) {
  const t = useTranslations("content.details");
  const change = useContentChange(courseId);
  const toast = useContentToast();
  const [value, setValue] = useState(node.title);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (fresh) ref.current?.select();
  }, [fresh]);
  const save = () => {
    const title = value.trim();
    if (!title || title === node.title) return setValue(node.title);
    change.mutate({ kind: "rename", id: node.id, title }, { onError: (e) => (setValue(node.title), toast.failed(e)) });
  };
  return (
    <div className={block}>
      <label htmlFor="det-title" className={label}>
        {t("title")}
      </label>
      <Input
        ref={ref}
        id="det-title"
        value={value}
        maxLength={200}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="min-h-[46px] text-[15px]"
      />
    </div>
  );
}

/** The file a file or video item holds, review link, replace-file control, and (files only) download policy. */
function FileBlock({ courseId, node }: { courseId: string; node: TreeNode }) {
  const t = useTranslations("content.details");
  const meta = useMetaLine();
  const change = useContentChange(courseId);
  const toast = useContentToast();
  const asset = node.asset!;
  const isVideo = node.kind === "video";
  const downloadOnly = !isVideo && isDownloadOnlyMime(asset.type);
  const effectivePolicy = downloadOnly ? "downloadable" : asset.downloadPolicy;
  const reviewLabel = isVideo
    ? t(node.publishedAt ? "reviewVideoPublished" : "reviewVideo")
    : t(node.publishedAt ? "reviewFilePublished" : "reviewFile");

  return (
    <>
      <div className={block}>
        <span className={label}>{t("file")}</span>
        <div className="flex min-w-0 items-center gap-3 rounded-xl bg-[#FBF5E8] p-3">
          <KindIcon node={node} className="bg-paper" />
          <div className="grid min-w-0 flex-1 grid-cols-1">
            <b dir="ltr" className="truncate text-start text-sm">{asset.name}</b>
            <small className="truncate text-[12.5px] text-ink-2">{meta(node)}</small>
          </div>
          {asset.status === "ready" ? <Badge variant="ok">{t("ready")}</Badge> : <FileChip node={node} />}
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-2 pt-1">
          <Button asChild size="sm" className="min-h-11 w-full text-[15px]">
            <Link href={`/courses/${courseId}/items/${node.id}`}>
              {isVideo ? <Play aria-hidden /> : <Eye aria-hidden />}
              {reviewLabel}
            </Link>
          </Button>
          <ReplaceFileButton courseId={courseId} itemId={node.id} kind={isVideo ? "video" : "file"} />
        </div>
      </div>
      {node.kind === "file" && asset.status === "ready" && (
        <div className={block}>
          <span className={label}>{t("policy")}</span>
          <Segmented
            aria-label={t("policyLabel")}
            value={effectivePolicy}
            onValueChange={(v) =>
              !downloadOnly &&
              node.assetId &&
              change.mutate(
                { kind: "policy", assetId: node.assetId, downloadPolicy: v as "view_only" | "downloadable" },
                { onError: toast.failed },
              )
            }
            className="justify-self-start"
          >
            <SegmentedItem value="view_only" disabled={downloadOnly}>
              <Eye aria-hidden />
              {t("viewOnly")}
            </SegmentedItem>
            <SegmentedItem value="downloadable" disabled={downloadOnly}>
              <Download aria-hidden />
              {t("downloadable")}
            </SegmentedItem>
          </Segmented>
          <p className={note}>
            {downloadOnly
              ? t("downloadOnlyHint")
              : effectivePolicy === "view_only"
                ? t("viewOnlyHint")
                : t("downloadableHint")}
          </p>
        </div>
      )}
    </>
  );
}

/** "Move to…": the keyboard and screen-reader way to move; it goes last in the place picked. */
function MoveDialog({
  courseId,
  tree,
  node,
  open,
  onOpenChange,
}: {
  courseId: string;
  tree: TreeNode[];
  node: TreeNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("content.move");
  const change = useContentChange(courseId);
  const toast = useContentToast();
  const targets = open ? moveTargets(tree, node.id) : [];
  const go = (parentId: string | null) => {
    const siblings = parentId ? (findNode(tree, parentId)?.node.children.length ?? 0) : tree.length;
    onOpenChange(false);
    change.mutate(
      { kind: "move", id: node.id, parentId, position: siblings },
      { onSuccess: () => toast.done("moved", node.title), onError: toast.failed },
    );
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>{t("title", { name: node.title })}</DialogTitle>
        <DialogDescription>{t("body")}</DialogDescription>
        {targets.length === 0 ? (
          <p className={note}>{t("none")}</p>
        ) : (
          <ul className="grid max-h-[50dvh] grid-cols-1 gap-1 overflow-y-auto">
            {targets.map((x) => (
              <li key={x.id ?? "top"}>
                <button
                  type="button"
                  onClick={() => go(x.id)}
                  style={{ paddingInlineStart: `${8 + x.path.length * 20}px` }}
                  className="flex w-full cursor-pointer items-center gap-3 rounded-xl py-2 pe-2 text-start outline-none hover:bg-[#FFF8E8] focus-visible:outline-3 focus-visible:outline-blue"
                >
                  {x.node ? <KindIcon node={x.node} /> : <span className="grid size-[34px] flex-none place-items-center rounded-[10px] bg-[#F3EBDA]"><ListTree aria-hidden className="size-[18px]" /></span>}
                  <b className="min-w-0 flex-1 truncate text-[14.5px] font-semibold">
                    <bdi>{x.node ? x.node.title : t("top")}</bdi>
                  </b>
                </button>
              </li>
            ))}
          </ul>
        )}
        <DialogActions>
          <DialogClose asChild>
            <Button variant="light" size="sm">{t("cancel")}</Button>
          </DialogClose>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
