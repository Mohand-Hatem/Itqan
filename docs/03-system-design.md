# System design

## 1. Architecture

A modular monolith: one Next.js app and one NestJS app, behind Nginx on one VPS. Everything stateful lives in managed services.

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| CF[Cloudflare DNS + proxy]
  CF --> NG[Nginx on VPS]
  NG -->|/api/auth/*, pages| WEB[Next.js]
  NG -->|/api/*, /sse| API[NestJS]
  WEB --> DB[(Neon Postgres)]
  API --> DB
  B -->|presigned PUT/GET| R2[(Cloudflare R2)]
  API --> R2
  API --> RS[Resend email]
  API --> FCM[Firebase Cloud Messaging]
  API --> SN[Sentry]
  WEB --> SN
```

- **Sites ([ADR-015](adr/015-central-dashboard-teacher-sites.md), [ADR-018](adr/018-one-sites-app-with-templates.md)):** `apps/web` serves the central staff dashboard (`dashboard.<root-domain>`) and the Admin Dashboard (`admin.<root-domain>`). One sites app (`apps/sites`, Phase 11) serves every teacher's website: public pages from the academy's template, and the student area. Nginx routes each host to its app; `/api/*` goes to the same API from every host, so the browser always sees one origin. Better Auth runs inside the API (10S.18), and `/api/auth/*` goes to the API on every host. In Production the dashboards get their own parent domain, separate from teacher sites (ADR-015 §12).
- **Next.js** renders pages. It hosts no auth: Better Auth is mounted in the NestJS API with its own Node handler (`better-auth/node`, 10S.18, [ADR-015](adr/015-central-dashboard-teacher-sites.md) §11).
- **NestJS** holds all business logic and authorization. It validates sessions with the shared Better Auth instance.
- Both use one Prisma client from `packages/database`.
- File bytes never pass through the VPS: browsers upload to and download from R2 directly.

## 2. Tenancy

- **Model:** shared database, `tenant_id` on every tenant-owned table.
- **Resolution:** from `Host`, three kinds (10S.8, 10S.10):
  - **Teacher site:** the full host is looked up in `tenant_domains` (for example `alawal.com` → its tenant); `drahmed.<root-domain>` → `tenants.slug = 'drahmed'` still works for development and as a fallback.
  - **Dashboard:** `dashboard.<root-domain>`. The tenant comes from the signed-in staff member's session (`sessions.tenant_id`, filled by the server at sign-in from their one staff membership), never from the client. No session, no tenant.
  - **Super admin:** `admin.<root-domain>`.
- **Enforcement:** a Prisma client extension injects `tenant_id` into every query on tenant-owned models. The tenant comes from request context (AsyncLocalStorage), never from the client.
  - `prisma` (scoped) is the default for app code. `systemPrisma` (raw) is only for code with no request: seed, scheduled jobs, tenant lookup by host.
  - Reads and writes get `tenantId = <current tenant>`; creates set it; a different tenant in the arguments, or moving a row to another tenant, throws `TENANT_MISMATCH`. A tenant-owned query with no context throws `NO_TENANT_CONTEXT`; an operation the extension cannot scope throws `UNSUPPORTED_OPERATION`. The super admin context passes through.
  - Limits: raw SQL (`$queryRaw`) is not covered, so filter `tenant_id` by hand. Nested relation reads are safe because their parent row is scoped. Queries are lazy, so await them inside the request.
  - `TENANT_MODELS` lists tenant-owned models; a unit test fails if a model with `tenantId` is missing from it.
- **Later:** Postgres RLS as a second lock. TLS for teacher domains through Cloudflare for SaaS (decided in the Production phase).
- **Identity:** `users` are one per email, and each user has at most one membership: one email, one academy ([ADR-016](adr/016-one-email-one-academy.md)). `memberships` link a user to a tenant with a role and status.
- **Sessions:** cookies are host-only, so each site has its own session. The device cookie is set per domain ([ADR-015](adr/015-central-dashboard-teacher-sites.md), amends ADR-004).
- **Route split:** staff routes answer only on the dashboard host, student routes only on teacher sites, super admin routes only on the admin host (FR-T08).

## 3. Request pipeline (NestJS guards, in order)

1. **Tenant:** resolve the tenant from the host (teacher site) or from the session (dashboard); 404 if unknown or deleted. The route must belong to this kind of site (FR-T08).
2. **Session:** Better Auth session is valid.
3. **Access status:** user not suspended; membership active; membership role not in `tenant.paused_roles`.
4. **Device (students):** device cookie matches an active device of this user, and matches `session.device_id`.
5. **Role and permission:** the role allows this action (SRS §2).
6. **Resource:** enrollment, file, quiz or attempt checks belong to the service.

Failures return 401/403 with a machine-readable `reason` (`DEVICE_NOT_REGISTERED`, `SESSION_ON_OTHER_DEVICE`, `TENANT_PAUSED`, …) that the frontend shows in the user's language.

## 4. Storage

| What | Where | Access |
|---|---|---|
| Course files, videos | R2 bucket `private`, key `tenants/{tenantId}/{assetId}` | Presigned GET after checks |
| Logos, thumbnails, hero images | R2 bucket `public`, key `tenants/{tenantId}/…` | Public URL via Cloudflare |
| Metadata | `media_assets` table | — |

- **Buckets per environment:** `itqan-dev-private` / `itqan-dev-public` for development; staging and production get their own pair. Setup: [10-dev-setup.md §7](10-dev-setup.md).
- **Upload:** client asks the API → API checks role, type and size limits → returns a presigned PUT (15 min) → client uploads → client calls `confirm` → API checks the object with `HEAD` and marks the asset `ready`.
- **Download/view:** presigned GET. Documents: 5 min. Videos: 4 hours (range requests continue during playback); the player asks for a new URL on 403.
- **Videos:** MP4 (H.264/AAC), 720p recommended. A moving CSS watermark shows the student's name and email.
- **Usage:** storage per tenant = `SUM(media_assets.file_size)`. No counter tables.

## 5. Notifications

```mermaid
flowchart LR
  E[Service event, e.g. grade released] --> N[NotificationsService.create]
  N --> T[(notifications table)]
  N -->|user connected| S[SSE stream]
  N -->|important type| P[FCM push]
  N -->|important type| M[Resend email]
```

- SSE endpoint `GET /api/sse`: one stream per tab, held in an in-memory `Map<userId, Set<stream>>`. One API instance is assumed; Redis pub/sub is needed only with more than one.
- SSE also carries control events: `session_revoked`, `device_revoked`, `enrollment_terminated`.
- Push tokens are stored per device and deleted when the device is revoked.
- Nginx: `proxy_buffering off` and a long read timeout on `/api/sse`.

## 6. Scheduled jobs (`@nestjs/schedule`)

| Job | Every |
|---|---|
| Delete expired sessions, and unused invitations 30 days after they expire (staff can resend an expired invitation until then) | 1 hour |
| Mark pending uploads older than 24 hours `failed` and delete their R2 object | 1 hour |
| Notify students of grades released at close time (`on_close`, and `all_submitted` falling back to close time) | 1 minute |
| Send "exam opening" to enrolled students when a published quiz opens | 1 minute |
| Purge tenants soft-deleted more than 30 days ago (R2 prefix `tenants/{id}/` first, then all tenant rows), with a platform audit entry `tenant.purge` | 1 day (03:00) |

Code: `apps/api/src/jobs/` (`JobsService` holds the jobs, `JobsScheduler` the timers). Jobs are idempotent: each claims its work with a conditional write (`quizzes.release_notified_at`, `quizzes.opening_notified_at`, asset status), so a second run or a second server does nothing. Manual release and the `all_submitted` release on submit set the same release marker. Jobs are never the only authority: exam windows and grade visibility are also checked on every read. `JOBS_ENABLED=false` turns the timers off (tests set it). Bulk emails go out in the background, about 600 ms apart, to stay under Resend's rate limit.

## 7. Deployment

```text
Hostinger VPS (Docker Compose)
  nginx    TLS from Cloudflare origin cert; routes by path
  web      Next.js (standalone build)
  api      NestJS
External: Neon (`main` for production, `dev` for testing), R2, Resend, FCM, Sentry, uptime monitor
```

- **We are in development and testing.** Only the Local row below is in use. The preview, staging, production, hosting plan and teacher domains (Cloudflare for SaaS) are decided with the owner in the Production phase (Phase 12), after everything else is done. The rows below are the draft from ADR-009.
- **Environments** (ADR-009, draft):

  | Environment | Where | When | Database |
  |---|---|---|---|
  | Local | docker-compose on the developer's machine (Postgres, web, api, nginx); teacher sites via `<slug>.localhost` or a local teacher domain, the dashboard via `dashboard.localhost` | Every step and all tests | Docker Postgres |
  | Preview | Vercel (web) + Render free Docker service (api); `/api/*` reaches the API through Next.js rewrites; one demo tenant via `PREVIEW_TENANT_SLUG` | Teacher demo before buying the server (step 12.1) | Neon `dev` |
  | Staging | VPS, `docker-compose.staging.yml`, `*.staging.<root-domain>` | After the teacher approves (step 12.3) | Neon `dev` |
  | Production | VPS, production compose stack, `*.<root-domain>` | Launch (step 12.7) | Neon `main` |
- **DNS:** wildcard `*.<root-domain>` proxied by Cloudflare; each teacher points their own domain to us.
- **Shared services:** one R2 account (files under `tenants/{tenantId}/`) and one Resend account for every tenant, owned by us. Teachers never hold API keys.
- **Email:** SPF, DKIM and DMARC on our sending domain. Emails show the tenant's name as the sender name and the tenant's contact email as reply-to.
- **Backups:** Neon point-in-time restore plus a nightly `pg_dump` to a separate R2 bucket. Restore tested monthly.
- **CI:** GitHub Actions: lint, typecheck, tests, build images. Deploy by hand at first.

## 8. Scaling path (do not build now)

| Trigger | Add |
|---|---|
| More than one API instance | Redis pub/sub for SSE fan-out |
| Bulk email or imports slow requests | BullMQ worker |
| Video quality or leak complaints | Bunny Stream (swap the `media_assets.provider`) |
| A teacher wants their own server | Same code deployed for one tenant (paid tier, ADR-015) |
| A teacher wants emails from their own domain | Verify that domain in our Resend account |
| Native app planned | Hardware device ID in place of the cookie |
