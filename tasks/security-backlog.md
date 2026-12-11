# Security backlog (Phase 11)

Hardening notes from the 10.3 security audit (run `itqan-run-1`). They are **not** confirmed vulnerabilities: each is a smaller weakness or a defence-in-depth gap found while reviewing. Step 11.5 triaged every item: resolved items are ticked with their step & test reference, and remaining items are marked _accepted_ with rationale (carried into Step 11.8 full audit or Phase 12 production hardening).

## Step 11.8 full audit (2026-12-11)

Three parallel audits (auth/CSRF, API/tenancy/push, frontend/infra) found 0 Critical, 10 High, 15 Medium, 12 Low. High and Medium findings were fixed with regression tests: admin-host fail-closed guard (`@AllowOnAdminHost`), CSRF origin guard, manual-grade review lock, teacher-only plaintext access codes (cleared on redeem/revoke), per-user throttlers (`resend`, `push`), session/push eviction on suspension, trusted-origin host matching, dashboard path normalisation, hardened service-worker URLs and `SafePageHtml`, safe social links, Docker/Nginx hardening. Phase 12 carry-over (_accepted_): a dedicated `ACCESS_CODE_ENC_KEY` with HKDF/AAD for code encryption, rotating the Firebase dev service-account key, digest-pinned images.

## Earlier ledger

- [x] Better Auth account endpoints: change-password, update-user, list and revoke sessions. — **Fixed in Step 11.8** (`account-policy.ts` `guardKeptAccountRoute`: active user/membership, student device cookie, `mustChangePassword` gate; `SAME_PASSWORD` refusal; other sessions always revoked; `name` 1–120 chars; `image` only null or under `R2_PUBLIC_URL`; reset-password token read from body or query; tested in `security-hardening.int.spec.ts`).
- [x] Attempt routes after access ends: answering, submitting and reviewing after an enrollment is terminated or the course or quiz is deleted. — **Fixed in Step 11.5** (`attempts.service.ts` `assertStudentQuizAccess` re-checks quiz `deletedAt`/`publishedAt` and `enrollments.checkAccess` on `saveAnswer`, `submit`, and student `getReview`; tested in `security-hardening.int.spec.ts`).
- [x] Pre-auth email cost. — **Fixed in Step 11.8**: per-email limit (`3 / 15 min`) on `/request-password-reset` and HTTP `/send-verification-email`, pre-auth verification only for `pending` accounts, reset emails only for verified non-suspended accounts; staff resend has a Nest `resend` throttler (`5 / 60 s`). Production Cloudflare WAF rules stay in Phase 12.
- [ ] _Accepted (operational control, Phase 12.3):_ Nginx error log (10R.9): access logs no longer contain tokens (`no_tokens` format), but nginx's error log always writes the full request line. Tokens are single-use and expire (72 h invitations, 1 h reset); production VPS keeps error logs short-lived (logrotate) and root-only.
- [x] Guardian consent across academies (10R.9 review). — **Resolved in Phase 10S** ([ADR-017](../docs/adr/017-no-guardian-consent.md): guardian consent feature and table removed completely).
- [x] Guardian consent personal data (10R.9 review). — **Resolved in Phase 10S** ([ADR-017](../docs/adr/017-no-guardian-consent.md): `guardian_consents` table dropped).
- [x] Docker build context: `.dockerignore` excludes `.env*` (keeping `!.env.example`) plus `nginx/certs`, `.claude`, `.mcp.json`, `.playwright-mcp`, `.impeccable`, `screens`. — **Fixed in Step 11.5** (`.dockerignore`).

## Accepted by the owner (10.3)

- Device-change and sign-out requests keep the 3 per hour per-email limit: it stops password guessing through these routes; a stranger can use up a student's attempts for an hour (student asks staff in person).
- register-with-code keeps its 409 USER_ALREADY_EXISTS; scanning is limited to 5 tries per 15 min per code.

## Super admin on the admin host (hunter-w1-17)

