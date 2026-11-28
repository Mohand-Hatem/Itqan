# الأول في الرياضيات: design decisions

Four landing-page concepts for one maths teacher. Settled decisions are listed here so they are not reopened.

## Settled

| # | Decision | Date |
|---|---|---|
| 1 | **Purpose.** A bespoke pitch for one teacher who is buying a tenant. We show them four different landing pages and they pick one. These are not candidates for the shared Itqan template. | 2026-11-28 |
| 2 | **Freedom.** Each concept can have its own layout, sections, visual world, colours, fonts and illustration style, as long as it serves the idea of a maths teacher. They are not tied to `screens/test` or `itqan.css`. | 2026-11-28 |
| 3 | **Format.** Plain HTML, CSS and JS with no build step, like the other `screens/` folders. One folder per concept: `concept-01` to `concept-04`. | 2026-11-28 |
| 4 | **Audience: mixed stages.** The teacher serves more than one school stage. Every concept needs a way to choose your stage (each concept can do it differently), and it has to speak to both students and parents. | 2026-11-28 |

| 5 | **Country: Saudi Arabia / Gulf (temporary).** We use this as a working assumption so the content looks real: Gulf stage names (ابتدائي، متوسط، ثانوي), formal Arabic copy, and Gulf exams such as قدرات and تحصيلي. It can change later. | 2026-11-28 |

| 6 | **How the teacher appears: different in each concept.** Across the four: a real photo (labelled placeholder), an illustrated character, and brand-led with no person. Copy stays gender-neutral (المعلّم/ـة) until we know the teacher. | 2026-11-28 |

| 7 | **Main action: subscribe via WhatsApp; the code comes second.** The same in all four concepts: pick your stage → see what's included → "اشترك عبر واتساب" (subscribe via WhatsApp). "عندي كود" (I have a code) and "دخول" (log in) always show in the navigation. No online payment. | 2026-11-28 |

| 8 | **Shared content, different presentation.** Every concept has the same core sections: hero, stage picker, what each stage includes, about the teacher, proof, how to subscribe, for parents, FAQ and footer. Optional extras: a sample lesson or equation moment, a top-students wall, an exam countdown, a schedule. All numbers, names and testimonials are labelled sample content. Right now the goal is the design. | 2026-11-28 |

| 9 | **The four worlds.** Each changes the page structure and the stage picker, not just the colours. | 2026-11-28 |

| Folder | World | Mood | Structure | Stage picker | Teacher |
|---|---|---|---|---|---|
| `concept-01` | دفتر المربعات, graph-paper notebook | Light, friendly | Notebook pages with margin notes; hero curve on a coordinate plane peaks at "الأول" | Points on the x-axis | Real photo (placeholder) |
| `concept-02` | المنصّة, the podium (رقم ١) | Dark, bold | Scoreboard: top-students wall first, counters | Leaderboard tabs | Real photo (placeholder) |
| `concept-03` | المسطرة والفرجار, ruler and compass | Light, premium, calm | Asymmetric magazine; compass constructions draw in | Numbered index | Brand-led, no person |
| `concept-04` | رحلة الأرقام, game map | Bright, playful | The page is a winding path from ابتدائي to ثانوي | The map itself | Illustrated character |

| 10 | **One brand name in all four: «الأول في الرياضيات»**, meaning "number one in maths". Every concept carries this name and expresses the idea of being number one in its own world. | 2026-11-28 |
| 11 | **Tools for every concept:** `impeccable` (direction and craft rules), `ui-ux-pro-max` (palette, font and UX checks), `design-taste-frontend` (build and its finish check), and Playwright MCP (screenshots at phone, tablet and desktop widths). | 2026-11-28 |

