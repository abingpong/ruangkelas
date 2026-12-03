# SKEM preview and monitoring implementation plan

**Goal:** Stabilize the fit-page preview and show account-wide SKEM credit progress toward the official 3-credit target.

**Architecture:** Keep the PDF renderer, editor, authorization and PENS filters. Reserve scrollbar space, measure fractional content bounds safely, and avoid redundant resize updates. Add an aggregated credit request alongside the paginated history and render an accessible SVG speedometer.

**Constraints:** No database migrations, imports, resets, signature writes or session changes. Preserve existing workspace changes. Use the established Cloudflare code deployment; Vercel remains its gateway.

- [x] Verify preview fit at fractional dimensions, 100%, 125%, 200%, reset, desktop/mobile and attachment navigation. Fractional overflow and a scrollbar feedback loop both failed before the respective fixes and passed after them.
- [x] Verify summary aggregation protocol using a synthetic NRP; test account filters, pagination independence, empty/missing data and target boundaries.
- [x] Implement summary and speedometer with existing tokens. Keep unavailable totals distinct from zero.
- [x] Run Node tests, TypeScript, lint and build; review the limited diff. All 20 tests pass, TypeScript and production build pass, scoped lint passes. Full-repository lint still reports 66 errors and 4,202 warnings in the existing workspace/generated dependencies. Independent review found and verified resolution of the zoom scrollbar loop.
- [x] Back up signatures through SELECT (full D1 export locks the database), record count/hash, deploy code and verify both domains and unchanged signatures. No migration/import commands run. Three signatures have identical before/after hashes, 29 members and 13 sessions before and after. Both domains serve the new manifest and old/new hashed assets; private APIs still return 401 without a session.

**Design:** Use the report's 3-credit target with "Belum ada kredit", "Menuju target", and "Target tercapai" rather than inventing official ranks. Clamp the needle while showing full totals. Keep history readable when summary data is unavailable. SVG requires no new dependency.

**Deployment:** Preserve the currently deployed hashed JS/CSS alongside the new build so already-open student tabs can load their original chunks. Prior manifest matches the live Worker. Private signature backup and fingerprints are under ignored `work/skem-2026-11-10`; no full-database export or write is used.

**Released:** 2026-11-10, Worker version `dae0065a-77e3-469b-98d1-3778572f5e1a`. Verification: `output/skem-live-verification-2026-11-10.json`. Production verification did not log into student accounts; UI checks used isolated local components and synthetic fixtures. The final PENS query was tested with synthetic NRP `0000000000`.
