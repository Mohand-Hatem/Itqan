# Frontend (Next.js App Router)

Phase 10S ([ADR-015](adr/015-central-dashboard-teacher-sites.md)) splits the frontend into sites:
- `apps/web` serves the **central staff dashboard** (`dashboard.<root>`, every teacher and assistant) and the **Admin Dashboard** (`admin.<root>`, the platform owners). `src/proxy.ts` (Next 16's name for middleware) reads the host (step 3.6). The dashboard's sidebar shows the academy name and logo from `GET /me`, with "Itqan dashboard" under it.
- **One sites app** (`apps/sites`, [ADR-018](adr/018-one-sites-app-with-templates.md)) serves every teacher's website on the teacher's domain. Its public pages come from the academy's template (`templates/<name>/`, shared or bespoke such as `templates/al-awal`) and its `site` config; its student area (`/learn/...`: sign-in with the device check, enrolled courses, video player with link refresh and watermark, exam taking with the server timer and autosave) is built once for every academy and branded per academy. Its branding and informational pages (Home, About, How It Works, contact) come from `/public/settings`. There is no public course catalog (FR-T10): a signed-in student sees only their own enrolled courses.

The route tables below are the plan from before Phase 10S; Phase 11 maps them onto the sites: "Teacher and assistant" pages move to the dashboard (without the `/manage` prefix), "Public" and "Student" pages move into each teacher site.

## Routes

### Public (tenant site)
| Route | Page |
|---|---|
| `/` | Landing (hero, contact, social links; no course list, FR-T10) |
| `/about`, `/how-it-works` | Tenant pages |
| `/login`, `/forgot-password`, `/reset-password` | Auth |
| `/join?token=` | Register with invitation |
| `/redeem` | Register with access code |
| `/blocked` | Device / session / paused screens with request actions |

### Student (`/learn`)
| Route | Page |
|---|---|
| `/learn` | Dashboard: courses, recent lessons, upcoming exams, results, announcements |
| `/learn/courses/[courseId]/[[...itemId]]` | Tree on the side, viewer in the middle, Q&A below |
| `/learn/exams/[quizId]` | Exam intro and attempt |
| `/learn/results` | Grades and reviews |
| `/learn/notifications`, `/learn/support`, `/learn/profile`, `/learn/devices` | |
| `/learn/redeem` | Redeem a code |

### Teacher and assistant (`/manage`)
| Route | Page |
|---|---|
| `/manage` | Overview numbers, pending requests |
| `/manage/courses`, `/manage/courses/[id]` | Course list, tree editor with drag and drop and uploads |
| `/manage/question-banks`, `/manage/quizzes/[id]` | Bank editor, quiz builder, results |
| `/manage/students`, `/manage/students/[id]` | List, detail (courses, devices, sessions, grades) |
| `/manage/invitations`, `/manage/codes` | Access |
| `/manage/requests` | Device, sign-out and general support requests |
| `/manage/announcements` | |
| `/manage/audit` | Audit log (teacher only) |
| `/manage/settings`, `/manage/assistants` | Teacher only |

### Admin Dashboard (`admin.<root>`)
| Route | Page |
|---|---|
| `/tenants`, `/tenants/[id]` | Create, usage, pause roles, suspend users, delete |
| `/audit` | Platform audit log |

## Dashboard shell (step 3.5)
- Every staff page lives in the `src/app/(dashboard)` route group. Its layout calls `GET /api/me` on the server through `src/lib/api.ts`, at `API_URL` (`http://localhost:4000` by default, `http://api:4000` in Docker). It forwards the browser's `Host` and `Cookie` with `node:http`, because `fetch` drops a custom `Host` and the API takes the academy from it.
- `shellFrom` (`src/lib/shell-data.ts`) keeps the academy name and logo, the person's name, email and role, and the API's full `permissions` (4.9b). A missing or inactive membership, a role other than teacher or assistant, or a pending password change gives no shell, and the layout redirects to `/login`.
- The nav, the current item and the page title come from `src/components/shell/nav.ts`. Detail routes light their parent (`/students/[id]` and `/codes/[id]` light Accounts).
- The desktop collapse is the `itqan_side` cookie (`mini` or `open`). The layout reads it, so the first paint is already right.
- Counts (requests, questions, unread) are props of the shell. Each one shows once its feature step wires it; until then no badge shows. The search pill waits for a search feature.
- Dev gateway only: `next.config.ts` allows `*.localhost:8080` as a Server Actions origin, because Nginx forwards `Host` without the port. On 443 the two match and nothing is needed.

## Host routing (step 3.6)
- `src/proxy.ts` runs before every request except build files. It reads only the `Host` header with the shared `parseHost` and `PLATFORM_ROOT_DOMAIN` (empty means `localhost` outside production, the same rule as the API).
- `dashboard.<root>` goes through. Every other host gets a plain 404: `admin.<root>` until the Admin Dashboard arrives (11.2 part 2); `<slug>.<root>` and teacher domains, because their pages belong to `apps/sites` (11.2 part 3, ADR-018); plain `localhost`. In dev, open `dashboard.localhost:8080` (gateway) or `dashboard.localhost:3000`.
- `/api/*` never reaches `apps/web`: Nginx sends it to the API on every host.
- Branding: the dashboard shows the academy's name and logo (from `GET /me`, 3.5) and never its colours (11-design.md). Each tab reads "<page> · <academy>" (`pageTitle` in each page, sharing the layout's one cached `/me` call, `src/lib/load-shell.ts`). The colour loader for teacher sites (`/public/settings`) is built with `apps/sites`.

