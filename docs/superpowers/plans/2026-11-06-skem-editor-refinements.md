# SKEM editor refinements

User-requested follow-up to the approved SKEM design. Implement in the current workspace and preserve existing work; no new backend, dependency or deployment.

- [x] Reproduce the two scrollbars and identify the element escaping the content viewport.
- [x] Keep only the application content scroll; anchor hidden upload inputs inside their panels.
- [x] Replace the long form with Identitas, Informasi Kegiatan, Verifikator and TTD & Lampiran tabs, preserving every field and draft when switching tabs.
- [x] Always expose original PDF page 2 in preview. Add/remove/reorder repeatable blank attachment pages; uploads fill empty slots and add pages as needed, up to the existing 20-page limit.
- [x] Add preview zoom out/in (50-200%) and Fit page, with a bounded pan viewport and sharp canvas rendering. Zoom must not alter exported page geometry or saved image placement.
- [x] Verify unit cases for empty/filled attachment composition, browser behavior on desktop/mobile, tab keyboard operation, absence of document scrolling, and unchanged data across tabs.
- [x] Run existing SKEM tests, focused lint, typecheck and build; inspect screenshots and exported PDF before completion.

Root cause observed: `.sr-only` upload inputs are absolutely positioned without a positioned ancestor. Their static positions reach ~1952px below the viewport even though `.workspace main` clips its 543px content region; HTML scrollHeight becomes 1952px on a 720px screen.

Verified: 12/12 SKEM tests, focused ESLint exit 0, TypeScript exit 0, production build exit 0. Browser desktop 1280x720 and mobile 390x844 both report document height/width equal to viewport. Tested tab keyboard switching and data preservation, page 2 before upload, add/remove/fill attachment pages, 100/125/200% preview zoom and Fit page. Browser export at 200% produced four pages at the unchanged original PDF dimensions. Rendered pages checked, including blank template title/frame/footer. Independent focused review: no material findings. No deployment or account data changes.

## Publication authorized 6 November 2026

Cloudflare login renewed; remote database backed up privately before migration. Applied only migration `0008_oval_lockjaw.sql` and deployed Worker version `8cce472f-7ed7-4eff-bdf8-990c6eca4ef6`. No data import performed. Fresh SKEM tests: 12/12; TypeScript and production build exit 0. Through `https://tekkomc.vercel.app`, browser checks confirm login page loads, original template, guide and PDF.js worker return HTTP 200, and signature API returns HTTP 401 with `private, no-store` without a session. Authenticated editor/export flow was verified locally before publication; not repeated with a student production session. D1 size observed after migration: 450,560 bytes.
