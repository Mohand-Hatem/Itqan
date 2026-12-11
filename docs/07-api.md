# REST API (NestJS)

Base path `/api`. The tenant comes from the host on a teacher site and from the session on the central dashboard ([03 §2](03-system-design.md)). Routes marked **T** or **A** answer only on the dashboard host, routes marked **S** only on teacher sites, routes marked **SA** only on the admin host (FR-T08, 10S.9). JSON. Errors: `{ "statusCode": 403, "reason": "DEVICE_LIMIT", "message": "…" }`; the UI picks its text from `reason`. Two exceptions: Better Auth routes under `/api/auth/*` answer `{ "code": "…" }`, and an unknown host answers 404 `{ "error": { "code": "TENANT_NOT_FOUND" } }` from the tenant middleware. Lists use `?cursor=&limit=`. The live contract is the Swagger UI at `/api/docs` (outside production only), built from `apps/api/src/openapi/operations.ts` with access lines generated from the guards (10R.8); this file is the plan; per-step details for Phase 6 are in `docs/designs/`.

Roles: **SA** super admin, **T** teacher, **A** assistant, **S** student, **P** public.

Every non-public request from a student must also carry the device cookie of the device its session was opened on, and that device must be active; otherwise 403 `DEVICE_NOT_REGISTERED` ([05 §8](05-auth-devices.md)). A session from `/sign-in/student` is accepted only on the tenant it was opened on (403 `NO_ACCESS` elsewhere).

Rows marked 10R.x are added or changed in Phase 10R of [../tasks/todo.md](../tasks/todo.md). Two reasons apply to many routes from then on: 403 `PASSWORD_CHANGE_REQUIRED` on every route except `GET /me` while the user must change their password ([05 §1b](05-auth-devices.md)), and 403 `GUARDIAN_CONSENT_REQUIRED` on student content and attempt routes for a minor without consent, which Phase 10S removes ([ADR-017](adr/017-no-guardian-consent.md)).

Rows marked 10S.x are added, changed or removed in Phase 10S. Every route that creates a membership refuses an email that already belongs to another tenant with 409 `EMAIL_NOT_AVAILABLE`, which never names the other academy (10S.3, [ADR-016](adr/016-one-email-one-academy.md)): `/invitations/accept`, `/invitations/accept-with-password`, `/codes/redeem`, `POST /admin/tenants` and `POST /admin/tenants/:id/members`. `/register` and `/register-with-code` only create new accounts, so they cannot meet it.

