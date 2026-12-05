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
| 3.1–3.7 | Design gate, tokens, fonts and RTL, components, layouts, middleware and branding, states pages | — |
| 4.5 | Login, forgot-password and reset-password pages. On a teacher site the login posts to `/sign-in/student`; on the dashboard it posts to the staff sign-in `/sign-in/email` (10S.8). The dashboard pages are built (2026-12-03); the student sign-in waits for the sites app (11.2 part 3), with the `USE_DASHBOARD` banner. | 4.2, 4.4, 5.3 |
| 4.9b | Frontend auth context, signed-in user in layouts. Built for the dashboard (2026-12-03): `QueryProvider`, live `useMe`, refusals → `/login?reason=`. The sites app gets its own for students (11.2 part 3). | 4.9a |
| 5.5 | Blocked screens with reason messages, including `DEVICE_NOT_REGISTERED` on any API call. The `DEVICE_LIMIT` screen's "Request device change" asks for the password again and posts to `/device-requests`; it must show `REQUEST_ALREADY_OPEN` and `DEVICE_REQUEST_NOT_NEEDED`. The `SESSION_ON_OTHER_DEVICE` screen's "Request sign-out of other device" posts to `/signout-requests`; on `DEVICE_LIMIT` it offers the device change, and it shows `SIGN_OUT_REQUEST_NOT_NEEDED`. | 4.8, 5.3, 5.4, 5.6, 5.7 |
| 5.8b | Dashboard requests page (approve and reject). Built (2026-12-03) with the 9.8b staff side: `/requests`. | 5.8a |
| 5.10b | Student devices page | 5.10a |
| 6.2 | Course list and course form. Built (2026-12-03): `/courses`, and the header of `/courses/[id]`. | 6.1 |
| 6.4 | `/join` page: register or accept, including accept with password for an account that cannot sign in yet (10R.6). Staff invitations open on the dashboard, student invitations on the teacher site. Shows the one-academy refusal (10S.3). Staff side built (2026-12-03): the dashboard `/join` and the Invitations tab of `/accounts`; the student side waits for the sites app (11.2 part 3). | 6.3, 10R.6, 10S.3 |
| 6.6b | Access codes (staff side) + register-with-code and redeem pages (student side). Staff side built (2026-12-05): Access codes tab on `/accounts?tab=codes` (teacher-only batch generator with one-time CSV download, batches table with usage meter and revoke confirm dialog), `/codes/[id]` batch detail (4-stat summary, contextual notices, status tabs, serial/prefix/student search, student profile links, assistant read-only view), and joining-code links from `/students/[id]` to `/codes/[batchId]`. The student side (register with code & redeem in account) waits for the sites app (11.2 part 3). | 6.5, 6.6a |
| 6.8b | Students list and detail. Built (2026-12-03): the Students tab of `/accounts` and `/students/[id]`. | 6.8a |
| 6.8c | Student page: quiz results with rescue buttons, progress, History, the joining code. Built (2026-12-03). | 6.8b |
| 6.10b | Assistant management page. Built (2026-12-03): the Staff tab of `/accounts`. | 6.10a |
| 6.11b | Super admin tenant list and create tenant | 6.11a |
| 6.12b | Super admin pause, suspend, soft delete | 6.12a |
| 7.3 | Upload component with progress. Built (2026-12-03): the drop zone, upload rows in the tree, the upload side panel, and "Video" and "File" in "Add" on `/courses/[id]`. | 7.1, 7.2 |
| 7.6 (staff) | File and video review pages (`file-review.html`, `video-review.html`), "Replace the file", and review links in the course tree's side panel. Built (2026-12-05) at `/courses/[id]/items/[itemId]` (pdfjs-dist PDF viewer, image viewer, DOCX/PPTX download-only card, custom `<video>` player with moving watermark, publish checklists, in-place file replacement, and `uploadedBy`/`uploadedAt` on `GET /courses/:id/tree`). | 7.6 |
| 7.5 | Tree editor with drag and drop. Built (2026-12-03): the tree, "Add" (chapter, lecture, folder, quiz link), the side panel, "Move to…" and Deleted items on `/courses/[id]`. Video and file in "Add" and the drop zone came with 7.3. | 7.4 |
| 7.7 | Student course page (tree and viewer) | 7.6 |
| 7.8 | PDF viewer and download policy | 7.6 |
| 7.9 | Video player, URL refresh, moving watermark | 7.6 |
| 7.12 | Settings page and public pages. Staff side built (2026-12-03): `/profile` (my profile, password and sessions; the academy settings for the teacher). The public pages wait for the sites app (11.2 part 3). | 7.11 |
| — | The Notifications part of `/profile` ("Alerts in this browser", "Live updates"): it needs push and live updates first. | 9.3, 9.4 |
| 8.2 | Question editor. Built (2026-12-03): `/quizzes/banks` (bank list, new bank, the bank's questions with the difficulty filter, the question editor, delete). | 8.1 |
| — | An image on a question ("Add an image" in the editor): the API stores an image id, but no endpoint gives a URL to show it. Needs a small API step, best with the exam page. | 8.9 |
| — | Renaming and deleting a question bank (the API has both; delete is teacher only). Owner's pick in 8.2: later. | 8.1 |
| 8.4 | Quiz builder. Built (2026-12-04): `/quizzes` (the list, release grades, delete) and `/quizzes/new`, `/quizzes/[id]` (the builder: course, audience, hand-picked or random questions, settings, draft and publish). | 8.3 |
| 8.9 | Exam-taking page with countdown and autosave status | 8.5–8.7 |
| 8.11 | Results pages for students and staff. Staff side built (2026-12-04): `/quizzes/[id]/results` (numbers, release panel, attempts with Help) and the list's Attempts column. The student side (their results and review) waits for the sites app (11.2 part 3). | 8.10 |
| 9.3 | Bell and notifications page. Staff side built (2026-12-04): the bell menu, `/notifications` (inbox, live over SSE) and the staff notifications (requests, lesson questions, closed quizzes). The student bell waits for the sites app (11.2 part 3). | 9.1, 9.2 |
| 9.4 | FCM web push and service worker | 9.1 |
| 9.6b | Announcements. Staff side built (2026-12-05): `/announcements` (whole academy or one course composer, live 120-character phone preview, inline confirmation, paginated sent history with `All / Whole academy / One course` filter, reach counts and author avatars). The student side (reading announcements on teacher sites) waits for the sites app (11.2 part 3). | 9.6a |
| 9.7b | Lesson Q&A. Staff side built (2026-12-05): `/questions` inbox across all courses and lessons (`No reply yet / Answered / Hidden / All`, course filter, search, breadcrumb to `/courses/[id]`, threaded replies with inline edit for own replies, hide/unhide with hider attribution from audit logs, inline delete confirmation, live side-nav badge and SSE refresh on `lesson_question`). The student side (asking and reading Q&A under lessons) waits for the sites app (11.2 part 3). | 9.7a |
| 9.8b | Support requests. The staff side is built with 5.8b (2026-12-03); the student side (open a request, see the answer) waits for the sites app (11.2 part 3). | 9.8a |
| 9.9b | Analytics overview. Built (2026-12-05): `/` home page with the 4 KPI cards (`GET /analytics/overview`), Courses table with status filter (`GET /courses`), RTL/LTR 7-day Student activity gauge, inline open device/sign-out requests with Approve/Reject (`GET /support-requests?status=open`), and last-6-quizzes participation dot chart with dynamic clean scale (`GET /quizzes`). | 9.9a |
| 9.10b | Audit log page with filters. Built (2026-12-05): top Sections switch on `/notifications` (`?tab=log`, teacher only; blue info note for assistants) and the Activity log tab with Who (staff + Sign-in attempts), About (5 server-side categories), From/To date range, expandable details drawer, failed sign-in highlight, and cursor pagination. `GET /audit-logs` gained `category` and `actorRole`. | 9.10a |
| 10R.3 | Change-password screen: shown on 403 `PASSWORD_CHANGE_REQUIRED` or when `GET /me` says `mustChangePassword`; posts to Better Auth `/change-password` (12+ characters for staff) | 10R.3 |
| 10R.4 | "Create student" form for teachers and assistants (direct creation, courses, "ask to change password" on by default), and the direct-creation form on the assistant page. Built (2026-12-05): `/students/new` (3 sections without guardian consent per ADR-017, password generator & strength meter, live summary, 409 conflict banners, one-time credentials screen linking to `/students/[id]`); the assistant direct-creation form was already built in 6.10b. | 10R.4 |
| 10R.5 | Super admin tenant staff page: members list with filters, add (direct, link or invite), change role, suspend, remove, with the `LAST_TEACHER` message; tenant list and detail show all teachers and counts; set-password action on a user | 10R.3, 10R.5, 10R.6 |
| 10R.6 | Invitation form with a role choice (teacher only: assistant or student) | 10R.6 |
| 10S.7 | Audience label (school or college) on the super admin's create and edit tenant forms | 10S.7 |
| 10S.8 | Central dashboard sign-in and shell: sidebar header with the academy name and logo, "Itqan dashboard" under it; the refusal shown to a student who signs in there | 10S.8 |
| 10S.10 | Super admin tenant domains: list, add, make primary, remove | 10S.10 |
| 10S.16 | Admin Dashboard student support: find a student, detail (devices, sessions, courses), status and device limit, force sign-out, revoke a device, the request inbox with approve and reject, end an enrollment, the academy's audit log | 10S.16 |
| 10S.10 | Better Auth's emailed links (verification, password reset) built from the student's own site address instead of the one `BETTER_AUTH_URL` | 10S.10 |
| 10S.10–11, ADR-018 | The sites app: host → academy, template registry, the first template `al-awal` (informational pages only: Home, About, How It Works, contact; no course catalog, FR-T10), then the student area (sign-in with device check, enrolled courses, video player, exam taking), built once for every academy | 10S.10, 10S.11, 10S.17 |
| 11.3 | Content-Security-Policy for the web pages: nonce-based, allowing self, R2, Firebase and Sentry plus the design's font and script sources | 10.2a, 9.4, 12.5 |
| 10.5 | Privacy policy and terms pages (Arabic and English) from `docs/legal/`, linked in the footer and accepted at registration | 10.5, 6.4, 6.6b, 7.12 |
| 3.8 | Accessibility and responsive audit of everything above | — |

### Found during Track A

UI items that come up while building logic and are not in the table above. Each row names the step that found it.

| Found in step | UI item | Notes |
|---|---|---|
| 9.11 | The client reacts to the SSE events `device_revoked` and `session_terminated` (the server then closes the stream): show the blocked or sign-in screen. Staff go to `/login?reason=revoked`, whose banner exists since 4.5. Staff side done in 9.3 (2026-12-04); the student blocked screen waits for the sites app | Part of 5.5 and 9.3 |
| 3.6 | A favicon for `apps/web` (none exists; browsers get 404 on `/favicon.ico`) | With the 3.7 state pages or the 11.2 dashboard pages |
| 6.8b | "Send the link again" on a student whose email is not confirmed: a staff action that resends the confirmation email. Its link must open the student's own academy site, so it waits for the sites app (11.2 part 3) and the 10S.10 emailed-links row. Owner decision (2026-12-03) | Needs a new staff endpoint |
| 3.7 | Loading skeletons: each dashboard page builds its own, in the shape of its content (§6) | With each page in 11.2 |
