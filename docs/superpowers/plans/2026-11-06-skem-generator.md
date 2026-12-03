# SKEM Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Generate the user's SKEM PDF with account identity, a privately saved transparent signature, and locally arranged evidence.

**Architecture:** Fill the original two-page PDF in the browser; use PDF.js for canvas previews and PDF evidence inspection. A session-owned D1 table/API persists only the normalized signature. Reuse the existing navigation, forms, and class authorization.

**Tech Stack:** React 19, TypeScript, Vinext/Vite, Cloudflare D1, pdf-lib, PDF.js, Node test runner.

**Spec:** `docs/superpowers/specs/2026-11-06-skem-generator-design.md`

## Global Constraints

- Program `D4 Teknik Komputer`; department `Departemen Teknik Informatika dan Komputer`; verifier from the Anom lecturer entry, title `Dosen Wali`.
- Preserve existing uncommitted changes; implement in the current authorized workspace. No commit, branch, or deployment required.
- Signature PNG only, final <=256 KB and <=1200 px longest side; inputs <=2 MB and <=4096 px per side.
- Evidence remains in browser memory: <=10 files, <=20 pages, <=10 MB per file, <=40 MB total.
- Use WIB at export; retain the template publication date and leave verification decision/date/signature blank.
- Original template, readable text, protected statement/name/footer regions, keyboard and mobile controls.

## Review Focus

- An adversarial user cannot choose another member's signature via payload or URL.
- A corrupt or oversized PNG/PDF produces a recoverable error and keeps the previous valid state.
- Dates around midnight WIB and long student/verifier/activity names fit the same preview and export.
- Evidence pages with rotation or unusual aspect ratios remain visible after fitting and manual adjustment.
- Navigating between app sections retains the draft; reloading warns before losing local evidence.

### Task 1: PDF model, assets, and document generation

**Files:** `lib/skem-model.ts`, `lib/skem-pdf.ts`, `tests/skem.test.mjs`, `public/skem/`, package manifest/lockfile.
**Interfaces:** `SkemData`, `Placement`, `EvidencePage`; `jakartaDate(now)`, `fitPlacement(width,height,area)`, `clampPlacement(placement,area)`, `createSkemPdf(template,data,signature,evidence,date)`.

- [x] Write Node assertions for WIB rollover, required fields/ranges, safe transforms, defaults, and template-preserving PDF output/page counts/text.
- [x] Run tests and confirm missing behavior fails.
- [x] Install pdf-lib/PDF.js, copy the provided template and guide, implement models and original-PDF overlays with readable text fitting.
- [x] Run tests, generate a representative PDF, render and inspect its form/attachment pages.

### Task 2: Private account signatures

**Files:** `lib/skem-signature.ts`, `app/api/skem/signature/route.ts`, `db/schema.ts`, new migration, `scripts/export-class-data.mjs`, signature tests.
**Interfaces:** PNG validator and `GET`/`PUT`/`DELETE /api/skem/signature`, always session-owned. GET returns `{signature: string|null}` data URL; PUT receives raw PNG and returns the same shape. DELETE returns `{signature:null}`.

- [x] Write failing tests for actual PNG decoding/transparency/size and session-only ownership/mutation guards.
- [x] Implement bounded request reading and PNG validation; add D1 table and ownership-bound queries; update export lists.
- [x] Generate/apply local migration and run tests proving invalid files and cross-account access fail without changing old signatures.

### Task 3: Browser evidence and reusable signature editor

**Files:** `lib/skem-browser.ts`, `components/skem-signature-editor.tsx`, `components/skem-preview.tsx`.
**Interfaces:** `readEvidence(files,existing)` returns validated evidence pages, `normalizeSignature(file)` returns transparent trimmed PNG; reusable editor manages private signature load/save/delete.

- [x] Add assertions for invalid evidence selection, limits, rotations and fit behavior; run red.
- [x] Implement safe PDF.js worker loading, bounded sequential page inspection, local image normalization and PNG signature trimming, cancellation and cleanup.
- [x] Implement accessible signature upload/preview/save/delete/error states and shared PDF preview canvas, using cancellation to avoid stale renders.
- [x] Run helper checks and browser verification for malformed evidence/signatures and worker loading.

### Task 4: SKEM workspace and app integration

**Files:** `components/skem-generator.tsx`, `app/ui.tsx`, `components/global-search.tsx`, `app/globals.css`, `README.md`.
**Interfaces:** generator receives account profile and default verifier from existing lecturer data; maintains local draft while navigation hides its section.

- [x] Integrate the form, per-page evidence list, ordering/removal, position/scale/rotation/reset controls and matching preview/export.
- [x] Add menu/search entry and reuse signature management on Profile; keep generator mounted after first visit to preserve the draft.
- [x] Add WIB date refresh, required field/export validation, temporary-evidence notice and unload guard; retain original verification workflow.
- [x] Verify desktop/mobile/keyboard and complete flow with PNG/JPEG/multipage PDF evidence; inspect network for absence of evidence upload.

### Task 5: Verification and review

**Files:** test scripts/fixtures as needed, approved spec/plan and progress notes.

- [x] Run focused tests, TypeScript, relevant ESLint, migration checks and production build; fix material issues.
- [x] Generate/export a fresh multi-page example, render every page, compare with preview and original template.
- [x] Perform one fresh independent code review of the finished changes, address material findings and rerun affected checks.
- [x] Record completed checks and remaining limitations; hand back working local feature without deploying.
