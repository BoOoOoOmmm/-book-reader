# -book-reader

A beautiful, fast, offline-first EPUB + PDF reader for iOS and Android.
*"Your books, your rules."* — see [`SPEC.md`](./SPEC.md) for the full product, architecture, and data model. It is the source of truth.

**Stack:** React Native + TypeScript (New Architecture), foliate-js in a WebView for EPUB, PDFium via a custom TurboModule for PDF, op-sqlite + Drizzle for storage.

## Current status: Phase 0 — reader spike

See [`docs/PHASE-0.md`](./docs/PHASE-0.md) for the task list. Phase 0 is done when one EPUB and one PDF open, page turns hold 60fps on a cheap Android, and reading position resumes across restarts.

## Layout

```
apps/mobile/         RN app: domain, reader engines, shell, native module skeletons
packages/epub-engine/  foliate-js (submodule) + typed WebView bridge protocol
packages/theme-schema/ theme tokens + cascade resolver (pure TS)
docs/PHASE-0.md      Phase 0 task list and gate
```

## Setup

```bash
npm install
git submodule update --init
npm run typecheck
npm test
```

Then follow `docs/PHASE-0.md` to generate the RN native shell (`apps/mobile/`) and build the PDFium module.

## Non-goals (v1)

DRM, bookstore, social, PDF editing, handwriting, audiobook sync, MOBI/AZW3, CBZ. See SPEC §1.
