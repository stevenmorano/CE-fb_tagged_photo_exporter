---
stage: prototype
updated: 2026-12-21
updated_by: codex
latest_commit: 7feaed13e01259fa9b1788133ba2ccd2ed8ffecc
verification: npm run check and extension JavaScript syntax passed. The documented five-photo export is historical and was not repeated.
---

## What it does
A personal-use Chrome extension for sampling Facebook tagged photo exports into a local ZIP with metadata and Windows timestamp repair scripts.

## Current milestone
Phase 1 has a documented five-photo sample. The generated timestamp fixer still needs an end-to-end check.

## Recently completed
- The May 29 handoff records a five-photo metadata and ZIP export. The current generator includes PowerShell and batch fixer scripts.

## Current assignment
No active implementation assignment. Repository documentation was standardized in Phase 6.

## Next steps
1. Verify the generated Windows timestamp fixer against disposable copies of a small sample.

## Known blockers & bugs
- The fixer currently resolves ExifTool through command lookup. Some uploader identities are unresolved. Bulk export behavior is unverified.

## Key decisions
- Keep photos and metadata local, retain uploader confidence and unknown classifications, and test timestamp changes on copies.
