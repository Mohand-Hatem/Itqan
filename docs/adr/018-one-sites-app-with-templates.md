# ADR-018: One sites app with templates for every teacher's website

**Status:** Accepted · 2026-12-01 · Replaces [ADR-015](015-central-dashboard-teacher-sites.md) §5. Comes from the architecture audit of 2026-12-01; built in Phase 11.

**Context:** Every teacher has their own website on their own domain: public informational pages (Home, About, How It Works, contact; no course catalog, FR-T10) and a student area (sign-in, enrolled courses, videos, exams, progress). Teachers want different designs: one a fully custom landing page, another a ready template, another its own layout and sections. ADR-015 §5 planned a separate frontend project per teacher (`sites/<slug>`) with a shared student package. The audit compared three options:

| | A. One app, branding only | B. One sites app + templates | C. One app per teacher |
|---|---|---|---|
| Design freedom | Low (colors, logo) | High: a template is code and can be bespoke | Highest |
| Student area | One copy | One copy | N copies of a shared package |
| Updating every site | One deploy | One deploy | N builds, N deploys, version drift |
| Cost per new teacher | Lowest | A template, or none | A whole project |

Nothing of the sites or the student package was built when this was decided, so changing costs only documentation.

**Decision:**
1. **One sites app** (`apps/sites`, Next.js) serves every teacher domain and `<slug>.<root-domain>`. The academy comes from the host, as in the API (FR-T01).
2. **Public pages come from a template.** A template is a folder of React components (`templates/<name>/`) for Home, About and How It Works. It is either shared (any academy can choose it) or bespoke (made for one teacher, for example `templates/al-awal`). Every template uses the same design tokens, accessibility rules and the academy's branding.
3. **Each academy's site config** lives in a validated `site` section of `tenants.settings`: the template id, the section order and the content (texts, images, links). It is created with the academy and edited by the teacher; HTML is cleaned as today (FR-T06).
4. **The student area is part of the sites app** (`/learn/...`), built once for every academy and branded with the academy's colors and logo. A fix or a feature reaches every academy in one deploy.
5. **The staff dashboard and the Admin Dashboard stay separate apps** from the sites app. The public design, the student area, the dashboards and the API's business logic do not depend on one another.
6. **Escape hatch:** a teacher whose own agency builds a fully external site can link to our hosted student area (for example `learn.<their-domain>`). That is option C for one teacher, never the default.

**Consequences:**
- One build and one test run cover every teacher's site; adding a teacher means a template (or choosing an existing one) and a config, not a project.
- Bespoke templates can drift in quality; each one is reviewed against the design doc (`docs/11-design.md`) like any page.
- Nginx routes every teacher host's pages to the sites app; `/api/*` (and `/api/auth/*`, from 10S.18) go to the API on every host.
- FR-T09, docs 03, 08 and 12 and Phase 11 follow this ADR.