## States (step 3.7)
- `src/components/states/`: `ErrorState` (404, 403, 500) and `EmptyState`. Messages in `states.*`.
- `(dashboard)/[...rest]` sends every URL no page claims to `(dashboard)/not-found.tsx`, so the 404 keeps the shell (the layout still checks the session first). A page whose record the API answers 404 calls `notFound()`.
- `(dashboard)/error.tsx` shows the 500 inside the shell; "Try again" is Next's `retry()`. `app/error.tsx` catches the dashboard layout itself (for example the API is down) and shows the same card without the shell.
- The 403 is not Next's `forbidden()` (experimental in Next 16): a page that refuses the role renders `<ErrorState kind={403} />`, which names the signed-in person from the shell's data (`useShellData`).
- Other hosts keep the proxy's plain "Not found" (3.6): they are not the dashboard's pages. Blocked screens are the sites app's (students, 5.5) or login banners (staff, 4.5).

## Sign-in pages (step 4.5)
- `/login`, `/forgot-password`, `/reset-password` on the dashboard host, outside the shell. `src/components/auth/`: `AuthPage` (top bar and the card beside the art), `AuthArt` (the staff scene), `LoginForm`, `ForgotForm`, `ResetForm`, `AuthBanner`. Forms use React Hook Form with Zod. Messages in `auth.*`, `login.*`, `forgot.*`, `reset.*`.
- The browser posts straight to `/api/auth/*` on its own origin (`src/lib/browser-api.ts`); Better Auth sets the cookie.
- `src/lib/sign-in.ts` decides every banner: `signInOutcome` maps the sign-in answer (wrong, not active, email not confirmed, too many tries with the `X-Retry-After` countdown, staff only). The sign-in route lets in staff whose academy is paused or whose membership is suspended, so `meOutcome` reads `GET /me` right after: open the dashboard, ask for a new password (`mustChangePassword` → `/change-password` with the password just typed, kept in memory only), or show the refusal and sign out.
- The dashboard layout sends someone it cannot show to `/login?reason=…` (`signInPath`): `expired` when a session cookie was sent and `/me` says 401, `paused`, `suspended` or `staffOnly` for a refusal, plain `/login` otherwise. `/login` accepts only those values and `revoked` (sent by 9.3/9.11 later). A signed-in person who opens `/login` goes to the overview.
- Reset: `/forgot-password` asks `/request-password-reset` with `redirectTo` set to the page's own absolute address (`<origin>/reset-password`): Better Auth resolves a relative address against its single `BETTER_AUTH_URL`, not the dashboard host. The emailed link lands on `/reset-password?token=` (or `?error=INVALID_TOKEN`, shown as "this link no longer works"). The confirmation link resent from the login banner uses the same rule (`<origin>/login`).

