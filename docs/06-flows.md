# Business flows

Steps marked 10R.x are built in Phase 10R of [../tasks/todo.md](../tasks/todo.md) ([ADR-013](adr/013-account-provisioning.md)); steps marked 10S.x in Phase 10S ([ADR-015](adr/015-central-dashboard-teacher-sites.md) to [ADR-017](adr/017-no-guardian-consent.md)).

**One email, one academy (10S.3, [ADR-016](adr/016-one-email-one-academy.md)).** Every flow below that creates a membership refuses an email whose account already has a membership in another tenant, inside the same transaction, with one generic reason code that never names the other academy. A person in two academies uses two emails.

## 0. Creating accounts (10R.4, 10R.6)

An account (`users`), a place in an academy (`memberships`) and access to a course (`enrollments`) are three separate records. One request may create all three in one transaction, but each keeps its own rules. Both ways of creating accounts go through one `ProvisioningService`.

| Who | May create (direct or invitation) | Where |
|---|---|---|
| Super admin | teacher, assistant, student | admin host, any tenant |
| Teacher | assistant, student | own tenant |
| Assistant | student | own tenant |

Any other combination is 403 `ROLE_FORBIDDEN`. Nobody can create a super admin over HTTP (bootstrap only, [05 §1c](05-auth-devices.md)).

**Direct.** The creator sends name, email, password and (students) optional `courseIds` and `requirePasswordChange` (default true). One transaction: check the role → the email must be new (teacher and assistant get 409 `USE_INVITATION` for an existing account; the super admin links it instead, without touching its password or profile, only if it belongs to no tenant) → hash the password → `users` (`active`, `email_verified` false, `must_change_password` true for staff, `requirePasswordChange` for students) → membership (409 `MEMBERSHIP_ALREADY_EXISTS` if the person is already in the tenant) → enrollments → audit `member.create` (no password). No email is sent. An existing account linked to its first staff role gets `must_change_password` too.

**Invitation.** See §1. One email; the recipient sets their own password; accepting proves the mailbox.

## 1. Invitation (any role, new or existing account)

```mermaid
sequenceDiagram
  participant T as Super admin / teacher / assistant
  participant API
  participant S as Invited person
  T->>API: POST /invitations {email, role, courseIds}
  API->>API: token = 32 random bytes; store sha256 + expires_at (72h)
  API->>S: one email (Resend, role-aware): link /join?token=…
  S->>API: GET /invitations/check?token (validates only, does not consume)
  alt email has no account
    S->>API: POST /register {token, name, password}
  else account exists, signed in
    S->>API: POST /invitations/accept {token}
  else account exists, cannot sign in yet (pending)
    S->>API: POST /invitations/accept-with-password {token, password}
  end
  API->>API: one transaction: mark redeemed (WHERE redeemed_at IS NULL), create user if new, mark email verified, membership with the invited role, enrollments
  API-->>S: sign in → (students) device bound
```

- GET never consumes (email scanners open links).
- The registered or signed-in email must equal the invited email.
- An existing account can accept only if it belongs to no tenant yet (10S.3). Staff accept on the dashboard; students on their teacher's site.
- `role` (10R.6): the super admin may invite any role, the teacher assistants and students, the assistant students. Course grants are for students only. One open invitation per email per tenant (`INVITATION_ALREADY_EXISTS`).
- Accepting verifies the email: a new account is created verified, an existing one becomes verified, and a `pending` one becomes `active`. Accepting with a password (`/invitations/accept-with-password`, no session) checks the account's own password, needs the emailed token on every try and is limited to 10 per hour per IP ([05 §10](05-auth-devices.md)), so the invitation never replaces the password.
- A staff invitation needs a 12-character password at `/register`; an existing account accepting its first staff role must change its password before acting as staff (FR-A09).
- The frontend removes the token from the URL after use.

## 2. Access code

**Generate:** teacher picks a course and a count (max 500 per batch) → API creates codes `XXXX-XXXX-XXXX` (Crockford base32, 60 bits), stores HMAC hashes, returns the plain codes **once** as CSV. A lost CSV means revoking the batch and generating a new one.

**Redeem (new student):** `POST /register-with-code {code, email, name, password}` → one transaction: claim the code (`UPDATE … SET redeemed_at = now() WHERE code_hash = $1 AND redeemed_at IS NULL AND revoked_at IS NULL RETURNING …`), create user (`pending` until the email is verified, 10R.3), membership, enrollment → verification email.

**Redeem (existing student):** logged in on their teacher's site, `POST /codes/redeem {code}` → claim, create or reactivate the enrollment in their own academy.

Codes are never emailed (FR-E02): the full code exists only in the CSV returned at creation. To give one known person a course, staff use an invitation with courses (new account) or a manual enrollment (existing account).

Shortcut: a code is consumed at registration even if the email is never verified. The teacher can resend verification. Revisit if this causes support load.

## 3. Enrollment lifecycle

```mermaid
stateDiagram-v2
  [*] --> active: invitation / code / manual add
  active --> terminated: teacher or super admin removes
  terminated --> active: re-added or new code
```

