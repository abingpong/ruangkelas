# Password Recovery Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. User authorized immediate implementation in the current workspace.

**Goal:** Recovery through Nabil's admin account, with private delivery of a single-use reset link.
**Architecture:** A dedicated recovery endpoint and D1 token table; reuse existing password hashing, sessions, origin checks, and rate limits. Extend existing login and member management UI without changing its design.
**Tech Stack:** Vinext/React, Cloudflare D1, Web Crypto, node:test with SQLite.
**Spec:** docs/superpowers/specs/2026-11-17-password-recovery-design.md

## Global Constraints

- Issuer must have NRP 3225600080, admin role, and no temporary password.
- Token lifetime: 10 minutes; only hashes stored; single use; no automatic messages or production deployment.
- Preserve unrelated uncommitted work. Work in place; no git commits or workspace relocation.

## Review Focus

- Changing a password through the existing profile invalidates outstanding reset links.
- Concurrent redemptions produce exactly one success.
- A forged origin cannot influence the domain in the link.
- An expired or replaced link cannot change credentials or terminate sessions.
- On small screens the reset controls and copyable link remain readable.

### Task 1: Recovery service and storage

**Files:** lib/password-recovery.ts, lib/password-recovery-service.ts, app/api/auth/recovery/route.ts, db/schema.ts, drizzle/0009_password_recovery.sql, tests/password-recovery.test.mjs, tests/helpers/sqlite-d1.mjs.
**Interfaces:** recoveryResponse(request, {user,db,trusted,publicOrigins,allowMutation}); canIssuePasswordReset(user); RECOVERY_ADMIN_NRP / RECOVERY_ADMIN_NAME shared with UI.
- [x] Write and run failing behavior tests for authorization, confirmation, safe origin, issuance without account changes, expiration/replacement/password-version invalidation, invalid passwords, rate limiting, concurrent and one-time redemption.
- [x] Implement hashing and D1 atomic compare-and-set batch, schema and migration; run tests until green.

### Task 2: Login, reset form and admin controls

**Files:** app/login/auth-form.tsx, app/reset-password/page.tsx, app/reset-password/reset-form.tsx, components/password-reset-control.tsx, app/ui.tsx, app/globals.css, worker/index.ts, app/api/auth/route.ts, README.md.
**Interfaces:** POST /api/auth/recovery issue {nrp,verified:true} → {token,expiresAt}; redeem {token,password,confirm} → {ok:true}. Service returns the complete safe reset URL in issue response.
- [x] Extend login with contact instructions; extend each eligible member row with verified reset issuance and copy control.
- [x] Add a no-referrer, no-cache reset form. Keep token in URL fragment and clear fragment after reading. Use the existing password rules and return to login on success.
- [x] Invalidate token on existing password changes; clean expired tokens in existing scheduled cleanup; document manual delivery and migration.

### Task 3: Verification

- [x] Run node --experimental-strip-types --test tests/*.test.mjs, TypeScript, focused ESLint, production build and rendered browser checks when available.
- [x] Review final changes for authorization, races, URL/token exposure, responsive UI and preservation of existing edits. Record evidence and remaining limits here.

## Execution ledger

- User's “gas aja” authorizes immediate execution after design approval; no additional planning approval needed.
- Ruling: in-place edits preserve the large set of existing uncommitted changes and the user's active IDE workspace; no commits, checkout changes or production mutations.
- Pre-flight: service DTOs and UI use the same issue/redeem actions; no unresolved interface conflicts.
- Review ruling: include credential-version checks in session creation for both login and password changes; otherwise an old-password login already in progress can create a new session after recovery. Extracted the existing session helper to lib/auth-sessions.ts for a real-SQL regression test.
- Review ruling: retain immediate link replacement after issuance so a shared or lost link can be invalidated without waiting.
- Browser ruling: Next Link navigation from the production reset surface threw “e is not a function”; return-to-login now uses window.location.assign, matching the existing auth flow and refreshing the document after credentials change. Browser check must prove return navigation and subsequent login.
- Verification: all 37 tests passed, including ten new recovery/session tests against real SQLite. TypeScript passed. Focused ESLint reported zero errors, two intentional full-document navigation warnings, and one pre-existing unused import warning in the auth route.
- Production Cloudflare build passed. Browser verification against the built Worker and a separately seeded local D1 database passed: identity confirmation, immediate replacement, mobile layouts without horizontal overflow, production CSP hydration, fragment removal, successful reset, return to login, new-password login, old-password rejection, replay rejection, student issuance denial, and zero JavaScript page errors. Evidence: work/password-recovery/browser-result.json and screenshots in that directory (gitignored).
- Independent review found the session race and missing replacement control; both fixes were re-reviewed with no remaining important findings.
- Migration 0009 applied locally; all ten migrations also applied successfully to the isolated browser-test database. No production migrations or deployments performed. Publish only after applying migration 0009 to production.
- Drizzle CLI could not read OS user information in the restricted runtime; generated the migration, snapshot, and journal entry using Drizzle's installed SQLite API and checked the diff contains only password_resets changes.

## Production deployment — 17 November 2026

- User explicitly requested deployment after implementation. Applied only pending migration 0009 and deployed using scripts/cloudflare.mjs. Worker version: 2f3b89da-4df0-44d3-825e-ba44593482e5. Public URL: https://tekkomc.web.id.
- Pre-deploy suite: 37/37 tests passed. Deployment rebuilt the Cloudflare production bundle successfully. D1 reports no remaining migrations.
- Production verification passed on both the Worker URL and the public domain: login help, reset page/cache/referrer/CSP headers, anonymous recovery issuance denied with 401, private data denied with 401, and five current asset hashes matching local output.
- Browser check on the public domain passed at mobile width: contact name visible, reset form hydrated, synthetic fragment removed, return to login working, no horizontal overflow or JavaScript page errors. No production account was reset for testing.
- Aggregate counts before/after matched: 29 member rows, 28 credential accounts, 310 records, 3 semesters. New recovery table exists with zero tokens at verification.
- Automatic approval review rejected a full production database export because it could copy sensitive records/password hashes into a local file. Export was skipped; no backup export ran. D1's built-in Time Travel bookmark was recorded instead: 00000094-00000000-00005126-e93cbcfde5c914d3231c4ae620c6a0b4.
- Evidence is in work/password-recovery/deployment.log, production-verification.json, production-browser.json, and production-login-mobile.png. No Vercel gateway redeployment was needed because its existing rewrite serves the newly deployed Worker.

## Desktop layout correction — 17 November 2026

- Reproduced the user's report in the built app using the isolated D1 fixture: at 1280px, the member identity shrank to zero width because its flex row could not wrap around the full-width reset control. Below 921px an existing media rule already enabled wrapping.
- Minimal fix: enable flex-wrap on .member-management .admin-row at every breakpoint. Identity and badge retain their row; recovery controls occupy the next row.
- The browser regression assertion failed before the fix and passed with both source CSS and the final compiled build at 390, 768, 920, 921, 1024, 1280, 1440 and 1920px. Issued-link states also passed at 390 and 1280px; screenshots visually inspected. Impeccable detector returned no findings for the CSS.
- Deployed Worker version 3035a81d-7392-45ce-961f-bc6b456fc127. Verified the current page references the fixed stylesheet and its exact hash matches the local build at both tekkomc.web.id and the Worker URL. No production accounts were reset and no migrations were needed.
- Evidence: work/password-recovery/desktop-layout-result.json, layout-issued-1280.png, layout-deployment.log and production-layout-verification.json.
