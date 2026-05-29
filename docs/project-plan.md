# Project Plan

## Understanding Summary

- Build a personal-use Chrome extension inspired by an existing tagged-photo exporter, without using that extension's source code.
- Export Facebook tagged photos and, later, broader album/photo-grid sources.
- Preserve Facebook-side metadata during indexing so photos can be timestamped after download.
- Use Facebook upload/post date as the first practical timestamp target, not the original camera date.
- Classify photos by uploader when possible: uploaded by me, uploaded by others, or unknown uploader.
- Keep the MVP local-first: no cloud upload, no subscription, no server dependency.
- Use a generated Windows batch file plus ExifTool to write EXIF and filesystem dates locally.

## Non-Goals For MVP

- Do not recover true original camera dates unless Facebook exposes them.
- Do not bypass Facebook permissions or access anything the logged-in user cannot already view.
- Do not build a paid backend or cloud timestamp service.
- Do not promise public Chrome Web Store robustness in the first pass.

## Multi-Phase Plan

### Phase 0: Repository Seed

Create basic project structure, documentation, and decision log. Keep implementation minimal until Facebook metadata discovery is complete.

Status: complete.

### Phase 1: Facebook Metadata Discovery

Create a development-only extension/content script that inspects the current Facebook Photos page and reports:

- visible photo IDs and image URLs
- high-resolution image URL candidates
- upload/post date fields
- uploader/owner fields
- pagination cursors or internal API response shapes
- whether data comes from DOM, page state, network, or fallback scraping

Deliverable: a repeatable discovery report with enough evidence to choose the scanner strategy.

Current sub-step: validate a limited scanner that enriches only 5-25 grid records before building the full scanner.

The limited scanner can now generate a local `metadata-preview.json` for the sampled records.
It can also download a single sample zip containing the metadata file, sampled photo files, and a first timestamp fixer script.

Status: partially complete. The data sources and limited scanner are proven for sample sizes of 5. Remaining work is to harden uploader extraction, improve ExifTool handling, and turn the prototype into a proper scanner flow.

### Phase 2: Basic Indexer

Build the extension flow that indexes all available photos in the current target collection without manual clicking.

Expected capabilities:

- start, pause, resume, cancel
- progress counts
- duplicate detection
- paced requests
- retry/failure tracking
- persisted scan state in extension storage

Status: not started as a production flow. A prototype limited scanner exists in the popup/content script.

### Phase 3: Export Package

Export or download the photo set with metadata.

Expected output:

```text
Facebook Tagged Photo Export/
  uploaded_by_me/
  uploaded_by_others/
  unknown_uploader/
  metadata.json
  fix_dates.bat
  README_EXPORT.txt
```

Status: partially started. A sample zip export exists with `metadata-preview.json`, sampled photos, `fix_dates.bat`, and `fix_dates.ps1`. Folder classification is not implemented yet.

### Phase 4: Timestamp Fixer

Generate a Windows batch script that checks for ExifTool and applies timestamps from `metadata.json`.

Target fields:

- EXIF `DateTimeOriginal`
- EXIF `CreateDate`
- EXIF `ModifyDate`
- Windows file modified timestamp
- Windows file created timestamp when feasible

Status: first draft implemented in the sample zip. Current blocker: ExifTool must be installed or placed next to the scripts. Next improvement is to detect local `exiftool.exe` beside `fix_dates.bat` before requiring PATH.

### Phase 5: Uploader Classification

Improve detection of uploaded-by-me vs uploaded-by-others using display name first, then profile URL or numeric ID when discoverable.

Status: not implemented. Detail responses expose owner IDs and sometimes owner names; current limited scanner often has `ownerIdPresent: true` but `ownerName: null`.

### Phase 6: Hardening

Add fallback scanners, better error reporting, export validation, and documentation for Facebook DOM/API changes.

Status: not started.

## Current Checklist

- [x] Scaffold MV3 extension.
- [x] Add manual discovery popup.
- [x] Detect visible Facebook photo links and CDN image URLs.
- [x] Capture GraphQL request/response summaries from the page context.
- [x] Identify photo grid pagination query.
- [x] Parse grid records with photo ID and image URL.
- [x] Identify photo detail query.
- [x] Replay detail query for a 5-photo sample.
- [x] Build limited scanner preview.
- [x] Generate metadata preview.
- [x] Export one sample zip.
- [x] Include first-draft timestamp fixer scripts.
- [ ] Improve ExifTool detection by checking `exiftool.exe` beside the scripts.
- [ ] Improve owner/uploader extraction.
- [ ] Add real progress UI for larger batches.
- [ ] Add pause/resume/cancel.
- [ ] Add folder classification.
- [ ] Add full export manifest and export README.

## Success Criteria

- Can index roughly 1,800 to 2,500 tagged photos from a Facebook Photos page.
- Produces a metadata file with useful date coverage for most photos.
- Produces a reliable local timestamp-fix workflow.
- Keeps photos and metadata local in the MVP.
- Clearly identifies unknown/uncertain metadata instead of pretending it is known.
