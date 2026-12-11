# UI later: two tracks and the UI waiting list

The design is not chosen yet, so all UI work waits ([ADR-010](adr/010-backend-first-ui-later.md)). This file explains how work continues meanwhile and keeps the list of everything UI that is waiting.

## The rule in one line

Until the owner says the design is chosen, we build business logic only. Anything that is UI gets named in the step brief or report and added to the waiting list below.

## The two tracks

**Track A, now (business logic).** Every step in [`tasks/todo.md`](../tasks/todo.md) without ⏸, in order: Phase 4 → 9, then 10.1–10.6, then Phase 10R, then Phase 10S (central dashboard, teacher sites, one email per academy, no guardian consent, no payments). Steps that mix an API and a page are split, and only the "a" part (API and tests) is done now.

**Track B, after the design is chosen (UI).** In this order:
1. Step 3.1, the design gate: the method is written in `docs/11-design.md` from the chosen dashboard design in `screens/dashboard/`.
2. The rest of Phase 3 (tokens, fonts and RTL, components, layouts, middleware and branding, states pages).
3. The central staff dashboard: every staff page below, each on its finished API.
4. The sites app ([ADR-018](adr/018-one-sites-app-with-templates.md)): host → academy, the template registry and the first template `al-awal` (from the `screens/al-awal*` designs), then the student area inside it.
5. Step 3.8 (accessibility and responsive audit) and the UI checkpoints.
6. Then Phase 12, Production, decided with the owner when everything else is done.

Track B is Phase 11 (UI, frontend and security) in [`tasks/todo.md`](../tasks/todo.md): steps 1 to 4 above plus the security steps that need real pages. It must be done before Phase 12. The design can be chosen at any time: the step in progress is finished, then work switches to Track B. Choosing it before Phase 8 starts keeps the UI backlog from becoming one very large block.

## What counts as UI

Pages, components, layouts, styling, colours, fonts, icons, illustrations, animation, responsive behaviour, and the frontend wiring of a page (forms, TanStack Query hooks, client state). Also browser-only features: service workers and push (step 9.4).

Not UI, so it is done now: database, API endpoints, guards, validation schemas in `packages/shared`, reason codes and message keys the API returns, email content in plain layouts, tests.

## How the reminder looks

Every step brief has a "UI part" line (CLAUDE.md rule 1), for example:

```text
UI part:        waits for the design. The device-change request screen is added to docs/12-ui-later.md (step 5.5).
```

or `UI part: none` when the step is pure logic. If UI comes up in the middle of a step, the owner is told in one line and the item is added to "Found during Track A" below.

## Design candidates

Exploration lives in `screens/` as plain HTML test pages. The staff dashboard design is `screens/dashboard/` (with `screens/test/shared/itqan.css`); `screens/al-awal*` is the first teacher's own site. Exploring designs there when the owner asks is allowed; it is how the design gets chosen, and it does not count as building UI.

## UI waiting list

Built in Phase 11, in this order. "API from" is the Track A step the page uses.