- [x] `apps/api/src/audit/audit.service.ts` `record()` when a super admin changes tenant data from the admin host. — **Resolved in Step 10S.16** (super admins are blocked from tenant routes via `ADMIN_DASHBOARD_ONLY` and act on academies exclusively through `/api/admin/tenants/:tenantId/...` wrapped in `runWithContext({ kind: "tenant", tenantId })`, tested in `admin-support.int.spec.ts` and `site-split.int.spec.ts`).
- [x] Unguarded writes to tenant data on the admin host (`QuestionBanksService`, `CoursesService.thumbnailAssetId`). — **Resolved in Steps 10S.16 & 11.5**: super admins can no longer invoke tenant-host routes (`10S.16`); `CoursesService.create`/`update` now validate `thumbnailAssetId` against tenant-scoped ready public `mediaAsset` (`400 ASSET_NOT_USABLE`, tested in `courses.int.spec.ts`).
- [x] `InvitationsService.resend` building emailed link from admin Host header. — **Resolved in Steps 10S.9/10S.10/10S.16**: `InvitationsService.resend` builds links via `joinHostFor(host, slug, role, primaryDomain)` and super admins cannot hit tenant-host invitation routes (`join-link.spec.ts`, `site-split.int.spec.ts`).
- [x] `AccessGuard` returning `true` at the end for a request with no context. — **Fixed in Step 11.5**: `AccessGuard` now throws `403 NO_ACCESS` when no recognized request context exists (`access.guard.spec.ts`).

## Notifications and live updates (SSE) (hunter-w1-09)

- [x] Process-wide cap on open SSE streams. — **Fixed in Step 11.5**: added `MAX_SSE_TOTAL_CONNECTIONS = 2000` (`503 SSE_CAPACITY_EXCEEDED` in `SseController`, tested in `sse.service.spec.ts`).
- [x] `writeEvent` / `sendHeartbeat` backpressure drop for stalled consumers. — **Fixed in Step 11.5**: drops connections when `res.writableLength > MAX_SSE_WRITABLE_BYTES` (64 KiB) while keeping normal transient backpressure alive (`sse.service.spec.ts`).
- [x] `sweepEndedSessions` in-flight guard and query chunking. — **Fixed in Step 11.5**: added `sweeping` re-entrancy guard and 500-ID chunking (`SSE_SESSION_SWEEP_CHUNK_SIZE`, tested in `sse.service.spec.ts`).
- [ ] _Accepted (by design / verified in 10S.17):_ SSE streams are re-checked against session existence/expiry; removing staff or suspending a user/membership deletes their sessions (`10S.17`), which `sweepEndedSessions` closes within 25 s.
- [x] `CreateAnnouncementSchema.body` max length. — **Fixed in Step 11.5**: capped at `4000` characters (`packages/shared/src/schemas/announcements.ts`, tested in `security-hardening.int.spec.ts`).

## Other (wildcard review) (hunter-w1-15)

- [x] `MeService.getMe()` leaking raw `tenant.settings` JSON to students. — **Fixed in Step 11.5**: non-staff callers now receive validated `readTenantSettings()` output with `defaultMaxDevices` and `*AssetId` omitted (`me.service.spec.ts`).
- [ ] _Accepted (low risk):_ `GET /api/health` returns `uptime` (`HealthCheckSchema` contract used by monitoring/smoke checks). Process restart timing is not sensitive in this threat model.
- [x] Reserved operational tenant slugs (`www`, `api`, `mail`, `dashboard`, `admin`, etc.). — **Resolved in Step 6.11a / 10S.8** (`RESERVED_TENANT_SLUGS` in `packages/shared/src/schemas/tenants-admin.ts`).

## Exams and attempts (hunter-w1-07)

