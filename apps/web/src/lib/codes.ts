"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";

// Access code batches (step 6.6b, accounts.html `.v-codes` & code-batch.html).

export type CodeStatus = "redeemed" | "unredeemed" | "revoked";
export type CodeStatusFilter = "all" | CodeStatus;

export type CodeBatchRow = {
  id: string;
  courseId: string;
  courseTitle: string;
  name: string | null;
  codeCount: number;
  redeemedCount: number;
  isRevoked: boolean;
  createdAt: string;
  revokedAt: string | null;
};

export type CodeBatchSummary = {
  id: string;
  name: string | null;
  courseId: string;
  courseTitle: string;
  codeCount: number;
  redeemedCount: number;
  unredeemedCount: number;
  revokedCount: number;
  isRevoked: boolean;
  createdAt: string;
  createdBy: { name: string } | null;
  revokedAt: string | null;
  revokedBy: { name: string } | null;
};

export type BatchCodeRow = {
  id: string;
  serial: number;
  code: string | null;
  codeMasked: string;
  status: CodeStatus;
  redeemedAt: string | null;
  redeemedBy: {
    id: string;
    membershipId: string | null;
    email: string;
    name: string;
  } | null;
};

export type CodeBatchListPage = {
  items: CodeBatchRow[];
  nextCursor: string | null;
};

export type BatchCodesPage = {
  batchId: string;
  batch: CodeBatchSummary;
  totalFiltered: number;
  items: BatchCodeRow[];
  nextCursor: string | null;
};

export type CreateCodeBatchInput = {
  courseId: string;
  count: number;
  name?: string;
};

export type CreateCodeBatchResponse = {
  batch: {
    id: string;
    courseId: string;
    courseTitle: string;
    name: string | null;
    codeCount: number;
    redeemedCount: number;
    revokedAt: string | null;
    createdAt: string;
  };
  csv: string;
  codes: Array<{ serial: number; code: string }>;
};

export type RevokeCodeBatchResponse = {
  id: string;
  status: "revoked";
  revokedCodesCount: number;
  preservedEnrollmentsCount: number;
  revokedAt: string;
};

export const CODES_KEY = ["code-batches"] as const;

/** Normalize Arabic-Indic (٠-٩) and Extended Arabic-Indic (۰-۹) digits to ASCII 0-9. */
export function normalizeDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function codeBatchesPath(cursor?: string): string {
  const p = new URLSearchParams({ limit: "20" });
  if (cursor) p.set("cursor", cursor);
  return `/code-batches?${p}`;
}

export function batchCodesPath(
  batchId: string,
  filters: { status: CodeStatusFilter; q: string },
  cursor?: string,
): string {
  const p = new URLSearchParams({ limit: "50" });
  if (filters.status !== "all") p.set("status", filters.status);
  const q = filters.q.trim();
  if (q) p.set("q", q);
  if (cursor) p.set("cursor", cursor);
  return `/code-batches/${encodeURIComponent(batchId)}/codes?${p}`;
}

/** Splits `"ABCD-••••-••••"` into readable prefix and muted mask suffix. */
export function splitMaskedCode(codeMasked: string): { prefix: string; rest: string } {
  const dash = codeMasked.indexOf("-");
  if (dash === -1) return { prefix: codeMasked, rest: "" };
  return { prefix: codeMasked.slice(0, dash), rest: codeMasked.slice(dash) };
}

/** Builds a clean, cross-platform filename ending with `-codes.csv`. */
export function csvFilename(batchName: string | null | undefined, courseTitle: string): string {
  const raw = (batchName?.trim() || courseTitle.trim() || "access")
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${raw || "access"}-codes.csv`;
}

/** Triggers a one-time browser CSV download with a UTF-8 BOM so Excel preserves Arabic titles. */
export function downloadCsv(csv: string, filename: string): void {
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function useCodeBatches() {
  return useInfiniteQuery({
    queryKey: [...CODES_KEY, "list"],
    queryFn: ({ pageParam }) => fetchApi<CodeBatchListPage>(codeBatchesPath(pageParam)),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useBatchCodes(
  batchId: string,
  filters: { status: CodeStatusFilter; q: string },
  initial?: BatchCodesPage,
) {
  const isDefaultView = filters.status === "all" && filters.q.trim() === "";
  return useInfiniteQuery({
    queryKey: [...CODES_KEY, "one", batchId, filters.status, filters.q.trim()],
    queryFn: ({ pageParam }) => fetchApi<BatchCodesPage>(batchCodesPath(batchId, filters, pageParam)),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    initialData: isDefaultView && initial ? { pages: [initial], pageParams: [undefined] } : undefined,
    staleTime: isDefaultView ? 15_000 : 0,
  });
}

export function useCreateCodeBatch() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCodeBatchInput) => fetchApi<CreateCodeBatchResponse>("/code-batches", input),
    onSuccess: () => client.invalidateQueries({ queryKey: CODES_KEY }),
  });
}

export function useRevokeCodeBatch() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (batchId: string) =>
      fetchApi<RevokeCodeBatchResponse>(`/code-batches/${encodeURIComponent(batchId)}/revoke`, {}),
    onSettled: () => client.invalidateQueries({ queryKey: CODES_KEY }),
  });
}
