# Agent rules for Itqan

Read `docs/00-index.md` first. The docs are the source of truth; if code and docs disagree, stop and ask.

## Workflow rules (everyone, every step)
Work follows `tasks/todo.md`: **Phase → Step**. One step at a time. **Phase 3 is paused and all UI waits for the design (rule 6, ADR-010):** do the steps without ⏸, in order, starting at Phase 4.

1. **Step gate.** Before starting a step, post this brief and stop:
   ```text
   Step X.Y — <name>
   What:           what this step builds
   How:            the approach and the files it touches
   Why:            the benefit once it's done
   How it works:   the mechanism, in plain words
   Needs from you: credentials or decisions (or "nothing")
   UI part:        "none", or what UI this step touches and that it waits for the design (rule 6)
   Done when:      how we check it worked
   ```
   Start only after the owner's explicit approval. One approval covers one step. After the step, report the result and tick it in `tasks/todo.md`.
2. **Design gate (🎨).** At step 3.1, stop and say "Design gate reached": the owner teaches the project's design method, which is then written to `docs/11-design.md`. Every later 🎨 step follows that doc. If a screen needs something the doc doesn't cover, stop again. Never choose styling, colors or layout on your own. Step 3.1 runs only when the owner says the design is chosen (rule 6).
3. **Credentials gate (🔑).** When a step needs a secret: stop, add the variable names to `.env.example` with empty values, explain in 2–3 lines where to get each value, and wait until the owner confirms they put the real values in `.env`. Never ask for secrets in chat, never print them, never commit them.
4. **Testing gate (🧪, every step and phase).**
   - After **every single step**, run both unit and integration tests. A step is not completed until all tests pass with zero errors or regressions.
   - A phase is **never completed** until the complete unit and integration test suite covering the entire phase runs and passes 100% green.
5. **Database promotion workflow (Docker → Neon `dev` → `main`).**
   - **Testing & Local:** Always use PostgreSQL in Docker for all tests and local development.
   - **Neon `dev` branch:** Only after all tests and features are verified and passing cleanly in Docker Postgres, move to Neon on a branch named `dev`.
   - **`main` branch:** Only after everything is thoroughly verified and passing on the `dev` branch, promote and apply changes to `main`.
6. **UI waits for the design (⏸, ADR-010, `docs/12-ui-later.md`).** The design is not chosen yet.
   - **Deferral:** build business logic only (Track A). Every 🎨 or ⏸ step, page, component, layout, style, font, colour, icon set and browser-only feature waits until the owner says the design is chosen. Do not build UI in Track A, not even a placeholder. API output a screen will need (reason codes, message keys, response shapes) is logic and is done now.
   - **Reminder, every step:** fill the "UI part" line of the step brief. Whenever UI comes up, in a brief, mid-step or in a report, tell the owner in one line: "This part is UI; it waits until the design is chosen", and add it to the waiting list in `docs/12-ui-later.md`.
   - **Resume:** when the owner says the design is chosen, finish the current step, then start Track B: Phase 11 (UI, frontend and security), beginning with step 3.1 (rule 2). Phase 11 must be done before Phase 12 (preview and launch).
   - Design exploration in `screens/` (test pages, no app code) when the owner asks is allowed; it is how the design gets chosen.

## Stack (do not swap without an ADR)
- Monorepo: npm workspaces (no Nx or Turborepo). `apps/web` (Next.js App Router), `apps/api` (NestJS), `packages/*`.
- Prisma + Neon PostgreSQL. One Prisma client shared by the app and Better Auth.
- Better Auth for identity and sessions. NestJS owns all LMS authorization.
- Cloudflare R2 for files and MP4 videos. Resend for email. FCM for push. SSE for real-time.
- UI: Tailwind + shadcn/ui, TanStack Query, React Hook Form + Zod, next-intl (Arabic default, RTL).

## Tools (setup: `docs/10-dev-setup.md`)
| Job | Use |
|---|---|
| Engineering workflow (spec, plan, build, test, review, ship) | `using-agent-skills` and its skills; `using-superpowers` for process discipline |
| Writing code | `ponytail` plugin: smallest complete change |
| Logic and bug fixes | `test-driven-development`, `systematic-debugging` |
| Before saying "done" | `verification-before-completion` |
| UI design, critique or polish | Follow `docs/11-design.md`; until it exists, `impeccable` |
| Motion and interaction details | Emil's skills (`emil-design-eng`, `animate`, `review-animations`) |
| Security review (end of each phase) | `security-audit`, `security-and-hardening` |
| Docs and UI copy wording | `humanizer` plugin; `egm` to review docs in `docs/` |
| Library questions | `better-auth`, `next-devtools`, `shadcn` MCPs, and TanStack docs through `npx @tanstack/cli search-docs` / `doc`, before memory |
| Checking a flow in the browser | `playwright` MCP |
| Database work | `neon` MCP on dev branches only; schema changes via Prisma migrations |
| Understanding the codebase | `graphify` |

When skills disagree, follow the precedence in `docs/10-dev-setup.md §4`.

## Never
- Never query tenant data without `tenant_id`. Use the tenant-scoped Prisma extension; raw queries must filter `tenant_id` by hand.
- Never trust tenant ID, user ID, role, device or limits sent by the client.
- Never send correct answers to a student before the configured review release.
- Never store raw tokens, codes or device secrets. Store hashes only. Never log them.
- Never store file or video binaries on the VPS or in Postgres.
- Never add Redis, BullMQ, microservices or Kubernetes without an ADR.
- Never run git commit, push, branch, merge, rebase or reset without the owner's explicit approval for that exact action.
- Never mark a step or phase done without running and passing both unit and integration tests.
- Never build UI (pages, components, styling) before the owner chooses the design and step 3.1 is done (rule 6).
- Never apply database changes directly to Neon or `main`—always validate in Docker Postgres first, promote to Neon `dev` branch, and only then merge to `main`.

## Always
- Business logic in services, not controllers.
- Transactions for multi-record writes (enrollment, code redemption, login device check, exam submit).
- An audit log entry for every admin action.
- A tenant-isolation test for every new tenant-scoped endpoint: copy the pattern in `apps/api/src/testing/isolation.int.spec.ts` (`createTwoTenants` + `createHttpTestApp().requestAs`). Every new tenant table gets a fixture in `packages/database/src/testing/fixtures.ts`, which adds it to the automatic isolation sweep.
- Check current official docs for Better Auth, Prisma and Next.js before writing integration code.
- Small, reviewable changes that follow `tasks/todo.md`.
- Run unit and integration tests after every step and run full phase test suite before closing any phase.
- Use Docker PostgreSQL for local testing, promote to Neon `dev` branch, and only promote to `main` when verified.