- [x] `saveAnswer` racing `finalizeAttempt` outside a transaction. — **Fixed in Step 11.5**: `saveAnswer` locks the attempt row (`FOR UPDATE`) and re-checks `submittedAt === null` (plus linear navigation) inside the same transaction as the upsert (`attempts.service.ts`).
- [x] `saveAnswer`, `submit`, and `getReview` not re-checking enrollment / quiz `deletedAt` / `publishedAt`. — **Fixed in Step 11.5** (`assertStudentQuizAccess`, tested in `security-hardening.int.spec.ts`).
- [x] `getAttempt` enforcing device tie only before nominal deadline instead of `deadline + grace`. — **Fixed in Step 11.5**: `getAttempt` now uses `deadlineWithGraceMs` matching `getAnswers` (tested in `security-hardening.int.spec.ts`).
- [x] `extendTime` evaluating `isReviewReleased` before its transaction. — **Fixed in Step 11.5**: `extendTime` locks the attempt row (`FOR UPDATE`) and evaluates `submittedAt` and `isReviewReleased` inside the transaction (`attempts.service.ts`).
- [x] `docs/07-api.md` listing `GET /attempts/:id` for T and A. — **Fixed in Step 11.5** (`docs/07-api.md` updated to separate `GET /attempts/:id` (S) and `GET /attempts/:id/review` (S, T, A)).

## Students, devices and support requests (hunter-w1-04)

- [x] `SupportRequestsService.close()` accepting non-general requests without row lock. — **Fixed in Step 11.5**: `close()` now routes through `lockOpenRequest`, rejects non-`general` requests with `400 ONLY_GENERAL_CLOSEABLE`, and is documented in `docs/07-api.md` and `docs/api/openapi.json` (`support-requests-general.int.spec.ts`).
- [ ] _Accepted (by design, docs/05 §7 & ADR-016):_ `forceSignOut()` and `sign_out_other` approve delete all sessions of the user; under ADR-016 (one email, one academy), a student cannot hold a staff membership on another academy.
- [ ] _Accepted (by design, FR-D02 & ADR-016):_ `users.max_devices` and `devices` are global per person; under ADR-016 each user belongs to a single academy, so no cross-tenant device budget conflict exists.
- [x] `POST /support-requests` allowing teacher/assistant instead of student-only. — **Fixed in Step 11.5**: restricted to `@Roles("student")` (`support-requests.controller.ts`, `docs/api/openapi.json`, tested in `support-requests-general.int.spec.ts`).
- [x] `StudentsService.list()` cross-tenant cursor UUID existence oracle. — **Fixed in Step 11.5**: verifies cursor belongs to `tenantId` before querying (`400 INVALID_CURSOR`, tested in `security-hardening.int.spec.ts`).

## Staff, admin and audit logs (hunter-w1-08)

- [x] `AuditService.list()` exposing super-admin IP and User-Agent on tenant audit reads. — **Fixed in Step 11.5**: omits `ip` and `userAgent` (`null`) for super-admin actors when read from a tenant context (`audit-logs.int.spec.ts`).
- [x] `AttemptsService.moveDevice()` deleting previous-device sessions without `tenantId` filter. — **Fixed in Step 11.5**: scoped `session.deleteMany` to `tenantId: ctx.tenantId` (`security-hardening.int.spec.ts`).
- [x] `AssistantsService.create()` direct creation with `emailVerified: true` and staff-known password. — **Resolved in Steps 10R.3 & 10R.4** ([ADR-013](../docs/adr/013-account-provisioning.md): direct accounts are unverified and forced to change password on first sign-in).
- [x] `QuizzesService` unscoped on admin host. — **Resolved in Step 10S.16** (`AccessGuard` rejects super admins on tenant routes; admin host never mounts tenant quiz routes).

## Rate limits and resource use (hunter-w1-12)

- [ ] _Accepted (deferred to Phase 12.7a / Step 11.8):_ Better Auth's limiter keys by `X-Real-IP` + path; email-keyed limiting and shared database rate-limit storage are tracked for scale-out in Phase 12.7a.
- [ ] _Accepted (single-instance MVP, Phase 12.7a):_ Better Auth in-memory rate-limit store is adequate for the single-container deployment; move to shared DB store before horizontal scaling (12.7a item 3).
- [x] SSE process-wide cap. — **Fixed in Step 11.5** (`MAX_SSE_TOTAL_CONNECTIONS = 2000`, `sse.service.spec.ts`).
- [ ] _Accepted (deferred to Phase 12.3 / 12.7a):_ Nginx `limit_req`, explicit `client_max_body_size`, and Cloudflare `real_ip` ranges will be configured with the staging/production VPS nginx config in Phase 12.3.
- [ ] _Accepted (deferred to Phase 12.3):_ Express `trust proxy` / Cloudflare `CF-Connecting-IP` handling for Nest throttlers is paired with staging nginx `real_ip` configuration in Phase 12.3.