On terminate: SSE `enrollment_terminated`, the student loses access at once, progress and grades stay, audit entry written.

## 4. Upload

1. `POST /uploads {fileName, mimeType, size, purpose}` → checks role, MIME allow-list, size limit → creates `media_assets` (pending, key `tenants/{tenantId}/{assetId}`) → returns a presigned PUT (15 min). The URL signs `Content-Type` and `Content-Length`, so R2 refuses another type or size.
2. Browser PUTs to R2.
3. `POST /uploads/:assetId/confirm` → `HEAD` object, check size and type → `ready` and an audit entry (`media.upload`). A mismatch marks the asset `failed` and deletes the file. Confirming twice is safe.
4. Staff attach the asset to a content item.

A daily job deletes assets stuck in `pending` for more than 24 hours.

Allowed types and size limits (`UPLOAD_LIMITS` in `packages/shared`): PDF/DOCX/PPTX 100 MB, JPEG/PNG/WebP 10 MB, MP4 4.9 GB (single presigned PUT; R2 takes at most 5 GiB less 5 MiB in one PUT). No SVG or GIF. `purpose: "public"` (logos, thumbnails) accepts images only and uses the public bucket; `"content"` uses the private bucket.

## 5. Viewing content

`GET /content-items/:id/access` → guards + active enrollment + course published or archived + item and every item above it published → returns signed URLs (documents 5 min, video 4 h) plus the watermark text for videos. View-only files get no download URL; DOCX/PPTX are download-only; videos never get a download URL. When a URL expires, the client asks again and every check runs again. Details: [designs/phase-7.6](designs/phase-7.6-content-access-api.md). A view-only PDF is rendered in PDF.js with no download button. That is not true protection, which [09-security.md](09-security.md) explains.

## 6. Exam attempt

```mermaid
stateDiagram-v2
  [*] --> in_progress: POST /quizzes/:id/attempts (window open, attempts left)
  in_progress --> in_progress: PUT /attempts/:id/answers (autosave)
  in_progress --> submitted: POST /attempts/:id/submit
  in_progress --> submitted: deadline + grace passed (on next read or the 1-min job)
  submitted --> graded: server grading (same transaction as submit)
```

- **Start:** server picks questions (manual list or random from banks), shuffles if set, stores a `snapshot` with option IDs, sets `deadline_at = min(started_at + duration + extra_time, closes_at)`.
- **Student payload:** from the snapshot with `is_correct` and explanations removed.
- **Autosave:** each answer is upserted, rejected after `deadline_at + grace_sec`.
- **Grading:** single = exact option; multiple = exact set (no partial marks in MVP); true/false = exact.
- **Navigation `linear`:** the server rejects answers to questions before the current index.

## 7. Grade and review release

```mermaid
stateDiagram-v2
  [*] --> hidden
  hidden --> released: on_submit → at each submit
  hidden --> released: all_submitted → when every enrolled student submitted OR closes_at passed
  hidden --> released: on_close → closes_at passed
  hidden --> released: manual → staff click Release
```

- Visibility is computed on read (`grades_released_at` set, or the rule is met now). The job only sends "grades released" notifications.
- Review is separate: `review_mode` decides what is shown, `review_release_at` decides when (default: `closes_at`). Before release, students see at most their score.

## 8. Tenant pause (super admin)

1. Super admin picks roles to pause (`teacher`, `assistant`, `student`, any mix) or suspends individual memberships or users.
2. API updates `paused_roles` / statuses and deletes the matching sessions in one transaction.
3. Affected users get `TENANT_PAUSED` or `NO_ACCESS` on their next request.
4. Unpausing restores access. No data changes.

## 9. Tenant deletion

Soft delete → site returns 404 → after 30 days the purge job deletes the R2 prefix `tenants/{id}/` and all tenant rows. Before deleting, the super admin can export a ZIP (CSV of students, enrollments, grades). The export is a later task.

## 10. Guardian consent

Removed by [ADR-017](adr/017-no-guardian-consent.md) (10S.5, 10S.6). The platform does not collect or check guardian consent; each academy is responsible for its students under 18.

## 11. Tenant staff (10R.5)

- A tenant has one or more teachers and any number of assistants, all as `memberships` rows. A person has one role in one tenant (10S.3), and staff work on the central dashboard (10S.8).
- The super admin lists (`?role=&status=&q=&cursor=&limit=`), adds (§0), re-roles (teacher ⇄ assistant only), suspends and removes staff in any tenant. Teachers add and remove assistants in their own tenant. Assistants manage no staff.
- **Last active teacher:** a tenant always keeps one teacher whose membership and user are both active. Removing, demoting or suspending that membership, or suspending that user globally, returns 409 `LAST_TEACHER`. Each of those writes first locks the affected tenant rows (`SELECT … FOR UPDATE`), so two parallel removals cannot both pass. To replace the last teacher, add the new one first. Pausing the teacher role stays allowed: it is a temporary block, not a removal.
- Removing a staff member ends their staff sessions only when it was their last staff role (step 10.3 rule).
