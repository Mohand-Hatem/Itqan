# Docs index

| File | What it answers |
|---|---|
| [01-prd.md](01-prd.md) | What we build, for whom, MVP scope, business model |
| [02-srs.md](02-srs.md) | Numbered requirements and business rules |
| [03-system-design.md](03-system-design.md) | Architecture, tenancy, storage, notifications, deployment |
| [04-database.md](04-database.md) | ERD and tables |
| [05-auth-devices.md](05-auth-devices.md) | Login, device binding, one-session rule, pausing |
| [06-flows.md](06-flows.md) | Account creation, invitations, access codes, enrollment, exams, grade release, tenant staff |
| [07-api.md](07-api.md) | REST endpoints by module |
| [08-frontend.md](08-frontend.md) | Routes, layouts, i18n/RTL |
| [09-security.md](09-security.md) | Threat model and protection limits |
| [10-dev-setup.md](10-dev-setup.md) | MCP servers, skills and plugins for developers |
| [11-design.md](11-design.md) | The design method: sources, tokens, layout, components, states, RTL, accessibility, and which screen each page follows |
| [api/openapi.json](api/openapi.json) | Machine-readable API description for Apidog and Postman (`npm run openapi:export`; Swagger UI at `/api/docs` in development) |
| [legal/](legal/) | Privacy policy and terms drafts (Arabic binding, English), waiting for legal review (Production phase, step 12.6a) |
| [12-ui-later.md](12-ui-later.md) | Why UI waits, the two tracks, and the UI waiting list |
| [adr/](adr/) | Why each big decision was made |
| [../tasks/plan.md](../tasks/plan.md) | Phases, risks, open questions |
| [../tasks/todo.md](../tasks/todo.md) | Tasks with acceptance criteria |

## Glossary

| Term | Meaning |
|---|---|
| **Platform** | The whole product, run by us. |
| **Roles** | Exactly four: Teacher, Assistant, Student, Admin. "Staff" means teachers and assistants together. |
| **Admin / Super admin** | The same role: us, the platform owners and developers. Manages every academy from the one Admin Dashboard on `admin.<root-domain>`. A platform flag, created only by the bootstrap command, never a tenant role. |
| **Tenant** | One academy: its own site and domain, branding, audience label, courses, staff and students. |
| **Central dashboard** | `dashboard.<root-domain>`: the one staff site for the teachers and assistants of every academy. The academy comes from the sign-in ([ADR-015](adr/015-central-dashboard-teacher-sites.md)). |
| **Teacher site** | A teacher's own website on their domain: public informational pages from a template, and the student area. All teacher sites are served by one sites app ([ADR-018](adr/018-one-sites-app-with-templates.md)). |
| **Template** | The design of a teacher site's public pages: shared, or bespoke for one teacher ([ADR-018](adr/018-one-sites-app-with-templates.md)). |
| **Teacher** | Manager of a tenant. A tenant has one or more teachers and always keeps at least one active. |
| **Assistant** | Staff member of a tenant, with fewer permissions than the teacher. |
| **Student** | A learner in one academy. Studying with a second teacher needs a second email ([ADR-016](adr/016-one-email-one-academy.md)). |
| **User** | An identity (one per email), managed by Better Auth. It belongs to one tenant at most. |
| **Membership** | A user's role and status inside one tenant. |
| **Enrollment** | A student membership's lifetime access to one course. |
| **Access code** | A single-use code sold offline that grants one course. |
| **Invitation** | A single-use email link that adds a person to a tenant with a role (and, for students, courses). Accepting it proves the email. |
| **Direct creation** | Staff create an account with a password they set; it is active at once and its email stays unverified. |
| **Device** | A registered browser on one machine, identified by an HttpOnly cookie secret. |
| **Content item** | A node in a course tree: folder, chapter, lecture, file, video or quiz link. |
| **Media asset** | A file or video stored in R2, with its metadata in Postgres. |
| **Attempt** | One student's sitting of one quiz, with a frozen snapshot of its questions. |