| 12 | **Each concept has its own logo.** Same name, drawn in each world's style (for example a ١ on the podium, the curve's peak in the notebook). The teacher picks the identity together with the design. | 2026-11-28 |
| 13 | **Arabic first with an English switch**, like the other `screens/` pages (RTL ↔ LTR, choice remembered). For now, equations use Arabic notation (س، ص، ٣) and are written so they can switch to x and y later. | 2026-11-28 |
| 14 | **One landing page per concept, no routing.** Each concept is a single `index.html` with no links to other pages. "عندي كود" (I have a code) and "دخول" (log in) jump to a section on the same page that holds the code-activation form and the login form, both with error and success states. The only outside links are WhatsApp and the photo licence credit. | 2026-11-28 |
| 15 | **Light and dark mode in every concept.** A sun/moon button in the bar; it follows the device setting on the first visit and then remembers the choice. Each concept designs its own dark version (concept-01: the notebook at night, navy paper and light-blue ink). | 2026-11-28 |
| 16 | **Works when opened from disk.** Double-clicking `index.html` must work: the language switch, theme, stage picker, forms and phone menu run from a plain script. The design kit's animations need a local server; without one the page still reads whole. | 2026-11-28 |
| 17 | **Maths shown, not just said.** Each concept carries real maths drawings that show the teacher's range and experience: worked solutions, graphs, geometry and growth charts, one per stage at least. | 2026-11-28 |
| 18 | **Concepts are standalone.** From concept-02 on, each concept has its own CSS and plain-script JS, with no shared kit modules, so it works fully from disk and doesn't inherit another concept's look. Concept-01 keeps the kit it was built on. `index.html` at this folder's root is the comparison page. | 2026-11-28 |
| 19 | **No empty screens: every section shows maths or the teacher's record.** Second pass on both concepts. 01 gains a formula-sheet section (six rules, each with its drawing), a marks-distribution chart, a compass construction, handwritten margin notes, and the notebook's red margin line and binder holes. 02 gains floodlights and confetti in the hero, a fixtures section (the week's tests as matches) with a trophy cabinet, yesterday's challenge stats, and a season-ticket drawing by the forms. All figures stay sample content. | 2026-11-28 |
| 20 | **Concept-03 changes world: it follows `screens/test-2` (the "Botanical" page).** It gets a full-photo hero in deep green, the headline and WhatsApp button over the photo, and floating glass cards. The teacher is a Saudi man in a white thobe and shemagh, in a photo the owner supplies this time (no image generation and no usable licensed photo). Text sits on the right and the teacher on the left (RTL mirror of the reference). Ruler and compass moves to the reserves. | 2026-11-28 |

Reserves: ruler and compass (was concept-03), chalkboard, geometric tiling, alif = ١ (its idea may become concept-02's numeral).

## Open

- Final country and the exact stages (decision 5 is temporary)
- Maths notation on the page (س/ص and ٣, or x/y and 3), not decided yet
- The teacher: name, photo, track record, real or placeholder content
- Main visitor action (register with a code, log in, WhatsApp, the centre)
- How maths is written (RTL with س/ص and Arabic digits, or LTR)
- Brand feeling
- The four visual worlds

## Risks noted

- The product's tenant branding currently changes only the name, logo, colours, links and page text. Building whichever concept the teacher picks will need custom landing-page support in the real app. That decision belongs to Phase 11.

## Build log

| Concept | State | Notes |
|---|---|---|
| `concept-01` notebook | Second version 2026-11-28 (owner asked for more maths visuals, dark mode, working language switch, hero alignment), waiting for owner review | One page, Arabic RTL with an English switch. Code and login live in `#account`. Stand-in photo (Wikimedia, CC BY 2.0, from behind, no face). All figures are sample content marked `data-assumed`. Checked in Playwright at 1440, 390, RTL and LTR. The taste gate ended OPEN: most of its 39 findings are left-to-right edge checks that misread an RTL page; the real ones left are listed in the owner report. |
| `concept-02` podium | First version built 2026-11-28, waiting for owner review | One page, standalone (decision 18). Dark default from the device setting, light "daylight stadium" version. Board tabs are the stage picker; each stage has top students, its package and its own maths drawing. Coach card in gold duotone (stand-in photo, CC BY 2.0, no face). Live maths challenge (3 questions with timer and worked steps). All figures are sample content. Checked in Playwright at 1440, 390 and 320, Arabic and English, dark and light. Taste gate: open findings are mostly left-to-right edge checks and its own markers for animation, listed in the owner report. |
| `concept-03` academy | First version built 2026-11-28, waiting for owner review | Follows `screens/test-2` (decision 20), standalone (decision 18). Full-photo hero in deep green with glass cards, mirrored for RTL; the hero's stage picker opens WhatsApp with the stage written in. Sections: inside the student's account (live UI mock-up), stages with chalkboard drawings, the three-board teaching method, testimonial wall, parent report with a marks chart, three steps with an evening timeline, FAQ, code and login. Teacher photo is a STAND-IN (Wikimedia Commons, CC0 private portrait, not a public figure): replace with the real teacher before showing publicly. Fonts: Almarai + Plus Jakarta Sans. Checked in Playwright at 1440, 390 and 320, light and dark, Arabic and English. |
| `concept-04` game map | First version built 2026-11-28, waiting for owner review | Standalone (decision 18). Bright map world (cream, teal, coral, sun) with a night-sky dark mode. The stage picker is the map: four stops on a winding road (Number Land, Equation Valley, Function Hills, the Summit), each opening its card with levels (done ★, current, final test). The teacher is the illustrated guide «الأوّل» (decision 6), a geometric ١ in a graduation cap, kept to clean shapes per impeccable's "real illustration or none". New maths toy: the number machine (three rules, a slider, the point plotted live). Fonts: Marhey + Rubik. Checked in Playwright at 1440 and 390, light and dark, Arabic and English. On phones the hero runs a little past the first screen (the drawing sits below the buttons). |