## Scheduled jobs (hunter-w1-11)

- [x] `failStalePendingUploads` deleting R2 object before claiming the DB row. — **Fixed in Step 11.5**: atomically flips `pending -> failed` first and calls `storage.delete` only when `count === 1` (`security-hardening.int.spec.ts`).
- [x] `notifyExamOpenings` and `notifyGradeReleases` notifying for soft-deleted courses. — **Fixed in Step 11.5**: added `course: { deletedAt: null }` to both queries (`security-hardening.int.spec.ts`).
- [x] `notifyGradeReleases` notifying suspended memberships and terminated enrollments. — **Fixed in Step 11.5**: filters `membership: { status: "active", enrollments: { some: { courseId, status: "active" } } }` (`security-hardening.int.spec.ts`).
- [ ] _Accepted (by design, FR-T04):_ Global users and devices of a purged tenant are retained by design (`jobs.int.spec.ts`).

## Tenant isolation and data references (hunter-w1-03)

- [x] `CoursesService.create`/`update` storing `thumbnailAssetId` without scoped ready/public check. — **Fixed in Step 11.5** (`assertPublicThumbnailAsset`, tested in `courses.int.spec.ts`).
- [ ] _Accepted (deferred to post-MVP scale-out):_ Composite `(tenant_id, id)` FKs / Postgres RLS. Every tenant write validates ownership via `ScopedPrismaClient` and `isolation.int.spec.ts` covers all tenant models; structural RLS/composite FKs are a post-MVP hardening enhancement.
- [x] `InvitationsService.check()` reading courses without `tenantId: inv.tenantId`. — **Fixed in Step 11.5** (`invitations.service.ts`).
- [x] `packages/auth/src/student-sign-in.ts` tenant-lookup cache across web/api processes. — **Resolved in Step 10S.18**: Better Auth now runs inside the API process (single-process MVP; multi-replica invalidation deferred to horizontal scaling).
- [x] `EnrollmentsService.terminate()` running `update` and `audit.record` outside a transaction. — **Fixed in Step 11.5**: wrapped atomic `updateMany({ where: { id, tenantId, status: "active" } })` + `audit.record(..., tx)` in one `systemPrisma.$transaction` (`security-hardening.int.spec.ts`).

## Comments, settings and emails (hunter-w1-10)

- [x] `CommentsService` accepting replies to hidden parents and showing replies under hidden parents to students. — **Fixed in Step 11.5**: blocks student replies to hidden parents (`400`) and excludes replies of hidden/deleted parents from student list (`security-hardening.int.spec.ts`).
- [ ] _Accepted (by design):_ Students whose enrollment ended may still edit or delete their own past comments (own data only; cannot post new questions or read lesson comments).
- [x] `joinLink` reusing raw Host header. — **Resolved in Steps 10S.9 & 10S.10**: links are built via `joinHostFor` using the resolved tenant slug / primary domain / `dashboard` host (`join-link.spec.ts`); unknown hosts are 404'd by `TenantMiddleware`.
- [x] Better Auth `user.name` max length on `update-user`. — **Fixed in Step 11.8** (1–120 chars, `security-hardening.int.spec.ts`).

## Cross-component and public lookups (hunter-w1-16)

