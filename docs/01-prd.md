# PRD: Itqan

## 1. Problem
Independent teachers sell courses but have no affordable platform that:
- gives them their own branded site,
- stops one paid account being shared among friends,
- handles content, exams and grades in one place.

## 2. Users
| User | Goal |
|---|---|
| Super admin (us) | Onboard teachers, connect their domains, pause or delete them, see usage for the rent. |
| Teacher | Sell courses, manage content and exams, control who has access. |
| Assistant | Help the teacher run students, devices, codes and support. |
| Student (any age) | Learn from paid courses on one device. |

## 3. Business model
- **Teachers pay us rent** by hand (no billing system). Price tiers by student count and storage; usage is computed from the database. If the rent is not paid, the super admin pauses the academy.
- **What a teacher gets:** an academy on our shared platform, our central staff dashboard, and their own site (main site and student area) built for them, on a domain the teacher buys and points to our server ([ADR-015](adr/015-central-dashboard-teacher-sites.md)).
- **Students pay the teacher directly** (cash, transfer), outside the platform. The teacher then grants access by invitation, access code or direct enrollment. The platform keeps no payment records.
- **Online student payments** are a future feature.

## 4. MVP scope
1. **Tenancy:** shared deployment; one central staff dashboard for every academy; each teacher's own site (main site and student area) on the teacher's own domain; per-tenant branding (name, logo, colors, social and contact links, public pages); an audience label (school or college).
2. **Accounts:** email and password login for every role (no two-factor), email verification, password reset; staff create accounts directly or by invitation; several teachers and assistants per academy; one email belongs to one academy.
3. **Access:** invitations, access codes, lifetime enrollments, removal from a course by teacher or super admin.
4. **Anti-sharing:** 1 registered device per student (admin can raise it), 1 active session at a time, device change by request and approval.
5. **Content:** course tree (folders, chapters, lectures), PDFs, DOCX/PPTX downloads, MP4 videos with moving watermark.
6. **Exams:** global and course question banks; MCQ single and multiple, true/false; scheduling, attempts, autosave, auto-grading, grade and review release modes.
7. **Engagement:** lesson Q&A with teacher moderation, announcements, notifications (in-app real-time, push, email), support requests.
8. **Admin:** audit log, simple analytics, super admin pause controls.
9. **Languages:** Arabic (default, RTL) and English.

## 5. Out of scope for MVP
- Online payments, subscriptions, invoices, payment records.
- Guardian consent and parent accounts ([ADR-017](adr/017-no-guardian-consent.md)).
- A teacher's own server (possible paid tier later) and a teacher's own email sending domain.
- Mobile or desktop apps.
- Course expiry, chapter-level selling.
- Short-answer and essay questions, manual grading.
- DOCX/PPTX in-browser preview, Bunny Stream, DRM.
- Teacher self-signup, certificates, bulk CSV import.

## 6. Success measures (first teacher)
- No confirmed case of simultaneous use of one account.
- Device-change requests answered within 24 hours.
- Teacher creates a course and an exam without our help.
- Zero cross-tenant data leaks in tests.

## 7. Known limits we accept
- A browser cannot identify a physical device; we bind a browser on a device.
- Screen recording cannot be blocked; the watermark makes leakers traceable.
- One email per student and one academy per email; siblings, and a student who studies with two teachers, need separate emails.
