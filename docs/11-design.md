# Design method

Written at step 3.1 (2026-12-02), when the owner chose the design. Every 🎨 step in Phase 11 follows this file. If a page needs something this file does not cover, stop and ask the owner (CLAUDE.md rule 2). Nobody picks colours, fonts, spacing or layout on their own.

## 1. Sources of truth

| Surface | App | Design source | Status |
|---|---|---|---|
| Central staff dashboard (`dashboard.<root>`, teachers and assistants) | `apps/web` | `screens/dashboard/` (18 pages, `shared/dash.css`, `shared/dash.js`, `shared/avatars/`) on top of `screens/test/shared/itqan.css` | Chosen. Built first |
| First teacher site «الأول في الرياضيات» (public pages + student area) | `apps/sites`, `templates/al-awal` ([ADR-018](adr/018-one-sites-app-with-templates.md)) | `screens/al-awal/` and its `PLAN.md` (based on the Stitch design) | Chosen. Built in 11.2 part (3); its rules are added to section 12 then |
| Admin Dashboard (`admin.<root>`, platform owners) | `apps/web` | None yet | **No screens.** Needs screens before 11.2 part (2) |

`screens/al-awal-fil-riyadiyat/` (the four earlier pitch concepts) is an archive, not a source.

**The screens are the visual spec, not code to copy.** Each page is rebuilt as React components that look and behave like its screen. These parts of the screens are never copied:

- the preview bar (`.demo`) and the `data-state` switching: real states come from the API;
- sample names, numbers and dates: real data comes from the API;
- the icon sprite and the HTML injected by `dash.js`: icons and the shell become components;
- the Google Fonts `@import`: fonts load through `next/font` (section 3).

## 2. Mode and principles

The dashboard is an **Operate** surface: a teacher or assistant comes to finish a task. Scanning, consistency and speed come before expression. The brand shows in details: the ink outline and offset shadow on primary buttons, the yellow active item, the warm cream ground, the hand-drawn avatars.

1. **Arabic first, RTL.** Arabic is the default and the design is drawn for it; English is the second language (section 7).
2. **Same look, real data.** A page is done when it matches its screen at every width in section 10, with real API data.
3. **Every data view has all its states:** loading, empty, error, and the role variant (section 6).
4. **One token set.** No colour, size, radius, shadow or easing outside section 3. A new value needs the owner's approval and is then added here.

## 3. Tokens

The values below come from `itqan.css` and `dash.css`. In the app they are CSS variables in one global stylesheet, and Tailwind's theme points at those variables, so a class like `bg-paper` and the variable `--paper` are the same value.

### Colour

| Token | Value | Use |
|---|---|---|
| `--sun` | `#FFC22E` | Primary buttons, active nav item, avatar ground, selection |
| `--honey` | `#F2A60C` | Primary hover, scrollbar |
| `--sun-tint` | `#FFE9B0` | Hover wash, focus ring around inputs, "warn" chip |
| `--cream` | `#FFF6E2` | Page ground |
| `--paper` | `#FFFDF8` | Cards, panels, inputs, menus |
| `--ink` | `#1A1712` | Text, outlines, the side nav ground |
| `--ink-2` | `#5A5142` | Secondary text (7:1 on cream) |
| `--ink-3` | `#7A6F5C` | Hints and placeholders only (4.6:1 on paper) |
| `--line` | `#EBDDBF` | Hairlines, input borders |
| `--coral` | `#E9502E` | Error outline, invalid input |
| `--coral-strong` | `#C93E1C` | Anything with white text on red: counts, "bad" chip (5:1) |
| `--coral-tint` | `#FDE3DC` | Error ring, danger hover |
| `--blue` | `#2B5FE3` | Links, focus outline |
| `--blue-tint` | `#E2EAFC` | "info" chip and icons |
| `--mint` | `#3F9D7B` | Small green action buttons |
| `--mint-tint` | `#DDF1E8` | "ok" chip |

Text colours on tints, used exactly as in `dash.css`: `#22694F` on mint-tint, `#7A5200` on sun-tint, `#1F47B0` on blue-tint, `#A5341B` on coral-tint, `#B8341A` for error text. Side nav text: `#E9E1CF`, side sub-label `#BFB39C`. Off chip: `#EFE8DA`. Segmented control ground: `#F3EBDA`.

**Academy colours do not re-theme the dashboard.** The main and second colours a teacher sets in Settings style their own site (`apps/sites`). The dashboard shows only the academy's name and logo (section 4). Owner decision, 2026-12-02.

### Type

| Token | Font | Weights | Use |
|---|---|---|---|
| `--f-display` | Baloo Bhaijaan 2 | 600, 700, 800 | Headings, buttons, brand name, big numbers |
| `--f-body` | Readex Pro | 300–700 | Everything else |
| `--f-hand` | Playpen Sans Arabic | 500, 600 | Illustration labels only |

Loaded with `next/font/google`, so the app serves the files itself and no request goes to Google at runtime. Body: 16px, line-height 1.65. Headings: line-height 1.2, letter-spacing −0.01em, `text-wrap: balance`.