## Auth and devices
| Method | Path | Who | Purpose |
|---|---|---|---|
| * | `/api/auth/*` | P | Better Auth, served by the API (10S.18). Kept and switched-off routes: [05 §1d](05-auth-devices.md). No `/two-factor/*` or `/mfa/status` after 10R.2. |
| POST | `/api/auth/sign-in/student` | P | Student login with device rules ([05 §3](05-auth-devices.md), ADR-011). Body `{ email, password }`; tenant from `Host`. 403 `{ code }`: `DEVICE_LIMIT`, `SESSION_ON_OTHER_DEVICE`, `USER_SUSPENDED`, `NO_ACCESS`, `TENANT_PAUSED`, `USE_STAFF_SIGN_IN`, `EMAIL_NOT_VERIFIED`, and (10S.15) `USE_PRIMARY_DOMAIN` with `primaryHost` on the slug address of an academy that has its own domain; 404 `TENANT_NOT_FOUND`; 5/min per IP. |
| GET | `/me` | any | User, membership, tenant branding, permissions. From 10R.2/10R.3 the user carries `mustChangePassword` instead of `twoFactorEnabled`; from 10R.7, `guardianConsent` (removed in 10S.5). The tenant part carries the name and logo the dashboard sidebar shows (10S.8). Always answers, even while a password change is required. |
| GET | `/me/devices` | S | Own devices (step 5.10a). 200 `{ items: [{ id, name, userAgent, status: "active" \| "pending", lastSeenAt, createdAt, current }] }`, newest first; `current` marks the device this session is on. Revoked devices are not listed (staff see them on the student detail). Devices belong to the user. Staff get 403 `ROLE_FORBIDDEN`. |
| POST | `/device-requests` | P (password re-check) | Request device change ([05 §5](05-auth-devices.md)). Body `{ email, password, message? }`. 201 `{ requestId, status: "open" }` and sets the device cookie of a new pending device; the same browser asking again gets the same request. 401 wrong password; 403 the login reasons (`USER_SUSPENDED`, `NO_ACCESS`, `TENANT_PAUSED`, `USE_STAFF_SIGN_IN`, `EMAIL_NOT_VERIFIED`); 409 `DEVICE_REQUEST_NOT_NEEDED` (a login would not hit the limit) or `REQUEST_ALREADY_OPEN` (another browser already asked); 429 over 3/hour per email or 10/hour per IP.  From 10S.15: 403 `USE_PRIMARY_DOMAIN` (with `primaryHost`) on the slug address of an academy that has its own domain. |
| POST | `/signout-requests` | P (password re-check) | Request sign-out of other device ([05 §6](05-auth-devices.md)). Body `{ email, password, message? }`. 201 `{ requestId, status: "open" }`; asking again returns the open request. Sets no cookie and creates no device. 401 wrong password; 403 the login reasons; 409 `SIGN_OUT_REQUEST_NOT_NEEDED` (no other device has an open session) or `DEVICE_LIMIT` (this browser would still be blocked by the limit: use `/device-requests`); 429 over 3/hour per email or 10/hour per IP. Approval (5.8a) deletes all of the student's sessions.  From 10S.15: 403 `USE_PRIMARY_DOMAIN` (with `primaryHost`) on the slug address of an academy that has its own domain. |
| GET | `/sse` | any | Event stream, at most 5 per user. Events: `connected`, `notification.created`, `device_revoked`, `session_terminated`. A stream is closed by the server when its device is revoked or its session ends (checked every 25 s) |
| GET | `/push-tokens/config` | any | Public Firebase Web SDK config & VAPID key (`{ enabled, config }`, step 9.4) |
| POST | `/push-tokens` | any | Register FCM token for current user/device (step 9.4; deleted on device revoke) |
| POST | `/push-tokens/remove` | any | Unregister an FCM token owned by the signed-in user (step 9.4) |