- [x] `docker-compose.yml` env parity (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PLATFORM_ROOT_DOMAIN`, `ACCESS_CODE_HMAC_SECRET`, R2 vars) and production fail-closed secrets. — **Resolved in Steps 10.3 & 10S.18** (`docker-compose.yml`, `packages/auth/src/secrets.ts`, `apps/api/src/code-batches/crypto.ts`).
- [x] Origin / `Sec-Fetch-Site` check for cookie-authenticated unsafe requests. — **Fixed in Step 11.8** (`csrfOriginGuard` in `app.setup.ts`: rejects `same-site`/`cross-site` and foreign Origin/Referer with `403 CSRF_ORIGIN_MISMATCH`; tested in `security-hardening.int.spec.ts`). Separate dashboard domain stays in 12.2a.
- [x] `student-sign-in.ts` separate 60 s web-process tenant cache. — **Resolved in Step 10S.18** (Better Auth moved into API process; API middleware still 404s paused/deleted tenants immediately).
- [ ] _Accepted (by design, 256-bit unguessable token):_ `GET /invitations/check` resolves by token hash across tenants so invite links work reliably; register/accept enforces tenant-scoped courses and `one email, one academy`.

## Content, uploads and storage (hunter-w1-06)

- [ ] _Accepted (low risk, staff-only uploaders):_ Presigned PUT URLs remain valid for 15 minutes after `POST /uploads/:id/confirm`; only authenticated academy staff can upload, and shortening/ETag pinning can be added if untrusted uploads are ever introduced.
- [ ] _Accepted (deferred to Phase 12.3):_ `X-Content-Type-Options: nosniff` on the R2 public domain is a Cloudflare Transform Rule configured when production R2 custom domains are wired in Phase 12.3; private content is served through signed URLs with validated MIME types.
- [x] `courses.thumbnail_asset_id` unscoped UUID acceptance. — **Fixed in Step 11.5** (`courses.service.ts` + `courses.int.spec.ts`).
- [x] Staff `GET /content-items/:id/access` allowing access on soft-deleted parent course. — **Fixed in Step 11.5** (`content-access.service.ts`, tested in `security-hardening.int.spec.ts`).
- [ ] _Accepted (by design, docs/06 & docs/09):_ Student presigned GET URLs remain valid until expiry (5 min docs / 4 h video).

## Secrets and literal checks (hunter-w1-14)

- [x] Fail closed in production for `BETTER_AUTH_SECRET` and `ACCESS_CODE_HMAC_SECRET`, add both to `docker-compose.yml` api service and `.env.example`. — **Resolved in Step 10.3** (`secrets.ts`, `crypto.ts`, `docker-compose.yml`, `.env.example`).
- [x] `docker-compose.yml` API service missing `BETTER_AUTH_SECRET` and R2 env vars. — **Resolved in Step 10.3 / 10S.18** (`docker-compose.yml`).
- [x] Production session cookie `Secure` flag and `__Host-` prefix. — **Resolved in Step 10S.18** (`packages/auth/src/cookie-config.ts`, `cookie-config.spec.ts`).
- [x] Separate `ACCESS_CODE_HMAC_SECRET` required in production. — **Resolved in Step 10.3** (`apps/api/src/code-batches/crypto.ts`, `crypto.spec.ts`).
- [x] `.dockerignore` excluding `.env`. — **Fixed in Step 11.5** (`.dockerignore`).

## Sign-in, sessions and recovery (hunter-w1-01)

- [ ] _Accepted (low risk, reviewed in Step 11.8):_ `/sign-in/student` returns `token` in JSON body (bearer plugin is not enabled; session auth relies on HttpOnly cookie), so the token alone authenticates nothing.
- [ ] _Accepted (by design, docs/05 §5):_ Password reset revokes all sessions (`revokeSessionsOnPasswordReset: true`) while preserving device registrations; if an attacker bound the only slot, the student uses the built-in device-change request flow.
- [x] `/change-password` revoking other sessions server-side. — **Fixed in Step 11.8** (`afterPasswordChange` deletes all other sessions; student sessions keep their device binding).
- [ ] _Accepted (tracked in Phase 12.7a):_ Production `trustedOrigins` configured from `PLATFORM_ROOT_DOMAIN` with localhost removed (12.7a items 1–2; custom teacher domains already supported dynamically via `trustedOriginsFor` in `10S.10`).
- [x] `docker-compose.yml` passing `PLATFORM_ROOT_DOMAIN` to web (and sites). — **Resolved in Steps 10.3 & 11.2.3a** (`docker-compose.yml`).

## Guards and cookies (hunter-w1-02)

- [x] `AccessGuard` failing closed with `403 NO_ACCESS` when no request context exists. — **Fixed in Step 11.5** (`access.guard.ts`, `access.guard.spec.ts`).
- [x] API-level `Origin` / `Sec-Fetch-Site` check. — **Fixed in Step 11.8** (see above).
- [ ] _Accepted (low risk, own-account scope):_ `@Public` routes `/api/codes/redeem` and `/api/invitations/accept` require a valid session cookie and act only on the signed-in user's own enrollment/membership.
- [ ] _Accepted (invariant enforced by schema + ADR-016):_ `DeviceGuard` assumes student memberships do not switch in-place to staff without session invalidation (`admin-members` role switches revoke sessions).
- [ ] _Accepted (single-instance MVP):_ Per-process tenant lookup cache (60 s TTL); add cross-replica invalidation if scaled horizontally.

## Invitations, codes and enrollments (hunter-w1-05)

- [x] Reactivating a terminated enrollment via invitation accept or code redemption clears `terminatedAt` and `terminatedBy`. — **Fixed in Step 11.5** (`invitations.service.ts`, `code-redemption.service.ts`, tested in `security-hardening.int.spec.ts`).
- [x] `EnrollmentsService.terminate()` atomic conditional `updateMany` + `audit.record` in one transaction. — **Fixed in Step 11.5** (`enrollments.service.ts`, tested in `security-hardening.int.spec.ts`).
- [ ] _Accepted (minor UX enhancement, not a security gap):_ `EnrollmentsService.terminate` does not emit SSE `enrollment_terminated`; all access checks read the database live, so access ends immediately on the next request.
- [ ] _Accepted (low risk, own-account scope):_ `/codes/redeem` and `/invitations/accept` act only for the signed-in user; suspended users and memberships are rejected inside the transaction.
- [ ] _Accepted (mitigated by owner decision 10.3 & 10R.3):_ `registerWithCode` unverified account creation is rate-limited (`5 / 15 min` per code) and cannot sign in until email verified (`status: "pending"`).
- [ ] _Accepted (by design, FR-D02 & ADR-016):_ `maxDevices` is set from the academy's `defaultMaxDevices`; under ADR-016 each student belongs to one academy.
- [ ] _Accepted (low risk, staff-only):_ `InvitationsService.resend` refreshing an expired invitation without duplicate-active check; both invitations are staff-issued for the same tenant and email.

## Deployment, CI and supply chain (hunter-w1-13)

- [x] Top-level `permissions: contents: read` in `.github/workflows/ci.yml`. — **Resolved in Step 10.4** (`.github/workflows/ci.yml` lines 11–12). _Accepted (deferred to Phase 12.3):_ digest-pinning CI actions and Docker base images before production release.
- [x] `.dockerignore` excluding `.env`, `.env.*` (`!.env.example`), `nginx/certs`, `.claude`, `.mcp.json`, `.playwright-mcp`, `.impeccable`, `screens`. — **Fixed in Step 11.5** (`.dockerignore`).
- [x] Nginx `/api/sse` preserving server-level forwarding headers (`Host`, `X-Real-IP`, `X-Forwarded-*`). — **Resolved in Step 10.3** (`nginx/nginx.conf` sets headers at server level).
- [ ] _Accepted (deferred to Phase 12.3):_ Cloudflare `real_ip` ranges in staging/production nginx config.
- [x] `docker-compose.yml` passing `PLATFORM_ROOT_DOMAIN` to `web` and `sites`. — **Resolved in Steps 10.3 & 11.2.3a** (`docker-compose.yml`). Staging `BETTER_AUTH_URL` and `trustedOrigins` are tracked in Phase 12.3 / 12.7a.
- [ ] _Accepted (local dev only):_ Local compose gateway port binding (`${GATEWAY_PORT:-8080}:80`); staging/production bind through TLS + Cloudflare firewall in Phase 12.3.
- [ ] _Accepted (deferred to Phase 12.3):_ Staging/production nginx `default_server` returning `444` for unknown hosts and restricting origin traffic to Cloudflare IPs.