| Role | Size (desktop → 981–1280px → ≤980px → ≤760px) | Weight |
|---|---|---|
| Page title (top bar h1) | 30 → 26 → 24 → 21 | 800 |
| Section title (h2) | 24 → 24 → 24 → 19 | 800 |
| Panel title (h3) | 18 | 700 |
| Body | 16; dense lists 15–14.5 | 400 |
| Secondary / meta | 14 → 13.5 → 12.5 | 400–600 |

Numbers in tables and counters use `font-variant-numeric: tabular-nums`.

### Shape, depth, motion

| Token | Value |
|---|---|
| `--r-panel` | 32px (big panels: auth card and art) |
| `--r-card` | 18px (cards, panels, banners) |
| `--r-ctl` | 14px (inputs, buttons); small controls 12px, menu items 10px; pills 999px |
| `--shadow` | `0 14px 34px -16px rgba(122,82,0,.32), 0 2px 6px -2px rgba(122,82,0,.12)` |
| `--shadow-lift` | `0 22px 40px -18px rgba(122,82,0,.42), 0 4px 10px -4px rgba(122,82,0,.16)` (menus, toasts) |
| Primary button depth | 2px ink border + `0 3px 0 var(--ink)`; hover lifts 2px (`0 5px 0`), press sinks 2px (`0 1px 0`) |
| `--ease-out` | `cubic-bezier(.16, 1, .3, 1)` |
| `--ease-spring` | `cubic-bezier(.34, 1.56, .64, 1)` |
| Durations | hover/colour .18s, menu in .16s, drawer .28s, side collapse .32s, press .06s |

Spacing follows the screens' scale: 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 26 px; page gutter `clamp(16px, 2.4vw, 36px)` inside the dashboard.

## 4. Layout

**Shell** (every signed-in page):

- **Side nav** at the reading start (right in Arabic): 288px, ink ground. From top to bottom:
  - the academy's logo and name, with "لوحة إتقان" / "Itqan dashboard" under it (10S.8; the screen says "لوحة الإدارة" and is corrected here);
  - the collapse button;
  - the "طالب جديد" (new student) pill;
  - the nav list: Overview, Courses and content, Quizzes, Requests (count), Students' questions (count), Announcements, Accounts, Notifications and log (unread count), Profile and settings;
  - at the bottom: How the dashboard works, Sign out.
- **Collapse** (desktop, ≥981px): 88px wide, icons only, counts become small badges, labels fade before the width moves. The choice is remembered per browser.
- **Top bar**: page title, search (pill; left out until a search feature exists, step 3.5), language switch, bell with unread count, and the signed-in person's chip (avatar, name, role, menu).
- **Content**: cream ground, padding `0 clamp(16px, 2.4vw, 36px) 96px`.

**Breakpoints** (from `dash.css`):

| Width | Change |
|---|---|
| 981–1280px | Smaller title, narrower search, the person chip shrinks to its avatar |
| ≤980px | The side nav becomes a drawer from the reading start, with a dimmed backdrop; the menu button appears; no collapse |
| ≤760px | Search hidden, top-bar controls 44px, smaller titles |
| ≤560px | The bell menu becomes a full-width sheet |

**Sign-in pages** (login, forgot password): the auth layout from `itqan.css`: a paper card with the form beside a yellow art panel with ripple rings; one column at ≤920px with the art on top.

## 5. Components

Behaviour and accessibility come from shadcn/ui (Radix underneath); the look comes from this file. A shadcn component is restyled with the tokens until it matches the screen; its default look is never shipped.

| Screen pattern | Built on | Notes |
|---|---|---|
| `.btn` primary, `.btn-light`, `.btn-ghost`, `.btn-sm`, `.btn-block`; busy spinner | Button | 52px tall (44px small); display font 18px; busy shows the spinner and blocks clicks |
| `.ibtn` (40px), `.round` (48px), `.icon-btn` (mint, 44px) | Button (icon) | Each needs an `aria-label` |
| `.input`, password peek, `.input.code` | Input | 54px; focus: ink border + 4px sun-tint ring; invalid: coral border + coral-tint ring; code input is LTR, spaced, uppercase |
| `.field`, `.label`, `.hint`, `.err` | Form (React Hook Form) | Error text under the field with an icon |
| `.check` | Checkbox | 24px box, ink border, sun when checked |
| `.switch` | Switch | Sun when on |
| `.seg` | Toggle group | For tabs inside a page (Students / Staff / Invitations / Codes) |
| `.dd` listbox (filters) | Select | Shows "key: value"; turns sun-tint when a filter is set |
| `.dd` menu (row actions, person menu) | Dropdown menu | Danger items in error red |
| `.bell-menu` | Popover | The latest 4, "mark all read", "see all" |
| Phone side nav | Sheet | From the reading start |
| Confirmations | Alert dialog | Every destructive or admin action asks first |
| `.toast` | Toast | Ink ground, sun icon, above the bottom edge |
| `.banner`, `.banner.danger`, page alerts | Alert | Reason messages (section 6) |
| `.chip` ok / warn / bad / off / info | Badge | Status of courses, students, devices, requests |
| `.panel`, `.head`, `.panel-head` | Card | Paper, `--r-card`, `--shadow` |
| `.crumbs` | Breadcrumb | Separator icon flips in RTL |
| `.avatar` with role art | Avatar | Teacher, assistant and student drawings from `shared/avatars/`; the initial letter is the fallback |
| Tables (overview, accounts, results) | Table | Rows become cards on phones, as in the screens |
| Course tree (courses.html) | Own component | Drag and drop (7.5); keyboard reordering required |