## Tenant admin (Admin Dashboard, admin host)
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET/POST | `/admin/tenants` | SA | List with usage / create with its first teacher. From 10R.4 the first teacher is created like any direct account (unverified, must change password); from 10R.5 tenant responses carry `teachers: [{ id, name, email, status }]`, `assistantCount` and `studentCount` instead of `teacher`. |
| PATCH | `/admin/tenants/:id` | SA | Name, slug, `paused_roles`, `audience` (10S.7) |
| GET/POST | `/admin/tenants/:id/domains` | SA | (10S.10) List (oldest first) / add a teacher domain. Body `{ host, isPrimary? }`: a bare lower-case host name, never under the platform's root (400 `DOMAIN_NOT_ALLOWED`), one academy per domain (409 `DOMAIN_TAKEN`). The first domain is primary. Audited. |
| PATCH | `/admin/tenants/:id/domains/:domainId` | SA | (10S.10) `{ isPrimary: true }` makes it the primary domain (student invitation links use it). Audited. |
| DELETE | `/admin/tenants/:id/domains/:domainId` | SA | (10S.10) Remove a teacher domain; its site answers 404 at once. A removed primary passes to the oldest remaining domain. Audited. |
| DELETE | `/admin/tenants/:id` | SA | Soft delete |
| PATCH | `/admin/users/:id` | SA | Suspend / reactivate user. From 10R.5: 409 `LAST_TEACHER` when suspending the last active teacher of any tenant. From 10R.7 the body also took `isMinor`; 10S.5 removes it again. |
| POST | `/admin/users/:id/password` | SA | (10R.3) Set a new password. Body `{ newPassword }` (12+ for staff, 8+ for students). Sets `must_change_password`, ends all the user's sessions, keeps devices, audited without the password. 200 `{ sessionsEnded }`; 403 for a super admin target (use bootstrap recovery). |
| GET | `/admin/tenants/:id/members` | SA | (10R.5) `?role=teacher,assistant,student&status=&q=&cursor=&limit=` (default roles teacher and assistant). Items `{ membershipId, userId, name, email, role, status, userStatus, emailVerified, mustChangePassword, createdAt }`, `nextCursor`. |
| POST | `/admin/tenants/:id/members` | SA | (10R.4) Direct creation of any role, or link an existing account (no password needed then). Body `{ email, name?, role, password?, courseIds?, requirePasswordChange? }` (`isMinor` removed in 10S.5). Linking an existing account works only when it belongs to no tenant (10S.3). 201 `{ membershipId, userId, role, existingUserLinked, mustChangePassword }`; 409 `MEMBERSHIP_ALREADY_EXISTS`. Audited. |
| PATCH | `/admin/tenants/:id/members/:membershipId` | SA | (10R.5) `{ role?: "teacher" \| "assistant", status?: "active" \| "suspended" }`. Students cannot be re-roled. 409 `LAST_TEACHER`. Audited. |
| DELETE | `/admin/tenants/:id/members/:membershipId` | SA | (10R.5) Remove a teacher or assistant. 409 `LAST_TEACHER`. Staff sessions end only if it was their last staff role. Audited. |
| GET · PATCH | `/admin/tenants/:id/students/:membershipId` | SA | (10S.16) Student detail (courses, devices, sessions) · status and `maxDevices`. Same rules as the academy routes, run in that academy's scope; audited with the admin as actor. |
| POST | `/admin/tenants/:id/students/:membershipId/force-signout` · `/admin/tenants/:id/devices/:deviceId/revoke` | SA | (10S.16) End a student's sessions · revoke a device. Audited. |
| GET · POST | `/admin/tenants/:id/support-requests` · `/:requestId/approve` · `/:requestId/reject` | SA | (10S.16) The academy's request inbox and decisions. Audited. |
| DELETE | `/admin/tenants/:id/enrollments/:enrollmentId` | SA | (10S.16) End an enrollment. Audited. |
| GET | `/admin/tenants/:id/audit-logs` | SA | (10S.16) The academy's audit log, same filters as `/audit-logs`. |
| POST | `/admin/tenants/:id/invitations` | SA | (10R.6) Invite any role into this tenant. Same body and rules as `POST /invitations`. |

