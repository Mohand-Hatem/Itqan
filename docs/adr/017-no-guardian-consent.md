# ADR-017: No guardian consent in the platform

**Status:** Accepted · 2026-11-30 · Replaces [ADR-014](014-guardian-consent.md). Built in Phase 10S.

**Context:** Phase 10R built guardian consent for students under 18: a minor flag on the person, a consent record given by email link or signed offline form, and a 403 `GUARDIAN_CONSENT_REQUIRED` gate on every content and exam route. The owner wants the platform simple: each academy deals with its own students and their families, and the platform should not stand between them.

**Decision:**
1. The platform does not collect or check guardian consent. A student under 18 uses the platform like any other student.
2. Removed: `users.is_minor`, the `guardian_consents` table, the old `memberships.guardian_consent_at` column, the consent routes (`/me/guardian-consent/*`, `/students/:id/guardian-consent*`, public `/guardian-consent/check` and `/confirm`), the consent gate, the `isMinor` and `guardian` fields in registration and creation bodies, `guardianConsent` in `GET /me`, the consent email and its rate limit.
3. The terms say that the academy is responsible for having a parent's or guardian's permission for its students under 18 where the law requires it.
4. Dropping the columns and the table deletes data, so it runs as its own migration after the rows are counted in every environment, and only with the owner's separate approval (step 10S.6).

**Consequences:**
- Less code and no consent step for students or staff.
- **Legal risk:** the Saudi Personal Data Protection Law has rules for the data of people who lack full legal capacity. The legal drafts no longer promise a consent check, and the lawyer must confirm that leaving it to each academy is acceptable before Production (step 12.6a). If the lawyer says the platform itself must record consent, this ADR is revisited.
- The privacy policy, terms, SRS (FR-A06), flows, API and UI waiting list drop the consent flow.