**In code** (step 3.4): the restyled components are in `apps/web/src/components/ui/`, and `/dev/components` shows each one in every state, in both languages (development only). shadcn's colour names point at the tokens (`background` cream, `foreground` ink, `card`/`popover` paper, `primary` sun with ink text, `secondary` paper, `muted` line, `muted-foreground` ink-2, `accent` sun-tint, `destructive` coral-strong, `border`/`input` line, `ring` blue). There is no dark theme. Tooltip is not used: no screen has one.

**Icons:** Lucide, the set shadcn uses and the one the screens already draw (`lucide-react`). Stroke 2. Sizes: nav 21px, buttons 19px, chevrons 17px, inline 16–18px. Arrows and chevrons that point along the reading direction flip in RTL.

## 6. States and roles

- **Loading:** skeleton blocks in `--line` with a slow pulse in place of the real content, never a page-wide spinner.
- **Empty:** the screens' empty panels, with the next action ("add your first course"). The "New academy" previews are the empty state of a brand-new academy.
- **Error:** a banner in the page, with a retry, for failed loads; field errors for forms; `error.html` for 404, 403 and 500.
- **Reason codes:** every refusal the API returns (`reason`) has one message key in Arabic and English. The login screen's states are the list for sign-in: wrong password, not active, email not confirmed, too many tries, academy paused, session ended, signed out, first sign-in (must change password). Dashboard-only refusals: `DASHBOARD_STAFF_ONLY` (a student or admin on the dashboard) and `USE_DASHBOARD` show as a login error banner; there is no separate page (owner, 2026-12-02).
- **Teacher vs assistant:** the "As assistant" previews show what changes. The UI hides or disables what the role cannot do, using the permissions from `GET /me`; the API still enforces it.
- **Live updates:** the bell count and new notifications arrive over SSE (9.1) without a reload.

**In code** (step 3.7): `apps/web/src/components/states/`. `ErrorState` draws `error.html` (404, 403, 500, with its chalkboard); `EmptyState` is the `.empty` panel (icon bubble, title, text, action), and each page passes its own words. An unknown dashboard URL and a page that calls `notFound()` show the 404 inside the shell; a page that fails shows the 500 inside the shell, and "Try again" fetches it again. A page shows the 403 itself, because it knows the role. When the shell itself can't load (the API is down), the same 500 card shows centred on cream, without the shell (owner, 2026-12-02). Loading skeletons are built with each page, since a skeleton copies its page's shape. All of them are on `/dev/components`.

**In code** (step 4.5): the sign-in banners are `AuthBanner` in `apps/web/src/components/auth/`, one per login state, plus "staff only" (`DASHBOARD_STAFF_ONLY`, danger with the lock, "This dashboard is for teachers and assistants"). A paused academy and a removed membership are found right after sign-in through `GET /me`, then shown as their banner. `USE_DASHBOARD` happens only on a teacher site, so its banner is built with the sites app's sign-in.

## 7. Language, direction, numbers

- next-intl with `ar` (default) and `en`. `<html lang dir>` comes from the locale. The language switch is in the top bar and on sign-in pages, and the choice is remembered.
- **Logical CSS only:** `inline-start/end`, `margin-inline`, `padding-inline`, never `left/right`. The screens already work this way.
- **Digits:** Arabic shows Arabic-Indic digits (٠–٩), as in the screens; English shows 0–9. Numbers, dates and times go through the locale formatter, never hand-written.
- **Always left-to-right inside Arabic text:** emails, phone numbers, access codes, URLs and domains.
- Copy is formal, plain Arabic; every string is a message key, never hard-coded. UI wording is checked with the `humanizer` plugin.

## 8. Motion

Motion explains a change; it is never decoration in the dashboard. Allowed:

- hover lift on buttons;
- menu and toast entry (fade + small scale);
- the drawer slide and the side collapse;
- skeleton pulse;
- the sign-in art (float, swoosh) on auth pages only.

Every animation stops under `prefers-reduced-motion`. Motion work and reviews use Emil's skills (`emil-design-eng`, `animate`, `review-animations`).

## 9. Accessibility floor (NFR-05)