| Step | UI to build | API from |
|---|---|---|
| 3.1–3.7 | Design gate, tokens, fonts and RTL, components, layouts, middleware and branding, states pages. **Built** (2026-12-02, step 11.1; sites branding & middleware in 11.2.3a; Admin shell in 11.2.2a). | — |
| 4.5 | Login, forgot-password and reset-password pages. **Built** across all 3 hosts: staff dashboard (2026-12-03), student sites app (2026-12-09, step 11.2.3c with `USE_DASHBOARD` & `USE_PRIMARY_DOMAIN`), and Admin Dashboard (2026-12-10, step 11.2.2a). | 4.2, 4.4, 5.3 |
| 4.9b | Frontend auth context, signed-in user in layouts. **Built** for staff dashboard (2026-12-03), student sites app (`useStudentMe`, 2026-12-09, step 11.2.3c), and Admin Console (`loadAdmin`, 2026-12-10, step 11.2.2a). | 4.9a |
| 5.5 | Blocked screens with reason messages (`DEVICE_LIMIT`, `SESSION_ON_OTHER_DEVICE`, `DEVICE_NOT_REGISTERED`), `/device-requests` and `/signout-requests` forms with `REQUEST_ALREADY_OPEN` & `*_NOT_NEEDED` states. **Built** in `apps/sites` at `/blocked` (2026-12-09, step 11.2.3c). | 4.8, 5.3, 5.4, 5.6, 5.7 |
| 5.8b | Dashboard requests page (approve and reject). **Built** (2026-12-03) with the 9.8b staff side: `/requests`. | 5.8a |
| 5.10b | Student devices page. **Built** in `apps/sites` on `/learn/profile` (`GET /api/me/devices`, 2026-12-09, step 11.2.3g). | 5.10a |
| 6.2 | Course list and course form. **Built** (2026-12-03): `/courses`, and the header of `/courses/[id]`. | 6.1 |
| 6.4 | `/join` page: register or accept, including accept with password (10R.6) and one-academy refusal (10S.3). **Built** for staff dashboard (2026-12-03) and student sites app (`/join?token=`, 2026-12-09, step 11.2.3c). | 6.3, 10R.6, 10S.3 |
| 6.6b | Access codes (staff side) + register-with-code and redeem pages (student side). **Built** for staff (`/accounts?tab=codes`, `/codes/[id]`, 2026-12-05) and students (`/redeem` & `/learn/profile#subscriptions`, 2026-12-09, steps 11.2.3c & 11.2.3g). | 6.5, 6.6a |
| 6.8b | Students list and detail. **Built** (2026-12-03): the Students tab of `/accounts` and `/students/[id]`. | 6.8a |
| 6.8c | Student page: quiz results with rescue buttons, progress, History, the joining code. **Built** (2026-12-03). | 6.8b |
| 6.10b | Assistant management page. **Built** (2026-12-03): the Staff tab of `/accounts`. | 6.10a |
| 6.11b | Super admin tenant list and create tenant. **Built** on `admin.<root>` `/` (`AcademiesView` & `CreateAcademyDialog`, 2026-12-10, step 11.2.2a). | 6.11a |
| 6.12b | Super admin pause, suspend, soft delete. **Built** on `admin.<root>` `/tenants/[id]` (confirmed role pauses, typed-slug delete, membership & global suspension, 2026-12-10, step 11.2.2b). | 6.12a |
| 7.3 | Upload component with progress. **Built** (2026-12-03) on `/courses/[id]`. | 7.1, 7.2 |
| 7.6 (staff) | File and video review pages (`file-review.html`, `video-review.html`), "Replace the file", and review links in `/courses/[id]/items/[itemId]`. **Built** (2026-12-05; RTL PDF canvas fixed 2026-12-10). | 7.6 |
| 7.5 | Tree editor with drag and drop. **Built** (2026-12-03) on `/courses/[id]`. | 7.4 |
| 7.7 | Student course page (tree and viewer). **Built** in `apps/sites` at `/learn/courses/[courseId]/[[...itemId]]` (2026-12-09, step 11.2.3e). | 7.6 |
| 7.8 | PDF viewer and download policy. **Built** in `apps/sites` (`FileViewer` with `pdfjs-dist`, LTR Canvas2D fix, local CMaps/fonts, strict `view_only` gating, 2026-12-09/10). | 7.6 |
| 7.9 | Video player, URL refresh, moving watermark. **Built** in `apps/sites` (`VideoPlayer` with custom overlay controls, container fullscreen keeping `.video-wm` visible, URL refresh, progress resume, 2026-12-09/10). | 7.6 |
| 7.12 | Settings page and public pages. **Built** for staff (`/profile`, 2026-12-03) and teacher sites (`templates/al-awal` & `templates/classic`, 2026-12-09, step 11.2.3b). | 7.11 |
| — | The Notifications part of `/profile` ("Alerts in this browser", "Live updates"): **Built & verified** (2026-12-11, step 9.4). | 9.3, 9.4 |
| 8.2 | Question editor. **Built** (2026-12-03): `/quizzes/banks`. | 8.1 |
| — | An image on a question ("Add an image" in the editor): deferred (optional follow-up). | 8.9 |
| — | Renaming and deleting a question bank: owner's pick in 8.2 — deferred. | 8.1 |
| 8.4 | Quiz builder. **Built** (2026-12-04): `/quizzes`, `/quizzes/new`, `/quizzes/[id]`. | 8.3 |
| 8.9 | Exam-taking page with countdown and autosave status. **Built** in `apps/sites` at `/learn/exams`, `/learn/exams/[quizId]`, `/learn/attempts/[attemptId]` (2026-12-09, step 11.2.3f). | 8.5–8.7 |
| 8.11 | Results pages for students and staff. **Built** for staff (`/quizzes/[id]/results`, 2026-12-04) and students (`/learn/attempts/[attemptId]/review`, 2026-12-09, step 11.2.3f). | 8.10 |
| 9.3 | Bell and notifications page. **Built** for staff (`/notifications` + SSE, 2026-12-04) and students (`/learn/notifications` + SSE, 2026-12-09, step 11.2.3d). | 9.1, 9.2 |
| 9.4 | FCM web push and service worker: **Built & verified** (2026-12-11, Firebase project `itqan-6bbcf`). | 9.1 |
| 9.6b | Announcements. **Built** for staff (`/announcements`, 2026-12-05) and students (`/learn/announcements`, 2026-12-09, step 11.2.3d). | 9.6a |
| 9.7b | Lesson Q&A. **Built** for staff (`/questions`, 2026-12-05) and students (`LessonQa` under course lessons, 2026-12-09, step 11.2.3e). | 9.7a |
| 9.8b | Support requests. **Built** for staff (`/requests`, 2026-12-03) and students (`/learn/support`, 2026-12-09, step 11.2.3g). | 9.8a |
| 9.9b | Analytics overview. **Built** (2026-12-05): `/` home page. | 9.9a |
| 9.10b | Audit log page with filters. **Built** (2026-12-05): `/notifications?tab=log`. | 9.10a |
| 10R.3 | Change-password screen (`PASSWORD_CHANGE_REQUIRED` / `mustChangePassword`). **Built** for staff (`/login` first step, 2026-12-03), students (`/change-password`, 2026-12-09, step 11.2.3c), and Admin (`/login` first step, 2026-12-10, step 11.2.2a). | 10R.3 |
| 10R.4 | "Create student" form (`/students/new`) & direct assistant creation (`/accounts`). **Built** (2026-12-05). | 10R.4 |
| 10R.5 | Super admin tenant staff page: members list, direct add/link/invite, role switch, suspend, remove with `LAST_TEACHER`, set password. **Built** on `admin.<root>` `/tenants/[id]` (2026-12-10, step 11.2.2b). | 10R.3, 10R.5, 10R.6 |
| 10R.6 | Invitation form with role choice (teacher: assistant/student on `/accounts`; admin: teacher/assistant on `/tenants/[id]`). **Built** (2026-12-03 & 2026-12-10). | 10R.6 |
| 10S.7 | Audience label (`school`/`college`) on Super Admin create and edit tenant forms. **Built** (2026-12-10, steps 11.2.2a & 11.2.2b). | 10S.7 |
| 10S.8 | Central dashboard sign-in and shell: sidebar academy name/logo + "Itqan dashboard" + student refusal banner. **Built** (2026-12-03). | 10S.8 |
| 10S.10 | Super admin tenant domains: list, add, make primary, remove. **Built** on `admin.<root>` `/tenants/[id]` (2026-12-10, step 11.2.2b). | 10S.10 |
| 10S.16 | Admin Dashboard student support: student detail/rescue dialog, device limit, force sign-out, revoke device, request inbox approve/reject, end enrollment, academy audit log. **Built** on `admin.<root>` `/tenants/[id]` (2026-12-10, step 11.2.2c). | 10S.16 |
| 10S.10 | Better Auth per-site emailed links (`linkOnOwnSite`). **Built** (2026-12-01, step 10S.14). | 10S.10 |
| 10S.10–11, ADR-018 | The sites app (`apps/sites`): host → academy, template registry (`classic`, `al-awal`), informational public pages, full student area. **Built** (2026-12-09, steps 11.2.3a–g). | 10S.10, 10S.11, 10S.17 |
| 11.3 | Content-Security-Policy for the web pages: **Built & verified** (2026-12-11; Sentry origin auto-enabled when `SENTRY_DSN` is set in 12.5). | 10.2a, 9.4, 12.5 |
| 10.5 | Privacy policy and terms pages (Arabic and English) from `docs/legal/`. **Built** in `apps/sites` at `/privacy` and `/terms` (2026-12-09, step 11.2.3b). | 10.5, 6.4, 6.6b, 7.12 |
| 3.8 | Accessibility and responsive audit of everything above (step 11.7): **Completed & verified** (2026-12-11; 0 critical issues across 40 routes at 375–1440px in AR & EN). | — |

### Found during Track A

UI items that come up while building logic and are not in the table above. Each row names the step that found it.

| Found in step | UI item | Notes |
|---|---|---|
| 9.11 | Client reaction to SSE `device_revoked` and `session_terminated`. **Done** for staff (`/login?reason=revoked`, 2026-12-04) and students (`apps/sites/src/lib/live.ts` → `/blocked?reason=deviceRevoked` & `/login?reason=revoked`, 2026-12-09). | Part of 5.5 and 9.3 |
| 3.6 | Favicons for `apps/web` and `apps/sites` (`src/app/icon.svg` + `public/favicon.ico`, plus `/icon.svg` in `apps/web/src/proxy.ts`). **Done** (2026-12-10, step 11.4). | Zero `/favicon.ico` 404s |
| 6.8b | "Send the link again" on a pending unverified student (`POST /api/students/:membershipId/resend-verification`, rate-limited, audited, using per-site links from 10S.14; button on `/students/[id]`). **Done** (2026-12-10, step 11.4). | Preserves docs/05 §1a |
| 3.7 | Loading skeletons shaped to each page's content (§6). **Done** across staff, admin, and student pages (steps 11.2.1–11.2.3). | Complete |