## Settings
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/public/settings` | P | (Informational content only; there is no public course route, FR-T10.) `{ name, branding: { logoUrl, faviconUrl, primaryColor, secondaryColor }, hero: { title, subtitle, imageUrl }, pages, contact, social, locale, timezone }`. No device limit, no asset ids |
| GET/PATCH | `/settings` | T | Full tenant settings (`TenantSettingsSchema` in `packages/shared`) plus `urls` and `siteHost` (7.12: the academy's website, its primary own domain or `<slug>.<root>` from the request's host, the same rule as invitation links). PATCH takes `name` and any part (`branding`, `hero`, `pages`, `contact`, `social`, `locale`, `timezone`, `defaultMaxDevices`); a part sent replaces that whole part. Page HTML is cleaned with `sanitize-html` on save. Images must be ready public images of the tenant (400 `ASSET_NOT_USABLE`). Audit `tenant.settings_update` |

## People
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/students` | T, A | Search and filter: `q` (name, email, phone), `status` (`all`, `active`, `suspended`, `attention` = an open device change request), `courseId`, `cursor`, `limit`. Items: `{ membershipId, userId, name, email, phone, status, maxDevices, createdAt, enrolledCoursesCount, emailVerified, activeDevices, deviceRequest, lastSeenAt }` (`enrolledCoursesCount`: active courses only); also `nextCursor` and `counts: { all, attention }` for the academy (step 6.8b). |
| POST | `/students` | T, A | (10R.4) Create a student account directly. Body `{ name, email, password (8+), phone?, courseIds?, requirePasswordChange? (default true) }`. 201 `{ userId, membershipId, enrollmentIds, status: "active", emailVerified: false, mustChangePassword }` (`isMinor` and `guardianConsent` removed in 10S.5). No email is sent. 409 `USE_INVITATION` (the email already has an account) or `MEMBERSHIP_ALREADY_EXISTS`; 404 `COURSE_NOT_FOUND`. Audited, never with the password. |
| GET | `/students/:membershipId` | T, A | Profile, enrollments, devices (with `userAgent`, `lastSeenAt`, `revokedAt`), the open `deviceRequest` (or null), sessions and grades. From step 6.8c each enrollment has `progress: { done, total, lastOpenedAt, next: { title, videoPositionSec } \| null }` (the files and videos the student can see; `next` is the latest opened item not finished) and `code: { batchId, batchName, serialNumber } \| null` (for code enrollments). `grades`: the latest 50 attempts, `{ attemptId, quizId, quizTitle, courseTitle, attemptNo, deviceId, startedAt, submittedAt, deadlineAt (with extra time), score, maxScore, released, releaseAt, live }`; staff see the score before release, `released` says whether the student does. |
| GET | `/students/:membershipId/history` | T, A | (6.8c) Audit entries about this student (the membership, user, enrollments, devices, requests, attempts, redeemed codes and invitations), newest first. Leaves out quiz starts and submits and sign-ins. `?cursor=&limit=` (1–100, default 20). Items `{ id, action, createdAt, actor: { name } \| null, course, device: { userAgent }, code: { batchName, serialNumber }, quiz }` (each `{…}` or null); `nextCursor`. 404 `STUDENT_NOT_FOUND` for another academy. |
| PATCH | `/students/:membershipId` | T, A | Body `{ status?: "active" \| "suspended", maxDevices?: 1–10 }` (step 5.9). Suspending ends the student's sessions on this tenant only. `maxDevices` is teacher and SA only (FR-D02; assistants get 403 `ROLE_FORBIDDEN`) and never revokes devices. 200 `{ membershipId, status, maxDevices }`; 404 for staff memberships and other tenants. Audited. |
| POST | `/students/:membershipId/enrollments` | T, A | Add course |
| DELETE | `/enrollments/:id` | T | Terminate (admins: `/admin/tenants/:id/enrollments/:enrollmentId`, 10S.16) |
| GET | `/courses/:id/access` | S | Whether the caller has an active enrollment in the course (step 6.7) |
| POST | `/devices/:id/revoke` | T, A | Revoke a device of a student of this tenant: `revoked`, its sessions end (step 5.9). 200 `{ id, status: "revoked" }`, also when already revoked; 404 otherwise. Audited. |
| POST | `/students/:membershipId/force-signout` | T, A | End all the student's sessions on every tenant; devices stay (step 5.9). By membership, not user id, so it only reaches this tenant's students. 200 `{ membershipId, sessionsEnded }`. Audited. |
| GET/POST | `/assistants` | T | List / add an assistant (step 6.10a). From 10R.4: a new account only, created directly (password 12+, unverified, must change password); an email that already has an account gets 409 `USE_INVITATION` (invite them with `role: "assistant"` instead). From 6.10b each row also has `status`, `mustChangePassword` and `lastSignInAt` (the latest sign-in recorded for this academy, or null), and the list returns `teachers` (the academy's teachers, same fields, read-only) with every page. |
| DELETE | `/assistants/:id` | T | Remove an assistant. Their sessions on this tenant end. Their staff sessions (which carry no tenant) end only if this was their last active staff role and they are not a super admin, so one tenant cannot sign out another tenant's staff (step 10.3). Access to this tenant ends at once either way. Audited. |

## Access
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET/POST | `/invitations` | T, A | List / create. The list gives each invitation its `role` and `courses` (`{ id, title }`, 6.4). From 10R.6 the body takes `role` (default `student`): the teacher may invite `assistant` or `student`, the assistant only `student` (403 `ROLE_FORBIDDEN` otherwise); `courseIds` only for students. One email is sent. |
| POST | `/invitations/:id/resend` · `/revoke` | T, A | |
| GET | `/invitations/check?token=` | P | Validate (does not consume). From 10R.6 also returns `role`. |
| POST | `/invitations/accept` | any signed in | Existing account accepts with a session whose email matches. From 10R.6 the email becomes verified, the membership gets the invited role, and a first staff role forces a password change. 409 `MEMBERSHIP_ALREADY_EXISTS` for a staff invitation to a member. |
| POST | `/invitations/accept-with-password` | P | (10R.6) For an account that cannot sign in yet (pending). Body `{ token, password }`: the token proves the mailbox, the account's own password proves the account (never changed). Same result as `/accept`, and a pending account becomes active. 401 `INVALID_EMAIL_OR_PASSWORD`; 10/hour per IP. |
| POST | `/register` | P | Register with invitation. From 10R.6 staff invitations need a 12+ password; from 10S.5 the body has no minor or guardian fields. |
| POST | `/register-with-code` | P | Register with code. From 10R.3 the account is `pending` until the email is verified; from 10S.5 the body has no minor or guardian fields. |
| POST | `/code-batches` | T | Generate codes, returns CSV once. Codes are never emailed. |
| GET | `/code-batches` · `/:id/codes` | T, A | Batches and per-code status (`status`, `q` search by serial/prefix/student, batch summary & counts, `redeemedBy.membershipId`) |
| POST | `/code-batches/:id/revoke` | T | Revoke unredeemed |
| POST | `/codes/redeem` | S | Existing student redeems a code of their own academy. |

## Content
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET/POST | `/courses` | T, A | Students get their courses in Phase 7. `GET` (6.2): `?status=&q=&cursor=&limit=`; `{ items, nextCursor, counts: { draft, published, archived } }` (counts ignore `status`, follow `q`), each course with `stats: { chapters, lectures, videos, files, items, published, students }` (live items; active enrollments) |
| GET/PATCH/DELETE | `/courses/:id` | T, A (delete: T) | `GET` has the same `stats` (6.2) |
| GET | `/courses/:id/tree` | T, A, S | Tree. Staff (7.4): live tree, `?deleted=true` lists restorable items. Each staff node also carries `asset` (`{name, type, size, status, downloadPolicy}`) and `quiz` (`{title}`), or null (7.5), so the editor needs no extra calls. Students (7.6): enrolled, course not a draft; published items under published parents only, `[{id, kind, title, mimeType, children}]` |
| POST | `/content-items` | T, A | Create node `{courseId, parentId?, kind, title, assetId?}` |
| PATCH | `/content-items/:id` | T, A | Rename, move, reorder, publish `{title?, parentId?, position?, published?, assetId?}`. 409 `TREE_CYCLE` / `TREE_TOO_DEEP` |
| DELETE / POST `…/restore` | `/content-items/:id` | T, A | Soft delete of the branch / restore it (409 `PARENT_DELETED`). Details: [designs/phase-7.4](designs/phase-7.4-content-tree-api.md) |
| POST | `/uploads` | T, A | Presigned upload ([06 §4](06-flows.md)). Body `{ fileName, mimeType, size, purpose: "content"\|"public", downloadPolicy? }` (default `view_only`). 201 `{ asset, uploadUrl, expiresAt }`: a pending asset and a 15-minute PUT URL signed for that exact `Content-Type` and `Content-Length`. 400 `UPLOAD_TYPE_NOT_ALLOWED` or `UPLOAD_TOO_LARGE`. |
| POST | `/uploads/:id/confirm` | T, A | Check the stored file (`HEAD`) and mark the asset `ready`; calling it again returns the ready asset. 404 `ASSET_NOT_FOUND`; 409 `UPLOAD_NOT_FOUND` (not uploaded yet) or `UPLOAD_MISMATCH` (size or type differ: the asset is `failed` and the file deleted). |
| PATCH | `/uploads/:id` | T, A | `{ downloadPolicy: "view_only" \| "downloadable" }`, with an audit entry. 404 `ASSET_NOT_FOUND` |
| GET | `/content-items/:id/access` | S, T, A | Signed view/download URLs + video watermark ([designs/phase-7.6](designs/phase-7.6-content-access-api.md)). Students: 403 `ENROLLMENT_REQUIRED` / `ENROLLMENT_TERMINATED` / `COURSE_NOT_PUBLISHED`; 404 for hidden items. Staff may preview unpublished items |
| PUT | `/progress/:itemId` | S | `{ completed?, videoPositionSec? }` (0–86400, videos only). Same checks as `…/access`; completing twice keeps the first time. 400 `NOT_A_VIDEO` / `NOT_TRACKABLE` (folders, chapters, lectures) |
| GET | `/courses/:id/progress` | S | `{ items: [{ itemId, completed, completedAt, videoPositionSec, updatedAt }], resume: { itemId, videoPositionSec } \| null }`: own progress on visible items; `resume` = latest item not completed |
| GET/POST | `/content-items/:id/comments` | S, T, A | Lesson Q&A (student post notifies staff `lesson_question`; staff reply notifies student `lesson_reply`, in-app + SSE) |
| GET | `/comments` | T, A | Staff Q&A inbox across all lessons (`status=open\|answered\|hidden\|all`, `courseId`, `q`, `cursor`, `limit`); returns threads with breadcrumb `path`, active `replies`, `hiddenBy`, `openCount`, `hasAny` |
| GET | `/comments/open-count` | T, A | `{ count }` of unanswered, unhidden top-level questions (side-nav badge) |
| PATCH/DELETE | `/comments/:id` | author, T, A | Edit body (author) / hide or unhide (staff, audited) / soft-delete (with replies) |

## Exams
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET/POST | `/question-banks` | T, A | |
| GET/POST | `/question-banks/:id/questions` | T, A | |
| PATCH/DELETE | `/questions/:id` | T, A | |
| GET/POST | `/quizzes` | T, A (S: available) | (8.11) Each listed quiz has `attempts: { enrolled, submitted, live }` (students enrolled, students who submitted, attempts running now) |
| GET | `/quizzes/:id` | T, A | Settings, targets, and each picked question with its text, type, marks, difficulty and choices (`removed` once deleted from its bank). The list (`GET /quizzes`) gives question ids only |
| PATCH | `/quizzes/:id` | T, A | Settings, targets, questions |
| POST | `/quizzes/:id/release-grades` | T, A | Manual release |
| GET | `/quizzes/:id/results` | T, A | (8.11) Every attempt, newest first: `{ attemptId, membershipId, student: { name, email }, attemptNo, state, startedAt, deadlineAt (with extra time), submittedAt, score, maxScore, passed, otherDevices }`. `state` is `live`, `submitted` or `auto` (handed in when the time ran out); staff see scores before any release; `otherDevices` (the student's other active devices) only on a running attempt. Attempts past their time and grace are handed in first. Also `enrolled`, `submitted` and `passed` (students), `live`, `average` (submitted attempts) and `maxScore`. 404 `QUIZ_NOT_FOUND`. |
| POST | `/quizzes/:id/open-review` | T, A | (8.11) The review time becomes now; audited (`quiz.open_review`). Returns the quiz. |
| POST | `/quizzes/:id/attempts` | S | Start |
| GET | `/attempts/:id` | S (own) | Active questions (no answers) or submitted status |
| GET | `/attempts/:id/review` | S (own), T, A | Graded review (respects `reviewMode` & `reviewReleaseAt` for students; full for staff) |
| PUT | `/attempts/:id/answers` | S | Autosave |
| POST | `/attempts/:id/submit` | S | Submit |
| POST | `/attempts/:id/extend` · `/move-device` | T, A | Rescue actions |

## Communication and ops
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/notifications` | any | List, newest first: `?unreadOnly=&limit=` (default 20, max 100) `&cursor=`; `{ items: [{ id, type, title, body, data, readAt, createdAt }], unreadCount, nextCursor }`. `PATCH /notifications/read` `{ ids? }` marks those, or all, read. The UI writes the text from `type` and `data`; `title` and `body` are a plain fallback. Staff types (9.3, bell and SSE only, no email), sent to every active teacher and assistant of the academy: `device_request_opened` `{ requestId, requestType: device_change\|sign_out_other\|general, studentName, message }`, `lesson_question` `{ commentId, contentItemId, courseId, lessonTitle, studentName, excerpt }` (a student's question or reply, 200 characters), `quiz_closed` `{ quizId, quizTitle, submitted, enrolled }` (a manual-release quiz closed with grades waiting, from the every-minute job) |
| GET/POST | `/announcements` | T, A (S: read) | `GET` `?courseId=&scope=all\|academy\|course&limit=&cursor=`, newest first; `{ items: [{ id, tenantId, courseId, title, body, publishedAt, createdBy, authorName, authorRole, courseTitle, recipientCount?, createdAt, updatedAt }], nextCursor, activeStudentCount? }`. Step 9.6b adds `scope`, `authorRole`, and (for staff only) `recipientCount` and `activeStudentCount`. `POST` `{ title, body, courseId? }` sends notifications to active students (whole academy or enrolled in the course), writes an audit row, and returns the created item with `recipientCount` and `authorRole`. |
| GET/POST | `/support-requests` | GET: S (own), T, A · POST: S | Staff `GET` (step 5.8a): `?status=&type=&cursor=&limit=` (default 20, max 100), newest first; `{ items: [{ id, type, status, message, createdAt, decidedAt, student: { membershipId, name, email }, pendingDevice: { id, userAgent, createdAt } \| null }], nextCursor }`. Student list and `POST` (general requests, student-only) come with 9.8a. Step 5.8b adds `status=done` (approved, rejected or closed), `q` (part of the student's name or email, staff only), `response` and `decidedBy: { name } \| null` on every item; an open `device_change` adds `maxDevices` and `replaces: [{ userAgent, lastSeenAt }]` (the devices approving revokes), an open `sign_out_other` adds `sessions: [{ userAgent, createdAt }]` (the unexpired sessions approving ends). |
| GET | `/support-requests/open-count` | T, A | (5.8b) `{ count }` of the academy's open requests: the requests page's Open tab and the side nav badge. |
| POST | `/support-requests/:id/approve` · `/reject` | T, A | Device and sign-out requests (admins: `/admin/tenants/:id/support-requests/...`, 10S.16) ([05 §5–6](05-auth-devices.md)). Approve `device_change`: revokes the least recently used active devices, just enough to make room, ends their sessions, activates the pending device. Approve `sign_out_other`: ends all the student's sessions; devices stay. Reject: a `device_change`'s pending device is revoked. 200 `{ id, status }`; 404 not in this tenant; 409 `REQUEST_NOT_OPEN` (already decided) or `REQUEST_STALE` (pending device gone). Audited. |
| POST | `/support-requests/:id/close` | T, A | Answer and close an open `general` support request (`{ response? }`). 400 `ONLY_GENERAL_CLOSEABLE` for device/sign-out requests; 409 `REQUEST_NOT_OPEN`; 404 not in this tenant. Audited. |
| GET | `/audit-logs` | T | Filter by `actorUserId`, `action`, `category` (`content\|quiz\|people\|access\|settings\|auth`), `from`, `to`, `cursor`; returns `actorRole` too (admins: `/admin/tenants/:id/audit-logs`, 10S.16) |
| GET | `/analytics/overview` | T, A | Dashboard numbers |