## Signed-in person and refusals (step 4.9b)
- The dashboard layout wraps the shell in `QueryProvider` (`src/lib/query.tsx`, TanStack Query). Page data that the browser loads goes through `fetchApi` (`src/lib/browser-api.ts`), which throws `ApiError` (status and body) for any answer outside 2xx.
- `useMe` (`src/lib/use-me.ts`) is the live `GET /me` behind the shell. It starts from the layout's server answer (no extra request on load) and asks again each time the tab gets focus. Layouts don't refetch on client navigation, so this is how a session that ends mid-visit is noticed.
- One refusal rule for every query and mutation: a 401 or 403 makes the client ask `/me` again. A 403 can be a refusal of one record or one teacher-only page (`NO_ACCESS`, `ROLE_FORBIDDEN`), so a refused page alone never signs the person out. Only when `/me` itself refuses does `useMe` do a full load of `/login?reason=` (`signInPath`): `expired`, `paused`, `suspended`, or plain `/login` for a pending password change. The session cookie is left as it is: the API refuses it on every route anyway.
- Retries: queries retry a network or 5xx error twice, never a 4xx; mutations never retry.
- `ShellData.permissions` is the API's `computePermissions` result; pages read it from `useShellData()` to hide what the role cannot do. The API still decides every request.

## Requests page (steps 5.8b, 9.8b staff side)
- `/requests` from `requests.html`: `src/components/requests/` (`RequestsInbox`, `RequestDetail`, `request-parts`), data in `src/lib/requests.ts`, messages in `requests.*`.
- Filters: Open / Handled / All (`status=open|done`, none), type, and a student search (`q`, name or email, 300 ms after typing). "Load more" follows `nextCursor`.
- The detail shows what deciding does, from the list's own fields: a device change shows the devices approving revokes (`replaces`) beside the new one, and the limit; a sign-out shows the sessions approving ends. Device names come from the user agent (`src/lib/device-label.ts`, "Chrome on Android").
- Decisions are mutations; the list and the open count refresh after each. The decided request stays in the panel with its outcome until another is picked. `409 REQUEST_NOT_OPEN` shows "someone else already handled this" with who and when (one extra list call for that student); `409 REQUEST_STALE` says the asking browser is gone.
- The side nav's Requests badge is `GET /support-requests/open-count`: read by the layout on the server, then live in the shell (`useOpenCount`), refreshed by decisions and tab focus. It hides at zero.

