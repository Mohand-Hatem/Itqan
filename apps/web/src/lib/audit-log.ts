"use client";

import type { AuditLogCategory } from "@itqan/shared";
import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";

// Activity log tab on /notifications (step 9.10b): GET /api/audit-logs (teacher only).

export type AuditLogItem = {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  meta: Record<string, unknown>;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  actor: { id: string; name: string; email: string } | null;
  actorRole: "teacher" | "assistant" | "student" | null;
};

type Page = { items: AuditLogItem[]; nextCursor: string | null };

export type AuditAboutFilter = "all" | Exclude<AuditLogCategory, "auth">;

export type AuditLogFilters = {
  /** "all", "signin", or a staff user's UUID. */
  who: string;
  about: AuditAboutFilter;
  /** Local YYYY-MM-DD date string or "". */
  from: string;
  /** Local YYYY-MM-DD date string or "". */
  to: string;
};

export const AUDIT_LOG_KEY = ["audit-logs"] as const;
const PAGE_SIZE = 25;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Converts YYYY-MM-DD inputs into start-of-day / end-of-day ISO bounds in the browser's time zone. */
export function dateRangeBounds(from: string, to: string): { fromIso?: string; toIso?: string } {
  const out: { fromIso?: string; toIso?: string } = {};
  const fm = DATE_RE.exec(from.trim());
  if (fm) {
    out.fromIso = new Date(Number(fm[1]), Number(fm[2]) - 1, Number(fm[3]), 0, 0, 0, 0).toISOString();
  }
  const tm = DATE_RE.exec(to.trim());
  if (tm) {
    out.toIso = new Date(Number(tm[1]), Number(tm[2]) - 1, Number(tm[3]), 23, 59, 59, 999).toISOString();
  }
  return out;
}

/** True when "Sign-in attempts" is combined with a non-people category (no entry can match both). */
export function isImpossibleAuditFilter(f: AuditLogFilters): boolean {
  return f.who === "signin" && f.about !== "all" && f.about !== "people";
}

export function auditLogPath(f: AuditLogFilters, cursor?: string): string {
  const p = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (f.who === "signin") {
    p.set("category", "auth");
  } else {
    if (f.who !== "all") p.set("actorUserId", f.who);
    if (f.about !== "all") p.set("category", f.about);
  }
  const { fromIso, toIso } = dateRangeBounds(f.from, f.to);
  if (fromIso) p.set("from", fromIso);
  if (toIso) p.set("to", toIso);
  if (cursor) p.set("cursor", cursor);
  return `/audit-logs?${p}`;
}

export function useAuditLogs(f: AuditLogFilters, enabled: boolean) {
  const impossible = isImpossibleAuditFilter(f);
  return useInfiniteQuery({
    queryKey: [...AUDIT_LOG_KEY, f],
    queryFn: ({ pageParam }) =>
      impossible
        ? Promise.resolve<Page>({ items: [], nextCursor: null })
        : fetchApi<Page>(auditLogPath(f, pageParam)),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
  });
}

export function isFailureAction(action: string): boolean {
  return action === "auth.sign_in.failure" || action.endsWith(".failed") || action.endsWith(".failure");
}

/** Known action keys under `notifications.log.actions`; any unknown action falls back to "other". */
export const KNOWN_AUDIT_ACTIONS = new Set([
  "announcement_create",
  "assistant_create",
  "assistant_delete",
  "attempt_extend_time",
  "attempt_move_device",
  "attempt_start",
  "attempt_submit",
  "auth_sign_in_success",
  "auth_sign_in_failure",
  "code_redeem",
  "code_register",
  "code_batch_create",
  "code_batch_revoke",
  "comment_delete",
  "comment_hide",
  "comment_unhide",
  "content_create",
  "content_delete",
  "content_move",
  "content_publish",
  "content_restore",
  "content_update",
  "course_create",
  "course_delete",
  "course_publish",
  "course_update",
  "device_revoke",
  "enrollment_grant",
  "enrollment_terminate",
  "invitation_accept",
  "invitation_create",
  "invitation_redeem",
  "invitation_resend",
  "invitation_revoke",
  "media_update",
  "media_upload",
  "member_create",
  "member_delete",
  "member_update",
  "question_create",
  "question_delete",
  "question_update",
  "question_bank_create",
  "question_bank_delete",
  "question_bank_update",
  "quiz_create",
  "quiz_delete",
  "quiz_open_review",
  "quiz_publish",
  "quiz_release_grades",
  "quiz_unpublish",
  "quiz_update",
  "settings_update",
  "student_force_signout",
  "student_max_devices",
  "student_reactivate",
  "student_suspend",
  "support_request_approve",
  "support_request_close",
  "support_request_create",
  "support_request_reject",
  "tenant_settings_update",
  "user_password_reset_by_admin",
]);

export function auditActionKey(action: string): string {
  const normalized = action.replaceAll(".", "_");
  return KNOWN_AUDIT_ACTIONS.has(normalized) ? normalized : "other";
}

/** Formats non-empty meta entries into readable key/value pairs for the expanded row drawer. */
export function formatMetaEntries(meta: Record<string, unknown>): { key: string; value: string }[] {
  const out: { key: string; value: string }[] = [];
  for (const [key, raw] of Object.entries(meta)) {
    if (raw === null || raw === undefined || raw === "") continue;
    let value: string;
    if (typeof raw === "string") value = raw;
    else if (typeof raw === "number" || typeof raw === "boolean") value = String(raw);
    else if (Array.isArray(raw)) {
      if (raw.length === 0) continue;
      value = raw.map((v) => (typeof v === "object" ? JSON.stringify(v) : String(v))).join(", ");
    } else {
      const json = JSON.stringify(raw);
      if (json === "{}") continue;
      value = json;
    }
    out.push({ key, value });
  }
  return out;
}