- Touch targets at least 44×44px (the screens' 40px row icons sit in rows that give the 44px).
- Visible focus everywhere: 3px `--blue` outline, 3px offset (sun on the ink side nav).
- Contrast at least 4.5:1 for text. `--ink-3` only for hints; white text only on `--coral-strong` or `--ink`, never plain coral.
- A skip link to the main content; one `h1` per page (the top-bar title).
- Menus and dialogs: arrow keys, Home/End, Escape closes and returns focus to the trigger.
- Counts and status dots have a text equivalent for screen readers.
- Nothing is shown by colour alone: chips carry a word, errors carry an icon and text.

## 10. How a page is checked

1. Side by side with its screen at 375, 768, 1024, 1280 and 1440px, in Arabic and English.
2. All states from section 6, using real API responses on the Docker stack through the dev gateway (`dashboard.localhost:8080`).
3. Unit and integration tests pass (rule 4); a browser test for the page's main flow.
4. An `impeccable` audit with no critical findings.

## 11. Which design skill leads

| Job | Skill |
|---|---|
| Building a dashboard page | `frontend-ui-engineering`, following this file |
| Review, audit, polish of any page | `impeccable` (`critique`, `audit`, `polish`) |
| Motion | Emil's skills |
| Palette, contrast and UX checks | `ui-ux-pro-max` |
| Marketing-style teacher sites (al-awal, later) | `design-taste-frontend` with `impeccable` |

This file outranks every skill. A skill's suggestion that changes a token, font or layout here needs the owner's approval first.

## 12. Teacher sites (`apps/sites`)

Written at step 11.2.3a (2026-12-09). Every teacher-site and student-area page in `apps/sites` follows this section ([ADR-018](adr/018-one-sites-app-with-templates.md)).

### 12.1 Templates and branding

- **One app for every academy** (`apps/sites`, port 3001 behind Nginx). The academy comes only from the `Host` header (`<slug>.<root>` or a custom domain in `tenant_domains`), loaded on the server through `GET /api/public/settings`. Unknown hosts and unknown academies return HTTP 404.
- **Template registry (`src/templates/registry.ts`):**
  - `classic` (default): a clean, generic public site rendered solely from `GET /api/public/settings` (academy name, logo, hero title/subtitle/image, About and How It Works HTML, contact, social links). Any unknown `site.template` id falls back to `classic`.
  - `al-awal`: bespoke template built from `screens/al-awal/` and its `PLAN.md` (Round 2: `index.html`, `about.html`, `how-it-works.html`), with no public course-catalog API calls (FR-T10: informational content only).
- **Student area (`/learn/...` and auth/onboarding):** built once for every academy and shared across all templates, branded with the academy's colours, logo, favicon and name from `GET /api/public/settings`.

### 12.2 Tokens (unified Round 2 set)

Owner decision (2026-12-09): both the public pages and the student area share the Round-2 token set from `screens/al-awal/shared/tw-public.js` (unifying the older Round-1 student tokens).

| Token | Default (`al-awal`) | Overridden by academy settings? | Use |
|---|---|---|---|
| `--site-primary` | `#0D3B46` | `branding.primaryColor` | Primary buttons, board ground, active accents, text selection |
| `--site-primary-hover` | `#00252D` | Derived (darkened 25% toward black) | Primary hover |
| `--site-board-deep` | `#07262E` | Derived (darkened 45% toward black) | Deep chalkboard panels |
| `--site-board-border` | `#195361` | Derived (lightened 12% toward white) | Chalkboard dividers and borders |
| `--site-on-primary` | `#FFFFFF` | Computed (`#FFFFFF` or `#1B1C1A` for ≥ 4.5:1 AA) | Text on primary surfaces |
| `--site-accent` | `#D97706` | `branding.secondaryColor` | Secondary CTAs, focus ring, highlights |
| `--site-accent-strong` | `#B45309` | Derived (darkened 18% toward black) | Accent hover |
| `--site-on-accent` | `#1B1C1A` | Computed (`#1B1C1A` or `#FFFFFF` for ≥ 4.5:1 AA) | Text on accent buttons (never white on `#D97706`: 3.2:1 fails AA) |
| `--site-accent-text` | `#92400E` | Fixed | Inline accent text on light surfaces |
| `--site-accent-on-board` | `#FDBA74` | Fixed | Accent text/strokes on dark chalkboard panels |
| `--site-bg` | `#FAF8F5` | Fixed | Page ground (warm cream) |
| `--site-surface` | `#FFFFFF` | Fixed | Cards, panels, inputs |
| `--site-surface-low` | `#F5F3F0` | Fixed | Subtle bands and secondary containers |
| `--site-surface-high` | `#EAE8E5` | Fixed | Active fills, borders, skeleton ground |
| `--site-border` | `#C1C8CA` | Fixed | Card and divider hairlines |
| `--site-control-border` | `#71787B` | Fixed | Input and control outlines |
| `--site-text` | `#1B1C1A` | Fixed | Body and headings |
| `--site-text-muted` | `#41484A` | Fixed | Secondary copy |
| `--site-success` | `#1B7F4B` | Fixed | Positive status |
| `--site-warning-text` / `--site-warning-bg` | `#92400E` / `#FFF4D6` | Fixed | Warning banners and chips |
| `--site-error` / `--site-error-bg` | `#BA1A1A` / `#FFDAD6` | Fixed | Error borders, text and banners |

**Radii:** `--r-sm: 4px`, `--r-md: 8px`, `--r-lg: 12px`, `--r-xl: 16px`, `--r-full: 9999px`.
**Spacing scale:** `4, 8, 16, 24, 40 px`.
**Motion:** state change `150ms ease-out`, surface enter `240ms cubic-bezier(0.2, 0, 0, 1)`, surface exit `150ms cubic-bezier(0.3, 0, 1, 1)`. Under `prefers-reduced-motion: reduce`, decorative animations stop and drawings render complete; the video watermark switches to stepped jumps (`steps(1, end)`), because it is a deterrence feature (FR-C05).

### 12.3 Typography, language and icons

- **Fonts** (loaded via `next/font/google`, served by `apps/sites`):
  - `--f-display`: **Alexandria** (500, 600, 700) — display, h1, h2, h3
  - `--f-body`: **Noto Sans Arabic** (400, 500, 600, 700) — body (16px / 28px), small (15px / 25px), label (14px / 20px), caption (13px / 20px)
  - `--f-code`: **JetBrains Mono** (400, 500, 600) — access codes, formulas, timers (always LTR)
- **Language & direction:** `next-intl` with `ar` (default, RTL, `ar-u-nu-arab` Arabic-Indic digits) and `en` (LTR, 0–9 digits), stored in `NEXT_LOCALE` cookie (same rules as §7). Logical CSS only (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`).
- **Icons:** `lucide-react` (no runtime Material Symbols CDN font request, so icons never flash ligature text and CSP stays strict).

### 12.4 Screen differences from `screens/al-awal/`

- **No guardian consent (ADR-017):** omit the under-18 checkbox and guardian fields from registration, the `#guardian` box on How It Works, the `#consent` state in Course and Profile, and all guardian-consent login states.
- **No public course catalog (FR-T10):** public pages never query `GET /courses` or expose database courses; signed-in students see only their own enrolled courses under `/learn`.
- **No sample-only review bars (`.demo`):** real API states drive every banner, empty state and blocked screen.
- **Dark mode:** light mode only in MVP (matches `apps/web` and `PLAN.md` S4).

### 12.5 Routes and their screens (`apps/sites`)

| Step(s) | Page | Screen | Route |
|---|---|---|---|
| 11.2.3b | Home (landing) | `screens/al-awal/index.html` (or `classic`) | `/` |
| 11.2.3b | About | `screens/al-awal/about.html` (or `classic`) | `/about` |
| 11.2.3b | How it works | `screens/al-awal/how-it-works.html` (or `classic`) | `/how-it-works` |
| 10.5, 11.2.3b | Privacy policy & Terms | Shared legal layout (`docs/legal/`) | `/privacy`, `/terms` |
| 4.5, 10R.3 | Student sign-in, forgot/reset/change password | `screens/al-awal/login.html` | `/login`, `/forgot-password`, `/reset-password`, `/change-password` |
| 6.4 (student) | Accept student invitation | `screens/al-awal/login.html` (`#join`) | `/join` |
| 6.6b (student) | Register with access code | `screens/al-awal/login.html` (`#code`) | `/redeem` |
| 5.5 | Blocked screens (device limit, other session, suspended, paused) | `screens/al-awal/login.html` (blocked) | `/blocked` |
| 4.9b, 9.3, 9.6b | Student home, announcements, notifications | Student shell + `course.html` header/bottom bar | `/learn`, `/learn/announcements`, `/learn/notifications` |
| 7.7–7.9, 9.7b | Course tree, video + watermark, PDF viewer, lesson Q&A | `screens/al-awal/course.html` | `/learn/courses/[courseId]/[[...itemId]]` |
| 8.9, 8.11 | Exam list, intro, taking, results & review | `screens/al-awal/quiz.html` | `/learn/exams`, `/learn/exams/[quizId]`, `/learn/results` |
| 5.10b, 6.6b | Profile, devices, redeem code, grades, password | `screens/al-awal/profile.html` | `/learn/profile` |
| 9.8b | Support requests (guest & signed-in) | `screens/al-awal/support.html` | `/support`, `/learn/support` |
| 11.2.3a | Unknown site / 404 / 500 error | Shared state card | `not-found`, `error` |

## 13. Pages and their screens

Routes as built in step 3.5 (no `/manage` prefix, ADR-015); each page fills its route in its own step.

| Step(s) | Page | Screen | Route |
|---|---|---|---|
| 4.5, 10R.3, 10S.8 | Staff sign-in, every refusal, first sign-in password change | `login.html` | `/login` |
| 4.5 | Forgot and reset password | `forgot-password.html` | `/forgot-password`, `/reset-password` |
| 4.9b, 10S.8 | Shell: side nav, top bar, person menu | all pages (`dash.js`, `dash.css`) | layout |
| 9.9b | Overview | `analytics.html` | `/` |
| 6.2, 7.5 | Courses; course content tree | `courses.html` | `/courses`, `/courses/[id]` |
| 7.3 | File and video upload | `courses.html` (drop zone, upload rows) | inside `/courses/[id]` |
| 7.6 (staff) | File and video review before publishing | `file-review.html`, `video-review.html` | `/courses/[id]/items/[itemId]` |
| 8.2, 8.4, 8.11 | Quizzes, builder, question banks, live results | `quizzes.html` | `/quizzes`, `/quizzes/[id]`, `/quizzes/banks` |
| 5.8b, 9.8b | Device, sign-out and support requests | `requests.html` | `/requests` |
| 9.7b | Students' questions | `questions.html` | `/questions` |
| 9.6b | Announcements | `announcements.html` | `/announcements` |
| 6.8b, 6.10b, 6.4, 10R.6 | Accounts: students, staff (assistants), invitations, codes | `accounts.html` | `/accounts` (tabs) |
| 6.8b | One student | `student.html` | `/students/[id]` |
| 10R.4 | Create a student | `create-student.html` | `/students/new` |
| 6.6 (staff) | One code batch | `code-batch.html` | `/codes/[id]` |
| 9.3, 9.10b | Notifications and activity log | `notifications.html` (+ the bell) | `/notifications` |
| 7.12 | Profile and academy settings (identity, logo, colours, home and about pages, contact) | `profile.html` | `/profile` |
| 3.7 | Not found, not allowed, server error | `error.html` | `not-found`, `error` |
| 11.2 | How the dashboard works | `guide.html` | `/guide` |

**Screen fixes needed when the page is built:**

- `requests.html` (fixed in 5.8b): the "tip" box on general messages is sample help text with no data behind it, so it is left out. Times are the locale formatter's relative time ("قبل ساعتين", where the screen writes "منذ ساعتين"), §7. On phones the arrow between the two devices points down in Arabic too (the screen's RTL rule kept it pointing sideways). When the student is under their device limit, approving revokes nothing, so only the new device shows, with its own line ("the student is under the limit"). A sign-out lists every open session it ends (approving ends them all, 5.7). The conflict banner names the real decider and time and replaces the outcome line. The filter is a dropdown menu with radio items, and the Open/Handled/All switch is a toggle group (`components/ui/segmented.tsx`).
- `accounts.html` Invitations tab (built in 6.4): the form's under-18 guardian line is left out (ADR-017, no guardian consent); in its place a line says where the link opens (the academy site for a student, this dashboard for an assistant). The role switch shows Assistant only to the teacher. "Waiting" says when the link ends ("ends in 3 days"); invitations last 72 hours. Cancelled invitations get their own "Cancelled" chip, which the screen does not show. The table scroller is `position: relative` like `.tbl-wrap`, so its hidden header label cannot widen the page.
- `/join` on the dashboard (6.4) has no screen of its own: the owner chose the sign-in page's frame (`login.html`): the same card, art panel, fields and buttons, with "Join <academy>" as the heading, the invited email read-only, and the forgot-password states' big icon for links that cannot be used.
- `courses.html` (built in 6.2): the course name needs 3 letters, as the screen says (the API takes 1). Deleting asks first in an alert dialog with the solid danger button (`.btn-danger.solid`, Button `danger`); the screen deletes straight from the menu. The card's "Edited" line is a day-and-month date ("Edited Dec 3"), where the screen writes "today" and "yesterday" from its sample data. The form and the delete confirm use `components/ui/dialog.tsx`.
- `courses.html` view 2, the tree editor (built in 7.5): deleting an item does not ask first, as on the screen, because Deleted items can restore it; the toast says where it went. The course numbers hide while the course is empty, as on the screen. A Deleted items row says when it was deleted, without "with N items inside" (the API does not count them). A quiz link's line shows the quiz's name; the screen's "10 questions · 15 min" shows only in the "Quiz link" picker. File sizes come from the locale formatter ("2.4 MB", "٢٫٤ م.ب"; kilobytes and gigabytes spelled out by it). Video rows show no length yet: nothing records it. The grip also moves its item with ↑ and ↓ from the keyboard (§5 asks for keyboard reordering), and "Move to…" opens a dialog listing the places the item fits. Video and file in "Add" and the upload drop zone came with 7.3.
- `courses.html` uploads (built in 7.3; review links and "Replace file" added with `file-review.html` & `video-review.html` on 2026-12-05): sizes count in 1024s, as the upload limits do and as Windows shows them. On phones the row's "Uploading 64%" chip hides, because the bar shows the progress and the title needs the room; "Upload failed" stays. "Cancel upload" also shows on a failed upload, so it can be removed from the tree. "Replace the file" uploads a matching replacement via `sendFile` and patches `PATCH /content-items/:id` in place; "Open/Watch and check before publishing" opens `/courses/[id]/items/[itemId]`.
- `file-review.html` and `video-review.html` (built 2026-12-05 at `/courses/[id]/items/[itemId]`): `GET /courses/:id/tree` gained `asset.uploadedAt` and `asset.uploadedBy` for the "The file" facts card. PDFs render client-side with `pdfjs-dist` (worker at `/pdf.worker.min.mjs`, real page thumbnails, page jump input accepting Arabic-Indic digits, zoom 50–200%, `ResizeObserver` fit, and new-tab fallback), images render inline with live dimensions, and DOCX/PPTX show the download-only card with locked `Downloadable` policy. Videos play via native `<video>` inside the custom player chrome with moving student watermark (`GET /content-items/:id/access`), speed `1×–2×`, RTL/LTR seek slider, and 5 quick-jump timestamps across the duration. Both gate publishing on the checklist (4 items for files, 5 for videos) and support in-place "Replace the file".

- `profile.html` (built in 7.12): a session shows browser, system and when it was last used, not a city (nothing records one). The first-sign-in "Change your password to continue" banner stays on the sign-in page (4.5), where that change already happens. "Your website" comes from the academy's slug, or its primary own domain, and opens it. The Notifications section waits for push and live updates (9.3, 9.4; `docs/12-ui-later.md`). The About pages are plain text (owner's pick): blank lines, numbered and "-" lines become paragraphs and lists, so the line under the title says that instead of "Bold, lists and links are kept". The contact part also has the phone number, which the API keeps and the screen leaves out. The profile card shows the role and the academy name, without "since Aug 2025".
- `quizzes.html` "Question banks" (built in 8.2): "Add an image" is left out until an endpoint gives the image's URL (`docs/12-ui-later.md`). Banks cannot be renamed or deleted yet (the API can; owner's pick). "New bank" opens a dialog (name, and Global or one course) where the screen only toasts. Deleting a question asks first. True or false choices are written in the dashboard's language when the question is made. The type chip reads "One answer" where the editor says "One correct answer", as on the screen. A bank's heading counts all its questions, whatever the filter. On phones a question's three buttons sit on their own row under its chips, and Marks and Difficulty stack, so nothing is squeezed or cut off at 375px.
- `quizzes.html` quiz list and builder (built in 8.4; the Attempts column, "N taking it now" and "Attempts and results" came with 8.11). The builder has a "Name and course" panel the screen does not show; the course cannot change after the first save. "Add from a bank" opens a picker dialog of this course's and the global banks, where the screen jumps to the banks view. "Write a new question", Unpublish and reordering the hand-picked questions are left out (owner's pick). "Release grades now" runs without a confirm, as on the screen. The "Open now" dot pulses. Times are in the browser's time zone. "Opens" and "Closes" stack while the settings sit beside the builder (wider than 1150px), because two date-and-time fields side by side cut off the time there; they sit side by side when the settings go full width, and stack again below 760px as on the screen. The builder's question count leaves out questions removed from their bank (attempts skip them); the list still counts them, since it has no question details.
- `notifications.html` inbox and the bell (built in 9.3; Sections tabs and Activity log built in 9.10b): the notes are the ones the API sends staff (device, sign-out and general requests, lesson questions, a closed quiz whose grades wait). Titles say "Device change request from Youssef" instead of "Youssef asks to change his device", since Arabic verbs need the student's gender, which nothing records. A general request has no icon in the screen; it takes the Requests nav icon on the plain tint. Guardian consent (ADR-017) and platform notices are not sent. New notes appear at the top with the screen's ring and arrival motion (none with reduced motion). The Activity log tab (teacher only; assistants see the blue info note instead) starts with blank From / To dates so all newest entries show at once, with a "Clear dates" action once a date is picked (owner decision, 2026-12-05); the Who and About filters run server-side through `GET /audit-logs` (`actorUserId` and `category`), and expandable rows display email, target, recorded metadata, IP, and parsed browser/OS.
- `announcements.html` (built in 9.6b, staff side): "One course" lists published and draft courses (archived left out), placing courses with students first and disabling courses with 0 students ("Draft · no students yet" or "No students yet"); "The whole academy" stays selectable even at 0 active students so a new academy can post its first announcement. The live phone preview shows the academy's real logo (falling back to the Itqan mark) and name, truncating the message at 120 characters exactly as `POST /announcements` does. The sent history filters server-side (`scope=all|academy|course`) and shows real reach counts from audit metadata and teacher/assistant avatars from the author's tenant membership.
- `questions.html` (built in 9.7b, staff side): editing your own staff reply opens an inline edit form with Save / Cancel right inside the reply (`PATCH /comments/:id`) instead of removing the reply into the bottom composer, so cancelling never loses it (owner decision, 2026-12-05). The hidden banner names the staff member from the latest `comment.hide` audit log entry, falling back cleanly to "Hidden <time>" if none exists. Replying creates an in-app + SSE `lesson_reply` notification for the student, matching the "The student is notified." hint. Deleting a question soft-deletes its replies in the same transaction. The side nav's live Questions badge (`GET /comments/open-count`) and the open `/questions` inbox refresh automatically on `lesson_question` SSE events.
- `analytics.html` (built in 9.9b): the Quiz participation dot chart scales cleanly per academy (`1, 2, 5, 10, 25, 50, 100…` attempts per dot so the tallest column stays ≤ 9 dots, matching 25 for 100–225 attempts) and updates its legend to match, with each column linking directly to `/quizzes/[id]/results` (owner decision, 2026-12-05). Open requests on the overview show up to 4 `device_change` / `sign_out_other` requests with inline Approve / Reject (keeping decided rows visible with their outcome chip); if only general messages are open, the empty panel still links to `/requests`. Course last-edit dates use the locale day-and-month formatter, matching `/courses`.
- `create-student.html` (built in 10R.4 UI): section 2 ("Age and guardian"), the summary's age line, and the created view's guardian banner are omitted per ADR-017 (no guardian consent), so the form has 3 numbered sections (Student details, First password, Courses to open). Full name takes 2+ characters to match `StudentCreateSchema`. Conflict banners cover `USE_INVITATION` (linking to `/accounts?tab=invites`), `MEMBERSHIP_ALREADY_EXISTS` (linking to `/accounts`), and `EMAIL_NOT_AVAILABLE` (ADR-016). The password input wrapper uses `dir="ltr"` so the eye toggle sits cleanly on the physical right side without overlapping LTR password text in Arabic. The success view shows one-time copyable email, password, and the academy's site address, linking directly to `/students/[membershipId]`.
- `quizzes.html` "Attempts and results" (built in 8.11): "Move the attempt to another device" lists the student's other active devices and is hidden when there is none; the screen's toast ("continues on the device they open next") does not match the API, which needs the device (owner's pick). The release panel also has "Release grades now" while the quiz waits for the teacher, and "Open the review now" shows only while the review is closed and shows more than the grade. Help gives 5 or 10 minutes, as on the screen. When a quiz allows several attempts, a row says which attempt it is. The numbers refresh every 15 seconds while the quiz is open. The attempts table keeps the screen's 760px scroll width on phones; the list's grows to 900px for the Attempts column.
- `student.html`: remove the guardian-consent alert, panel and "Waiting for guardian" state (ADR-017).
- `accounts.html` Staff tab (built in 6.10b): "Remove" asks first in a confirm dialog (owner decision, 2026-12-03); the screen removes at once. The academy's teachers come from the API, so a second teacher shows too. The add dialog follows the API's limits (a name of 2 letters or more; the screen asked for 3), and an email that already has an account offers "Invite them instead".
- `accounts.html` Students tab and `student.html` (built in 6.8b): the guardian column, the guardian panel and the "Under 18" filter and chip are left out (ADR-017). "Needs attention" means an open device change request. The table has 4 columns, so its scroll width is 520px (the screen's 600px was for 5). Step 6.8c added the course progress bars and number, the History panel (teacher and assistants), the quiz results with the rescue buttons and the code a student joined with (linked to `/codes/[batchId]` in step 6.6 staff side). "Send the link again" for an unconfirmed email waits for the sites app. The numbers panel shows 4 numbers, 2 columns below 760px; "Term 1 progress" is "Course progress", over all active courses, since a student can be in several. The "Full activity log" link and the header's "joined with an access code from …" line are left out: the course line already names the code. "Move to another device" opens a menu of the student's other active devices and is hidden when there is none. "Devices belong to the student, the same in every academy" is left out: a student is in one academy (10S). "Add a course" opens a menu of the academy's courses that are not archived and not active for the student; the screen only shows a toast.
- `accounts.html` Access codes tab and `code-batch.html` (built in 6.6 staff side): teacher-only "Generate codes" panel accepts non-archived courses, counts 1–500 (including Arabic-Indic digits), and an optional batch name, immediately downloading a UTF-8 BOM CSV once on 201. Revoking unused codes from either the batches table or `/codes/[id]` confirms via the 3-point dialog (`AlertDialog`) that unused codes stop working while redeemed students keep their course. `/codes/[id]` loads `GET /code-batches/:id/codes` (extended with `batch` summary, `totalFiltered`, `redeemedBy.membershipId`, and `?q=` search across serial numbers including Arabic-Indic digits, 4-char prefixes, and student name/email), displays the 4-stat summary with 3-segment proportional bar, contextual CSV/assistant/revoked notices, status tabs, search, phone cards below 560px, and links redeemed students to `/students/[membershipId]`. Assistants see batches and per-code status read-only with no Generate or Revoke actions.
- `guide.html` (built in 11.2 part 1, `/guide`): drops the guardian-consent rule box, "Waiting for guardian" preview row, and "record guardian consent" closing bullet per ADR-017 (replacing step 4's bottom preview row with an active student who joined by code), updates step 6's exam rescue bullet to match the 8.11 API ("move the attempt to another approved device"), uses the signed-in academy's real name and logo/mark in step 1's mini preview, and hides teacher-only action links (`/profile#academy`, `/accounts?tab=staff`, `/notifications?tab=log`) when viewed by an assistant.
- The side nav's sub-label becomes "لوحة إتقان" / "Itqan dashboard" (10S.8).
- The academy name "الفيزياء مع أ. كريم" and every figure are sample content.
- `error.html` (fixed in 3.7): the 404 help no longer points to the search (not built), and the 403 says "the academy's teacher" instead of a name (`GET /me` doesn't give an assistant the teacher's name). Its `.err-copy > p` rule (ink-2, 46ch, 10px above) never matches the nested `<p>`, so the page follows what the screen renders: ink text at the body's line height.
- `login.html` and `forgot-password.html` (fixed in 4.5): the reset card's lead drops "For karim@example.com" (the link's token does not tell the page the email). The "too many tries" wait uses the right plural ("1 second", "٣ ثوانٍ"). The ≤920px bottom padding is 40px, not 90px: the 90px only cleared the preview bar. The reset steps (new password, link expired, done) live at `/reset-password`, apart from `/forgot-password` (§13). The scene's `.k`, `.kt` and `.kf` rules are CSS, so they override the shapes' own stroke attributes; the app does the same, so the drawing matches what the screen renders. "Letters and numbers" ticks as a hint only, as on the screen; only the length blocks the form.

**No screen yet (stop before building):** the whole Admin Dashboard: tenant list and create, with audience label and template (6.11b, 10S.7, 10S.17); pause, suspend, delete (6.12b); tenant staff (10R.5); tenant domains (10S.10); student support (10S.16). Its screens are designed later, before 11.2 part (2) (owner, 2026-12-02).