## Courses page (step 6.2)
- `/courses` from `courses.html` view 1: `src/components/courses/` (`CoursesList`, `CourseCard`, `course-dialogs`), data in `src/lib/courses.ts`, messages in `courses.*`.
- `GET /courses` gives each card its numbers (`stats`: chapters, lectures, videos, files, active students, items and published items) and the per-status `counts` the filter and the lead line show. Search is `q` on the name, 300 ms after typing; "Load more" follows `nextCursor`.
- Create and edit share one form dialog (name 3 to 200 letters, description optional). Archive switches archived ↔ published. Delete opens a confirm dialog and is shown only to the teacher (`permissions.canDeleteCourse`; the API refuses assistants too). Every change refreshes the list and shows a toast.
- `/courses/[id]` is view 2: the header (breadcrumb, name, description, the "Course:" status menu and the numbers, from `useCourse`, starting from the server's `GET /courses/:id`; a bad or unknown id is a 404 page) and, from 7.5, the tree editor below it.
- Course names and descriptions are wrapped in `<bdi>`, so Arabic text keeps its punctuation in the English UI.
- Shared parts made here: `components/ui/dialog.tsx` (Dialog and AlertDialog on one frame), `components/ui/filter.tsx` (filter trigger, find box, status dot, `useDebounced`; the requests page uses them too), and the Button `danger` variant (the screens' `.btn-danger.solid`).

## Course tree editor (step 7.5)
- `CourseEditor` (`components/courses/course-editor.tsx`) puts "Deleted" and "Add" into the header's `actions`, then the tree (`course-tree.tsx`), the side panel with "Move to…" (`tree-details.tsx`) and Deleted items (`tree-parts.tsx`). Data and pure helpers are in `src/lib/content.ts`, messages in `content.*`.
- One mutation (`useContentChange`) sends every change to the 7.4 endpoints, plus `PATCH /uploads/:id` for a file's policy. The tree, the deleted list and the course numbers reload after each one. A move shows at once (TanStack optimistic update via the cache) and goes back if the API refuses it; the refusal (`TREE_TOO_DEEP`, `TREE_CYCLE`, `PARENT_DELETED`, `INVALID_PARENT`) is a toast.
- Drag and drop: `@dnd-kit/core` 6 and `@dnd-kit/sortable` 10, pointer only, on one flat sortable list (dnd-kit's sortable tree pattern). Up and down reorders; sideways by one indent (28px) goes in or out a level; only chapters, lectures and folders take children (`projectDrop`). In Arabic a drag to the left goes in. dnd-kit's docs now point to the new `@dnd-kit/react`, but it is still 0.x with beta builds, so the stable packages are used.
- Keyboard: dnd-kit's keyboard sensor loses its place when it scrolls the page, so it is not used. The focused grip moves its item one place with ↑ and ↓, keeping focus; "Move to…" changes the parent (the item goes last there). The grip's description says so, and the grip is hidden on phones as on the screen.
- "Add" follows the screen: a chapter goes at the top; anything else goes inside the picked chapter, lecture or folder, or beside the picked file. "Quiz link" opens a list of this course's quizzes (`GET /quizzes?courseId=`). A new item is picked and its title selected for typing; the title saves when the field is left or Enter is pressed.

## Uploads into the course tree (step 7.3)
- `useUploads` (`src/lib/uploads.ts`) runs each file in four calls (`runUpload`): `POST /uploads` for a 15-minute link, a PUT straight to R2 with `XMLHttpRequest` (fetch has no upload progress; Cancel calls `abort()`), `POST /uploads/:id/confirm`, then `POST /content-items` with the asset. An MP4 becomes a video item, anything else a file item, titled with the file name without its extension and not published. The API only links a ready file to an item, so the item is made after confirm.
- Before anything is sent, `checkFile` runs the API's own check (`uploadRejection` and `UPLOAD_LIMITS` from `packages/shared`) plus "not empty"; a refused file is a toast. When the browser gives a Word or PowerPoint file no type, it comes from the extension.
- Files go where "Add" puts things: the drop zone (`components/courses/uploads.tsx`) uploads into the picked chapter, lecture or folder, or the place of a picked file; with nothing to upload into it asks to pick one. "Video" and "File" in "Add" open the file picker with only those types.
- A running upload is a row of its own in the tree (`placeUploads`: last inside its place, one level in), with its bar and "Uploading 64%". It can't be dragged or published. Picked, the side panel shows the bar, "Keep this page open" and "Cancel upload"; a failed one says why (the stored file did not match, the connection stopped, or anything else) with "Upload again", which reuses the file in memory with a new link. While an upload runs, the browser asks before the page is closed or reloaded.
- Academy images (7.12) use the first three calls alone (`sendFile`, purpose `public`).
- shortcut: the list of running uploads lives on the course page, so leaving the page loses the rows (the upload still finishes while the tab is open). A pending upload that never finishes is failed by the hourly job after a day (`apps/api/src/jobs`).

## Profile and academy settings (step 7.12)
- `/profile` from `profile.html`: `components/profile/` (`ProfilePage`, `me-sections.tsx`, `academy-sections.tsx`, `profile-parts.tsx`), logic in `src/lib/settings.ts`, messages in `profile.*`. A table of contents beside the sections (sticky; above them below 1050px) marks the section on screen.
- Every staff member: the display name (Better Auth `POST /api/auth/update-user`) and the read-only sign-in email; change password (`/change-password` with `revokeOtherSessions`, so the other sessions end; `INVALID_PASSWORD` and `PASSWORD_TOO_SHORT` show under their fields); the sessions (`/list-sessions`, this one from `/get-session` first, then by last use) with "Sign out" (`/revoke-session`). A session shows browser, system and last use.
- The teacher only: `GET /settings` fills a draft (`toDraft`: colours and links as text, the About pages as plain text). One save bar (Undo, Save changes) covers the name and the academy: `settingsPatch` sends only the parts that changed, each whole, as `PATCH /settings` replaces whole parts. Save first runs the API's own schema (`draftErrors`); each refused field shows its error and the first one takes focus. An assistant sees the screen's "Academy settings are for the teacher" card instead; the API refuses them anyway.
- About pages are plain text (`textToHtml`): a blank line starts a paragraph, "1." (or "١.") lines make a numbered list, "-" lines a bullet list, web addresses become links, and everything is escaped; the API cleans it again. `htmlToText` reads stored HTML back the same way.
- Logo, tab icon and hero image upload as soon as they are picked (`sendFile` from `src/lib/uploads.ts` with purpose `public`: images only, 10 MB); the preview is local until Save stores the new ids. The colour preview uses WCAG contrast: a warning when dark text reads under 4.5:1 on the main colour, and white or dark text on the second colour, whichever reads better.

## Question banks (step 8.2)
- `/quizzes/banks` from the "Question banks" view of `quizzes.html`: `components/quizzes/` (`BanksPage`, `QuestionCard`, `QuestionEditor`, `bank-dialogs.tsx`), logic in `src/lib/questions.ts`, messages in `quizzes.*`. The two views switch with `QuizTabs`.
- The bank list (`GET /question-banks`, every page) is grouped by `groupBanks`: Global first, then each course's banks under its name (`GET /courses`, archived too), in course order. The picked bank is in `?bank=`; the first one by default. Its questions (`GET /question-banks/:id/questions`, 50 at a time, newest first) filter by difficulty on the server.
- "New question" opens the editor above the list; the pencil opens it filled in (`draftOf`). Save sends the whole question (`questionBody`: trimmed, empty choices dropped), so a type change also replaces the choices. True or false gets "True" and "False" in the dashboard's language. The API's rules run first (`questionErrors`), so a refused question shows its errors per field before anything is sent. The API checks the same rules in its schema and answers `INVALID_BODY` (shown as the general "didn't go through" toast); `INVALID_OPTION_COUNT` and `INVALID_CORRECT_OPTION_COUNT`, which it sends only for a PATCH with part of a question, show under the choices (`refusalField`). Delete asks first (`DELETE /questions/:id`, a soft delete). Every change reloads the banks and their counts.

## Quizzes and the quiz builder (step 8.4)
- `/quizzes` from the quiz list of `quizzes.html`: `components/quizzes/quizzes-list.tsx`, logic in `src/lib/quizzes.ts`, messages in `quizzes.list`. `GET /quizzes` (all of them, newest first) with a search on the name and a course filter, both in the browser. The status comes from the dates (`quizStatus`): Draft (not published), Scheduled, Open now, Waiting for you (closed, grades on "When I announce it" and not released yet) and Grades out. The row menu edits, releases the grades (`POST /quizzes/:id/release-grades`, Waiting for you only) and deletes after a confirm.
- `/quizzes/new` and `/quizzes/[id]`: `QuizBuilder` with `BankPicker` and `QuizSettings`. A new quiz exists only in the browser until its first save; after it the page moves to `/quizzes/[id]`. The course is picked once and cannot change after that. "Who is this quiz for" is the whole course or ticked chapters and lectures (`partsOf` on the course tree; a chapter ticks its lectures with it). Questions are picked by hand ("Add from a bank": the global banks and this course's) or drawn at random (ticked banks and a count, "of N available"). `GET /quizzes/:id` gives each picked question's details, so a question deleted from its bank shows as removed (attempts skip it).
- Times are typed and shown in the browser's time zone and sent in UTC (`toLocal`, `fromLocal`). "Opens" has no default. The API's rules run first (`quizErrors`), so errors show under their field before anything is sent; `INVALID_TIMING_WINDOW` shows under the closing time, `INSUFFICIENT_BANK_QUESTIONS` under the count and `INVALID_QUIZ` under the questions (`quizRefusal`). "Save as draft" saves; "Publish quiz" saves, then publishes. A published quiz keeps only its opening and closing times editable (the API locks the rest), and the settings say so.

## Quiz results, staff side (step 8.11)
- `/quizzes/[id]/results` from the "Attempts and results" view of `quizzes.html`: `components/quizzes/quiz-results.tsx`, logic in `src/lib/quiz-results.ts`, messages in `quizzes.results`. `GET /quizzes/:id/results` gives the four numbers (Submitted of enrolled, Taking it now, Average of submitted attempts, Passed; students counted once) and every attempt, newest first. While the quiz is open the page refreshes every 15 seconds (until live updates, 9.3 and 9.4), and the time left counts down each second between refreshes.
- The release panel says when students see their grade (`gradeRelease`, or "Grades are out") and the review (`reviewOf`: the review time, else the closing time, else the manual release, as the API decides). "Open the review now" (`POST /quizzes/:id/open-review`) shows while the review is not open and shows more than the grade; "Release grades now" shows while the quiz waits for the teacher.
- The attempts table filters All, Taking it now, Submitted. A running attempt has "Help": 5 or 10 more minutes (`POST /attempts/:id/extend`) and moving it to one of the student's other active devices (`POST /attempts/:id/move-device`).
- The list (`/quizzes`) shows the Attempts column (`attempts` on `GET /quizzes`: submitted of enrolled, with a meter), "N taking it now" under an open quiz, and "Attempts and results" in the row menu; an open quiz's title opens its results.

## Notifications and the bell (step 9.3, staff side)
- The bell in the top bar opens `components/notifications/bell-menu.tsx` (dash.css `.bell-menu`): the latest four, "Mark all as read" and "See all"; under 560px it spans the screen. Its unread count is also the side nav's badge. `/notifications` is `components/notifications/inbox.tsx`; logic in `src/lib/notifications.ts`, messages in `notifications`.
- The inbox groups notes under Today, Yesterday, This week and Older (the browser's days), filters All or Unread, marks one (click the row) or all read, and loads older pages. Each note's text comes from its `type` and `data` (`noteView`); an unknown type shows the stored title and body.
- A device change or sign-out request can be approved or rejected in place while it is still open (the `/requests` page's open list says so). If someone else decided it first, a toast says so.
- The activity log tab of `notifications.html` comes with 9.10b.

## Accounts: Invitations tab and the join page (step 6.4, staff side)
- `/accounts` from `accounts.html`: `components/accounts/accounts-tabs.tsx`. The tab is in `?tab=` (students, staff, invites, codes; Students by default). Staff shows only to the teacher; an assistant sees the screen's note about what is teacher-only. Students (6.8b), Staff (6.10b) and Invitations (6.4) are filled; Access codes come with 6.6b. "Invite by email" on Students opens Invitations with its form open.
- Invitations tab: `components/invitations/` (`InvitesTab`, `InviteForm`), data in `src/lib/invitations.ts`, messages in `invites.*`. The form sends an email, a role (Assistant only for the teacher) and, for a student, at least one course (archived courses are left out). `INVITATION_ALREADY_EXISTS` and `MEMBERSHIP_ALREADY_EXISTS` show under the email. The table's status comes from the dates (`inviteState`): waiting (with when it ends), accepted, expired, cancelled. Waiting rows can be resent or cancelled; expired ones sent again.
- `/join` (dashboard): `app/join/page.tsx` and `components/auth/join-form.tsx`, messages in `join.*`, on the sign-in page's frame. The server reads the link with `GET /invitations/check` (it uses nothing). A new person picks a name and a 12+ password (`POST /register`); someone with an account types its password (`POST /invitations/accept-with-password`). Both end on "You're in", then the sign-in page, which already handles the first-password change. A cancelled, expired, used or unknown link, a student link, an email of another academy or an existing member each get their own message. If the link changes while the form is open, the page checks it again.

## Accounts: Students tab and the student page (step 6.8b)
- Students tab: `components/students/students-tab.tsx`, data in `src/lib/students.ts`, messages in `students.*`. Search (name, email, phone), the "Show:" filter (everyone, needs attention = an open device change request, active, suspended) and the head's counts come from `GET /students` (`counts`). Each row shows the courses, active devices against the limit with a "Device request" chip, and the account chip (suspended, email not confirmed, active) with when the student was last seen. The picked student's profile sits beside the table (under it below 1150px): suspend or reactivate, sign out everywhere, the active courses (add one; end access, teacher only), the devices (revoke; the limit stepper, teacher only; approve an open device request) and the latest grades (empty until the quiz steps).
- `/students/[id]`: `app/(dashboard)/students/[id]/page.tsx` reads `GET /students/:membershipId` on the server (400 and 404 are "not found") and `components/students/student-page.tsx` keeps it fresh. Header with the account chips and actions, alerts (device request with a link to `/requests`, suspended, email not confirmed), the numbers, the courses (ended ones can be restored, which posts the enrollment again), quiz results (empty until the quiz steps) and the devices (active, pending, revoked, and the open sessions here).
- Shared pieces in `components/students/student-parts.tsx`: one mutation for every action (`useStudentChange`, which refreshes the students and the requests), the list line, the device stepper and the "Add a course" menu.
- Staff tab (6.10b, teacher only): `components/accounts/staff-tab.tsx`, data in `src/lib/assistants.ts`, messages in `staff.*`. The academy's teachers come first (read-only; the signed-in teacher's row says "That's you"), then the assistants with their account state (active, must change password, suspended) and last sign-in. "Add an assistant" opens a dialog (name, email, a first password of 12+). An email that already has an account offers "Invite them instead", which opens the Invitations tab with its form set to Assistant. "Remove" asks first (design §5), then ends the assistant's access here. Under the table: what an assistant can do and what only the teacher can.
- Step 6.8c filled what 6.8b left empty. The numbers panel has 4 numbers (courses, course progress over the active courses, the average of released grades, last active; 2 columns below 760px). Each active course shows its progress bar and where the student stopped ("Next: …, at 12:40"), and a code enrollment names its batch and number. Quiz results list every attempt with what the student sees (released, a release date, not released, answering now); a running attempt has "+10 minutes" (`POST /attempts/:id/extend`) and "Move to another device" (a menu of the student's other active devices, `POST /attempts/:id/move-device`), for the teacher and assistants. History (`useStudentHistory`, `GET /students/:id/history`, 20 at a time with "Show more") sits under the results; below 1150px the order is courses, devices, results, history. The profile panel shows the latest 3 grades, or "Not released yet".

## Libraries
| Need | Library |
|---|---|
| UI kit | Tailwind CSS + shadcn/ui |
| Server data | TanStack Query |
| Forms | React Hook Form + Zod (schemas from `packages/shared`) |
| Tables | TanStack Table (shadcn data table) |
| Tree drag and drop | dnd-kit (`@dnd-kit/core` + `@dnd-kit/sortable`, step 7.5) |
| Charts | Recharts (shadcn charts) |
| PDF | pdfjs-dist |
| Video | native `<video>` + watermark overlay |
| i18n | next-intl |
| Push | Firebase JS SDK (messaging) + service worker |
| Errors | @sentry/nextjs |

No Zustand until a real cross-page client state appears.

## i18n and RTL
- Locales `ar` (default) and `en`, with next-intl and no language in the URL (step 3.3, owner's option A). The choice is the `NEXT_LOCALE` cookie, set only through `setLocale` (`src/i18n/actions.ts`); a missing or unknown value means Arabic (`src/i18n/locales.ts`).
- `<html lang dir>` set per locale in the root layout. Use Tailwind logical classes (`ms-*`, `me-*`, `ps-*`, `text-start`), never `ml-*`/`left-*`.
- Formatting uses the tag `ar-u-nu-arab` for Arabic, because current ICU gives 0–9 for plain `ar` and the design wants ٠–٩ ([11-design.md §7](11-design.md)). Always format numbers and dates through next-intl's formatter.
- All strings in message files (`apps/web/messages/ar.json`, `en.json`, same keys, checked by a test) from day one, including emails and error `reason` codes.
- Fonts: Baloo Bhaijaan 2, Readex Pro and Playpen Sans Arabic through `next/font/google` (served by the app, no Google request at runtime); all three include Latin.

## Real-time
- One `EventSource('/api/sse')` per tab, opened by the dashboard shell (`src/lib/live.ts`, 9.3).
- Events: `connected` and `notification.created` refresh the notifications (and the requests, for a new request); `device_revoked` and `session_terminated` send staff to `/login?reason=revoked` with a full load; `stream_closed` (a sixth tab took this one's place) stops this tab's stream, which then refreshes on focus. The sites app adds its own handling (students go to the blocked screen; `enrollment_terminated` refreshes courses).

## Watermark
An absolutely positioned overlay on the video showing `name · email`, low opacity, moving to a random position every 20–40 s, with `pointer-events: none`. It's a deterrent only, not protection.
