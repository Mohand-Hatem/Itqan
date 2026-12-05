"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fetchApi } from "@/lib/browser-api";
import { countAssetUses, findNode, type TreeNode } from "@/lib/content";
import type { Course } from "@/lib/courses";
import { FileReview } from "./file-review";
import { VideoReview } from "./video-review";

/** Hosts FileReview or VideoReview for `/courses/[id]/items/[itemId]`, keeping live TanStack Query sync with the tree. */
export function ItemReviewPage({
  initialCourse,
  initialTree,
  itemId,
}: {
  initialCourse: Course;
  initialTree: TreeNode[];
  itemId: string;
}) {
  const t = useTranslations("review");
  const treeQuery = useQuery({
    queryKey: ["content", initialCourse.id, "live"],
    queryFn: () => fetchApi<TreeNode[]>(`/courses/${initialCourse.id}/tree`),
    initialData: initialTree,
    staleTime: 15_000,
  });

  const tree = treeQuery.data ?? initialTree;
  const hit = findNode(tree, itemId);

  if (!hit || (hit.node.kind !== "file" && hit.node.kind !== "video") || !hit.node.asset) {
    return (
      <Card className="mt-6 grid justify-items-center gap-3 p-10 text-center">
        <b className="font-display text-xl">{t("missing.title")}</b>
        <p className="max-w-[44ch] text-sm text-ink-2">{t("missing.body")}</p>
        <Button asChild size="sm">
          <Link href={`/courses/${initialCourse.id}`}>{t("banner.backToCourse")}</Link>
        </Button>
      </Card>
    );
  }

  if (hit.node.kind === "video") {
    return (
      <VideoReview
        courseId={initialCourse.id}
        courseTitle={initialCourse.title}
        node={hit.node}
        parents={hit.parents}
      />
    );
  }

  return (
    <FileReview
      courseId={initialCourse.id}
      courseTitle={initialCourse.title}
      node={hit.node}
      parents={hit.parents}
      assetUses={countAssetUses(tree, hit.node.assetId)}
    />
  );
}
