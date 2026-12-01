# ADR-016: One email, one academy

**Status:** Accepted · 2026-11-30 · Amends [ADR-007](007-global-users-tenant-memberships.md). Built in Phase 10S.

**Context:** Each teacher now has their own site with its own look ([ADR-015](015-central-dashboard-teacher-sites.md)), and the owner wants a student's account at one academy to be separate from their account at another. Better Auth makes the email unique across the whole system: sign-in, password reset, verification, invitations and our student sign-in endpoint ([ADR-011](011-student-sign-in-endpoint.md)) all find a person by email alone. Allowing the same email to open a separate account in each academy would mean rewriting and re-testing all of those flows.

**Decision:**
1. An email (one `users` row) belongs to **one academy only**: it has at most one membership. A student who studies with two teachers uses two emails, so they have two separate accounts with separate passwords.
2. This also covers staff: a teacher or assistant belongs to one academy, which lets the central dashboard find the academy from the sign-in alone. A staff member at one academy who wants to study at another uses another email.
3. Every way of joining an academy enforces it in the same transaction that creates the membership: registration with an invitation or a code, accepting an invitation, staff creating students or assistants, the super admin creating or linking members, and code redemption by a signed-in user. A refusal uses one generic reason code and says nothing about which academy holds the email.
4. The super admin is a platform flag, not a membership, so it is not counted.
5. `users` stays global in the database and `memberships` keeps its table, so tenant data, the tenant extension and the isolation tests keep their shape. The database enforces the rule too: a unique index on `memberships.user_id` (migration M8, the owner's choice in 10S.3). The services check first, so the client gets 409 `EMAIL_NOT_AVAILABLE` instead of a database error.

**Consequences:**
- Small change: one check where an existing account joins an academy, one unique index, plus tests. Login, passwords and device rules do not change.
- Existing data with an email in two academies must be counted and settled by the owner before the rule is switched on (step 10S.2).
- Tests that put one person in two tenants are rewritten with two people.
- Refusing an email that is already used tells the person that the email has an account somewhere on the platform, the same as any sign-up form. The message never names the academy.
- Siblings still cannot share one email (as before).
