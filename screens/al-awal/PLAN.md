# الأول في الرياضيات: site screens plan

Source of truth for the look: `screens/stitch_itqan_platform_design_system (3)/` (the design the client chose).
Earlier pitch concepts stay in `screens/al-awal-fil-riyadiyat/` as an archive; their content decisions (audience,
stages, sample prices, WhatsApp + code flow) carry over from `screens/al-awal-fil-riyadiyat/DECISIONS.md`.

These are design screens (plain HTML), not app code: allowed under CLAUDE.md rule 6 ("design exploration in screens/").

## Decisions (settled with the owner, 2026-11-29)

| # | Decision |
|---|---|
| S1 | **Colours come from the rendered Stitch page** (`code.html` / `screen.png`): petrol teal `#0D3B46`, amber `#D97706`, cream `#FAF8F5`. From `DESIGN.md` we keep the type scale, spacing, radii, component rules and the chalkboard/grid idea, mapped onto teal + amber. Violet is dropped. |
| S2 | **Audience: school stages, primary to Qudurat (Saudi Arabia / Gulf, still temporary).** Layout and visuals stay; every word is rewritten (Stitch's university content is replaced). |
| S3 | **Built with Tailwind from its CDN**, like Stitch, with one shared config for all pages. The 3D hero (Three.js) stays on the landing only, with a still fallback. Needs internet to render. |
| S4 | **Arabic, light mode only** for this round. Markup stays ready for an English and dark pass after all pages are approved. |
| S5 | **Folder `screens/al-awal/`**: one HTML file per page, `shared/` for config/CSS/JS, `assets/` for images. `tasks/plan.md` (the LMS plan) is not touched. |
| S6 | **Login page states:** login, register with an access code, accept an invitation link (with guardian details under 18), forgot password, and the error screens (wrong password, device limit, session on another device). |
| S7 | **Public pages:** header keeps Stitch's pair "تفعيل بالكود" + "دخول"; the hero's main button is **WhatsApp subscribe** (no online payment yet). |
| S8 | **Teacher:** Stitch's layout, a clearly sample name, the Stitch photo saved locally as a stand-in until the real name and photo arrive. |
| S9 | **Student area** (course, quiz, profile, support): the same top bar in a signed-in state; the course page adds a chapter sidebar; phones get a bottom bar. |

## Fixes over the Stitch source
- Phone menu (Stitch hides the nav with no menu button).
- Stat cards that overflow or wrap per character on phones.
- The closing banner's code button wrapping onto three lines.
- The broken header avatar.
- Claims we cannot back (accredited, published papers, university names) are removed; figures are marked sample.

## Pages, in review order

Each page is checked in the browser at 1440, 768 and 390 wide, then waits for the owner's review before the next starts.

| # | Page | File | Contents | Product truth from |
|---|---|---|---|---|
| 0 | Foundation | `shared/*` | Tailwind config + tokens, shared CSS (grid, motion, reduced motion), shared JS (phone menu, accordion), header and footer | — |
| 1 | Landing | `index.html` | Stitch landing rebuilt with our content; 3D hero; 4 stages; features; roadmap; teacher; FAQ; closing banner | PRD, DECISIONS 7–8 |
| 2 | About | `about.html` | Teacher story, teaching method, record, values | DECISIONS 6, 8 |
| 3 | How it works | `how-it-works.html` | WhatsApp → payment → code → first lesson; one device; guardian consent | docs/06-flows.md, 05-auth-devices.md |
| ✓ | **Checkpoint A** | | The public site is complete and consistent | |
| 4 | Login & create student | `login.html` | States from S6 | docs/05, 06, 12-ui-later.md (4.5, 5.5, 6.4, 6.6b) |
| 5 | Course | `course.html` | Chapter tree, video player with moving watermark, PDF viewer, Q&A under the lesson | docs/07 (7.7–7.9, 9.7) |
| 6 | Quiz | `quiz.html` | Countdown, autosave status, question navigator, submit, result (answers only after release) | docs (8.9, 8.11) |
| ✓ | **Checkpoint B** | | The learning flow is complete | |
| 7 | Profile | `profile.html` | Account details, the one registered device and change requests, marks, change password | docs (5.10b, 10R.3) |
| 8 | Support | `support.html` | New request form, my requests and their statuses | docs (9.8b) |
| ✓ | **Checkpoint C** | | All pages approved; then English + dark pass (S4) | |

## Risks
| Risk | Mitigation |
|---|---|
| Tailwind CDN / Three.js need internet | Accepted for screens (S3); the 3D hero has a still fallback |
| Sample content mistaken for real | Every figure, name and quote marked `data-assumed`; listed in each report |
| App screens have no Stitch reference | Built strictly from Stitch's tokens and components; anything new is called out at review |

## Progress
| Page | State | Notes |
|---|---|---|
| 0 Foundation | Built 2026-11-29 | `shared/tw-config.js` (Stitch tokens; Arabic headings untracked, taller line heights), `shared/site.css`, `shared/site.js` (phone menu, active nav, FAQ), `shared/hero3d.js` (Stitch's 3D board + WebGL fallback + reduced motion). |
| 1 Landing | Approved by the owner 2026-11-29 | Checked at 1440, 768, 375: no sideways scroll, no console errors, 3D board renders, phone menu works. Links to pages not built yet (about, how-it-works, login, support) open once those pages exist. Teacher photo: Stitch stand-in, cropped. All figures sample (`data-assumed`). |
| 2 About | Approved by the owner 2026-11-29 | Hero with a teacher card on the dark board; story as a derivation-style timeline (2012 → 2026, Stitch's tinted header band + right-hand bar); method on three chalkboards; record metrics + students-per-year chart; four promises; closing banner. Header and footer taken verbatim from index.html. Checked at 1440, 768, 375: no sideways scroll, no console errors. All names, years, figures sample. |
| 3 How it works | Approved by the owner 2026-11-29 | Hero with a sample activation code on the dark board (single use, whole stage, no expiry) and jump links; four step rows, each showing what the student sees (WhatsApp chat, the code, the sign-up form, the first chapter); `#stages` with the four stages, prices and contents (the landing's stage cards land here); `#device`: one device and one open session, the change-request steps and a diagram; `#guardian`: three consent steps (7-day email link) plus the paper form option; FAQ; closing banner. Flows follow docs/05 §2–6 and docs/06 §2, §3, §10. Checked at 1440, 768, 375: no sideways scroll, no console errors, nav "كيف تبدأ" active, `#stages` anchor lands under the header. Prices, lesson counts, reply hours and chat text are sample. |
| ✓ Checkpoint A | Passed 2026-11-29 | Public site: index, about, how-it-works share one header and footer. Remaining dead links until built: login.html, support.html. |
| 4 Login & create student | Approved by the owner 2026-11-29 | One page, 19 states switched by the URL hash, with a review bar at the top ("معاينة الحالات", screens only, not product UI). Sign-in (+ wrong password, `EMAIL_NOT_VERIFIED` with resend, `USE_STAFF_SIGN_IN`); register with code (`#code`: code auto-formats to XXXX-XXXX-XXXX, under-18 box swaps the terms checkbox for the guardian's name, relation and email per 10R.7; + `CODE_NOT_AVAILABLE`; then "confirm your email" since the account is pending); invitation `#join` (invited email locked, granted courses, register or accept with the account's password; + `INVITATION_NOT_AVAILABLE`); forgot / sent / reset password; blocked screens `DEVICE_LIMIT` and `SESSION_ON_OTHER_DEVICE` with password re-check request forms and their "request received" states (+ `REQUEST_ALREADY_OPEN`), `USER_SUSPENDED`/`NO_ACCESS`, `TENANT_PAUSED`. Split screen (owner change 2026-11-29): form on one half, a full-height dark board on the other half with a big heading per state group (sign-in, code, blocked); the board stays in view on long forms and is hidden below 1024px so phones and tablets see the form first. Dark board changes with the state group. Shared CSS: `[hidden]` now always wins over display classes; select arrow on the left in RTL. Checked all states at 375, plus 768 and 1440: no sideways scroll, no console errors; forms validate before moving on. `GUARDIAN_CONSENT_REQUIRED` ("ask my guardian") is shown in the student area (course page), not here. |
| 5 Course | Approved by the owner 2026-11-29 | First student-area page (S9): app header (logo, دروسي / الاختبارات / الدعم, bell, avatar to profile) and a phone bottom bar, both marked `<!-- APP HEADER -->` / `<!-- BOTTOM BAR -->` for the next student pages; no marketing footer. Sticky chapter tree (unit → chapter → lesson → items, done ticks, counts, chapter quiz link) with course progress and resume point; on phones it opens as a full-screen drawer from «فهرس الدروس». `#video`: player stand-in on the dark board (formulas + curve), moving name+email watermark (FR-C05; under reduced motion it jumps instead of gliding), resume chip, play/pause, seek, −10 s, speed, 720p; mark complete; previous/next; attachments (view-only PDF, downloadable PPTX). `#pdf`: view-only viewer (page, zoom, «للعرض فقط», no download button). Lesson Q&A with staff replies threaded under questions, own question with edit/delete and «بانتظار الرد». `#consent`: a minor without guardian consent sees no tree, content or Q&A (403 `GUARDIAN_CONSENT_REQUIRED`), only the consent status, resend to a guardian email, and the paper-form option. Review bar on top (screens only). Checked at 375, 768, 1024, 1440: no sideways scroll, no console errors. Course name, lessons, progress, people and questions are sample. |
| 6 Quiz | Approved by the owner 2026-11-29 | Same app header and bottom bar (copied from course.html). 10 states on the review bar: quiz list (open / upcoming `QUIZ_NOT_OPEN` / finished: score, score hidden until release, missed); before start (rules: timer keeps running, autosave, device-bound attempt FR-X10, free navigation; facts board: questions, duration, attempt 1 of 2, pass mark, closing time, release rule); exam (sticky bar with countdown and autosave status, three sample question types: single with a graph, multiple «اختر كل ما ينطبق», true/false; flag for review; question grid with answered/unanswered/flagged; on phones the student nav hides and a fixed prev / grid / next bar takes its place); last 5 minutes (timer turns red, warning); save failed; submit confirmation (answered, blank, flagged counts); result (score ring, pass, answers held until `review_release_at`, second attempt); result later (`grade_release` on close); review after release (chosen vs correct, explanation, no partial marks in multiple choice); started on another device (`ATTEMPT_DEVICE_MISMATCH`, ask the teacher to move it). Checked at 375, 768, 1024, 1440: no sideways scroll, no console errors. Quiz names, questions, scores and dates are sample. |
| ✓ Checkpoint B | Passed 2026-11-29 | The learning flow: login → course → quiz. |
| 7 Profile | Approved by the owner 2026-11-29 | Same app header and bottom bar. One page with a section nav (sticky side list on desktop, sticky chips on phones, follows the scroll): account card on the dark board (name, verified email, stage, member since, lessons done, average; name and email changed by the teacher only); subscriptions (lifetime, progress) + add a code (`/codes/redeem`, auto-formats; ok / `CODE_NOT_AVAILABLE` / `ALREADY_ENROLLED`); my device (1 of 1, this device; a pending device after a change request, from `/me/devices`); marks table (score + pass, "after close" when not released, link to review); change password (8+, ends other sessions); guardian consent (given, by whom, when, how; withdrawal goes through the teacher); sign out. Forced password change (`PASSWORD_CHANGE_REQUIRED`, teacher-created account): only the change form, no student nav. Checked at 375, 768, 1024, 1440: no sideways scroll, no console errors. All names, dates, marks and devices are sample. |
| 8 Support | Built 2026-11-29, waiting for owner review | Same app header and bottom bar. Help options on the dark board (WhatsApp with hours, FAQ, changed your device; compact rows on phones); new support request (quick starters, 2000-character counter, `POST /support-requests` general); my requests from `support_requests`: general, device change and sign-out requests in one list with their statuses (open, approved, rejected, closed), dates and what happened, filter «المفتوحة», status legend. No reply thread: the table has one message per request, so the page promises a status change and a notification, not a chat. States: list, after sending (the new request appears as open), empty, guest (from the public footer or a blocked login: no student nav, sign-in + WhatsApp, logo goes home). Checked at 375, 768, 1024, 1440: no sideways scroll, no console errors. All cross-page links and anchors across the 8 pages resolve. |
| ✓ Checkpoint C | Waiting for owner review of page 8 | All 8 pages built. Next, per S4: the English and dark pass. |

---

# Round 2: move the four public pages onto the new Stitch design (planned 2026-11-29)

**Scope:** `index.html`, `about.html`, `how-it-works.html`, `login.html`. Course, quiz, profile and support stay as approved.
**Sources:**
- `stitch_al_awwal_math_platform_design_system (3)/…/a1` (home), `a2` (about), `a3` (how it works).
- `design_system.md`, plus the logo files `logo_light`, `logo_dark` and `logo_mark`.
- `stitch_al_awwal_math_platform_design_system (4)/…/a4a_1` to `a4c` (login and the account screens).

**Teacher photos:** `landing_page_portrait.jpg.jpeg` is a real ID photo (978×1260, white background). `high_definition_academic_portrait_…png` is an AI-made portrait in front of a chalkboard (1024×1024, 1.5 MB).

## What the new design is

Same tokens as before: teal `#0D3B46`, amber `#D97706`, cream `#FAF8F5`, and the same three fonts.

What is new:
- **Simpler token names:** `accent`, `text`, `text-muted`, `board-deep`, and spacing `xs`…`xl`.
- **A real SVG logo:** a teal square with the numeral 1 drawn as a rising curve and an amber point.
- **A rule that amber buttons use dark text.** White on `#D97706` is 3.2:1, which fails AA. Our pages use white today.
- **Calmer pages:**
  - Home: SVG surface board, 4 course cards, teacher strip, 4 study tools, 4 steps, FAQ, full footer.
  - About: portrait hero, bio, qualifications timeline, 3 teaching principles on a dark band, teaching areas + goals + contact card.
  - How it works: two ways in (invitation link / code), a 7-step student path, the one-device rule + "before the quiz".
  - Login: one card. The dark board with a picture per state sits on the left, the form on the right, and a strip of the 6 account flows sits on top.

## Problems in the source we fix while porting

| Where | Problem | Fix |
|---|---|---|
| All public pages | No phone menu: the nav is hidden below `lg` with no button | Keep our phone menu sheet |
| Home, about | Teacher photo is a remote Google URL that does not load (0×0) | Local file in `assets/img/` |
| Home, about | Text in brackets: `[اسم المحاضر]`, `[السنة]`, `[contact@example.com]` | Sample text marked `data-assumed` |
| About, how | Each page has a different footer | Home's full footer on all three |
| Login (all) | Claims the design system itself forbids: "256-bit", "توثيق أكاديمي معتمد", "TOKENIZED MATH IDENTITY v4.8", "ADVANCED MATH PORTAL", "AL-AWWAL MATH LABS" | Removed; the board keeps the logo, one picture per state and true lines from the docs |
| Login | "Remember this device as trusted" checkbox; the device binds automatically (docs/05) | Removed |
| Login | Every email field shows `student@university.edu` | Neutral placeholder |
| Login on phones | The board comes first and pushes the form about 1000 px down | Board hidden below 1024 px, as in the approved split |
| Login | Its 6-flow strip is product UI in the source | It becomes our screens-only review bar ("معاينة الحالات") |
| Amber buttons | White text on amber, 3.2:1 | Dark text (`#1B1C1A`), per the new design system |

## Decisions (settled with the owner 2026-11-29)

| # | Decision |
|---|---|
| R1 | **University audience, as in the new screens:** a lecturer and four courses (calculus, linear algebra, differential equations, statistics). This replaces S2 on the four public pages. Stage prices and Qudurat content are dropped. |
| R2 | **Teacher photo:** the AI portrait (`high_definition_academic_portrait_…png`), on the owner's word that the teacher approved it. It is compressed for the web. The real ID photo stays as the fallback. |
| R3 | **Login:** the new card layout (board + form). The board hides below 1024 px so the form comes first. This replaces the 50/50 split from 2026-11-29. |
| R4 | **Home hero:** "تفعيل حسابك بالكود" is the main button and "كيف تعمل المنصة؟" the second, on the static SVG surface board. No 3D. WhatsApp moves to the footer and FAQ. `shared/hero3d.js` is no longer loaded. |
| R5 | **Student pages stay as they are** (owner: "let the others"), including their old logo icon and school-stage sample copy. Bringing them in line with R1 is a later, separate step. |

## Build order (one page, owner review, next page)

| # | Task | Files | Done when |
|---|---|---|---|
| T0 | Foundation v2. The new tokens go in their own file, `shared/tw-public.js`, loaded only by the public pages. (Planned as extra keys in `shared/tw-config.js`, but `surface`, `error` and the `rounded-*` sizes clash, so the files stay apart.) Add the logo files to `assets/img/`. Add the chosen teacher photo, resized and compressed. Build one shared public header and footer from a1, with our phone menu. | `shared/tw-config.js`, `assets/img/*`, scratchpad `assemble.py` | The student pages look the same as before (screenshot diff); the new header and footer render at 390 and 1440 |
| T1 | Home from a1 | `index.html` | Every a1 section is present with our content; checked at 375/768/1024/1440: no sideways scroll, no console errors, phone menu works, every link resolves |
| T2 | About from a2 | `about.html` | Same checks; no invented figures (the old students-per-year chart and stat cards go, per the design system's Never list) |
| T3 | How it works from a3 | `how-it-works.html` | Same checks; facts match docs: invitation 72 h single use (FR-E01), code XXXX-XXXX-XXXX, one device, attempt tied to its device |
| T4 | Login from a4a_1…a4c | `login.html` | All 19 approved states kept plus the new ones (too many tries, guardian consent pending after sign-up); every form validates; same checks at all widths |
| ✓ | **Checkpoint D** | | All four public pages approved; links from the student pages (support guest, profile) still land |

**Risks**
- The new layout is shorter than ours, so some approved content has no slot: stages with prices, the WhatsApp chat step, guardian consent on how-it-works, the closing banner. With R1 settled (university), these are dropped; anything else we drop is listed at each review.
- The 1.5 MB AI portrait PNG is too heavy for the hero. It is resized to about 800 px and compressed. No image converter is installed, so this uses Python Pillow, if present.

## Round 2 progress
| Task | State | Notes |
|---|---|---|
| T0 Foundation v2 | Built 2026-11-29 | `shared/tw-public.js` (the new Stitch tokens, unchanged). `shared/public.css`: icon glyph box, graph paper, the hero's draw-once curve, FAQ marker. `shared/site.js`: the public nav marks the current page with `data-pnav` and only sets `aria-current`, so the student pages' nav is untouched. Logos in `assets/img/logo-{light,dark,mark}.svg`. Lecturer photo `assets/img/lecturer-{640,1024}.jpg` (46 KB / 118 KB, from the 1.5 MB AI portrait, R2). Public header and footer live in `index.html` between `<!-- PUBLIC HEADER -->` and `<!-- PUBLIC FOOTER -->` for the next pages. The round-1 public pages are archived in `archive-v1/` (these files are not in git). Old links to `index.html#stages` now point to `#courses`. Checked: course, quiz, profile and support load with no errors and the same current-page styling. |
| T1 Home | Built 2026-11-29, waiting for owner review | Built from a1 with these sections: hero (code button + how it works, SVG surface board whose amber curve draws once on load), four courses, lecturer (photo, name, bio, link to about), study tools, four steps (one line each, link to how it works), FAQ (6 questions, native accordion, WhatsApp in the payment answer), footer (pages, account, WhatsApp + email). Changes from a1: phone menu, dark text on the amber button, no eyebrow over the lecturer heading, gradient formula split into two parts for phones, YouTube/Telegram icons and terms/privacy links dropped (no targets yet), +20 phone dropped. Checked at 375, 768, 1024, 1440: no sideways scroll, no console errors, every link and anchor across the 8 pages resolves. Name, bio, courses and email are sample. |
| T1 change 1 | Built 2026-11-29, waiting for owner review | The owner asked for a better small-text font and maths drawings that show real maths. The choices were made on `explore-type-math.html`, a comparison page for design only that nothing links to. Text roles now use **Noto Sans Arabic** instead of IBM Plex Sans Arabic, with label 14, small 15 and caption 13 (each 1px up), in `shared/tw-public.js`. Headings stay Alexandria. `shared/mathviz.js` draws everything from the formulas: the hero board is the surface z = x² − y² + sin(xy) as a shaded mesh with floor contours, the two saddle cross-sections and a gradient arrow; it rises once on load and turns by drag or arrow keys (phones still scroll on vertical swipes). Each course card shows its formula's idea and plays it while hovered or focused: Riemann rectangles closing in on ∫₀¹3x², the grid moved by A with v staying on its line (Av = 3v), a phase portrait of y″ + ω²y = 0 with a point travelling its orbit, and a Venn diagram that dims everything outside B. Under reduced motion every drawing rests complete. Checked at 375, 768, 1024, 1440: no sideways scroll, no console errors, all five drawings render. |
| T1 Home | Approved by the owner 2026-11-29 | Including change 1 (Noto Sans Arabic, computed maths drawings). |
| T2 About | Built 2026-11-29, waiting for owner review | Built from a2 with `assemble2.py` (index.html's head, public header and footer), so the about nav item is current and the new font and sizes apply. Sections: hero on graph paper (name, role, one line, buttons to the courses and to contact, the portrait inside Stitch's compass ring); bio beside a compass construction of an equilateral triangle and the perpendicular bisector, which replaces Stitch's notebook-and-ruler picture (the design system lists compass constructions, and a drawn desk is a picture, not geometry); qualifications as a timeline on the start edge with dots; teaching philosophy as three "theorems" on the teal band; teaching areas, platform goals, and a contact card (WhatsApp, email, support). Changes from a2: no eyebrow over the name; the +20 phone and the in-card sign-in button are dropped, so WhatsApp is the contact action; bracket placeholders replaced by sample text. The qualifications have no university names: the design system forbids invented ones, so two entries say the university comes from the lecturer's CV. Checked at 375, 768, 1024, 1440: no sideways scroll, no console errors, no tap target under 44px in the page body. Name, role, bio, years, degrees, teaching areas and email are sample. |
| T2 About | Approved by the owner 2026-11-29 | |
| T3 How it works | Built 2026-11-29, waiting for owner review | Built from a3 with `assemble2.py`. Sections: hero on graph paper (title, subtitle, and the student's path as a rising curve through the seven steps, mirrored so step 1 is on the right; it draws once on load, its points appearing in order); `#start` two ways in: an invitation link (72 h, single use, opens the courses and verifies the email, ask for a new one if it expired) and a code (XXXX-XXXX-XXXX, single use; buttons to register with a code and to subscribe on WhatsApp); `#steps` the seven steps in Stitch's two-column grid, each with a numbered dot and the real behaviour from the docs; three rules: `#device` one device and one session (link to the login page's device-change state), `#quiz` before the quiz (autosave, server timer, attempt tied to its device), and `#guardian` under 18 (a 7-day email link or the paper form, content opens after consent). The guardian box is an addition to a3, since the home FAQ and the sign-up form rely on it. The bullet glyphs in "before the quiz" became icons. Shared CSS: a draw-once rule (`[data-draw]`, `[data-draw-dot]`) in `shared/public.css`. Checked at 375, 768, 1024, 1440: no sideways scroll, no console errors, no tap target under 44px in the page body; the support page's link to `#device` still lands. |
| T3 How it works | Approved by the owner 2026-11-29 | |
| T4 Login | Built 2026-11-29, waiting for owner review | Generated by scratchpad `login2_gen.py` (head from index.html). Stitch folder (4) layout: one card with the form on the right and the dark board on the left (grid, logo, a picture per flow group, a true mono chip, a heading and three facts); the board stays in view on long forms and hides below 1024px, where a logo row leads home; small footer links (home, how it works, support). Stitch's six-flow strip became the screens-only review bar, now with seven groups and 25 states: sign-in (+ wrong password, `EMAIL_NOT_VERIFIED`, staff account, **too many tries**: 5 a minute, the button waits out a 60 s countdown), code (+ `CODE_NOT_AVAILABLE`), confirm email (resend rests 60 s; **expired verification link**), invitation (+ expired), password (two-step indicator), blocked (`DEVICE_LIMIT` and `SESSION_ON_OTHER_DEVICE` request forms now ask for email + password + message as `/device-requests` does, request received, open request, inactive, paused), and **guardian consent** (pending with resend form and the paper option, resent, the guardian's own page from the email link per `/guardian-consent/check` + `/confirm`, done, expired link). Board pictures are drawn for the subject: a padlock whose shackle is y = ax² + k, the code format, an envelope with a single-use seal, the registered device vs this browser, a shield. Removed from Stitch: the invented claims ("256-bit", "توثيق أكاديمي معتمد", "TOKENIZED MATH IDENTITY v4.8", "AL-AWWAL MATH LABS") and the "remember this device" checkbox. Wording moved to the university audience (lecturer, course). Checked all 25 states at 375, 768, 1024, 1440: one panel and one board each, no sideways scroll, no console errors; standalone links and controls are 44px or more (only links inside sentences are smaller). All cross-page links into login states resolve. Names, emails and courses are sample. |
| T4 Login | Approved by the owner 2026-11-29 | |
| ✓ Checkpoint D | Passed 2026-11-29 | The four public pages (home, about, how it works, login) are on the new Stitch design with the university content. All links between the eight pages resolve. Still open: the student pages keep the old logo icon and school-stage sample copy (R5), and the English + dark pass (S4). |
