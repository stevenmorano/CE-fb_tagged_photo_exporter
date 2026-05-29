# Decision Log

## 2026-05-29: Local-First MVP

Decision: The MVP will keep photos and metadata local.

Alternatives considered:

- Browser-only EXIF writing
- Cloud timestamp helper

Reason: Local export plus ExifTool is simpler, more private, and can update filesystem timestamps in addition to EXIF.

## 2026-05-29: Use Facebook Upload/Post Date First

Decision: Use Facebook upload/post date as the first timestamp source.

Alternatives considered:

- Recover true camera date from JPEG
- Infer dates from filename

Reason: Facebook generally strips original EXIF, and exported JPEG filenames do not reliably encode dates.

## 2026-05-29: Capture Metadata During Indexing

Decision: Capture dates and uploader data while scanning Facebook, not after saving JPEGs.

Alternatives considered:

- Inspect saved JPEGs after export
- Use only generated HTML page data

Reason: The sample export JPEG had no useful EXIF date data, and the saved HTML contained only image references plus `Date taken: N/A`.

## 2026-05-29: API/Data-First Scanner With DOM Fallback

Decision: Phase 1 should prioritize page state or network data over visible scrolling/clicking.

Alternatives considered:

- Scroll the grid and click every photo
- Use only the current visible DOM

Reason: The existing extension indexed 1,814 photos without visibly scrolling or opening every photo, which suggests a background data path exists.

## 2026-05-29: Uploader Classification

Decision: Classify photos as `uploaded_by_me`, `uploaded_by_others`, or `unknown_uploader`.

Alternatives considered:

- Download all photos only
- Skip photos uploaded by the user

Reason: Classification preserves control and avoids losing uncertain photos.

## 2026-05-29: Background Detail Enrichment

Decision: Enrich indexed photo records by replaying Facebook's photo detail GraphQL request in small, paced batches.

Alternatives considered:

- Visibly open every photo and scrape the rendered UI
- Use only the photo grid pagination response
- Skip timestamps until after download

Reason: Testing confirmed the grid pagination response provides photo IDs and image URLs, while `CometPhotoRootContentQuery` provides per-photo timestamps when replayed with `variables.nodeID`. A 5-photo sample returned timestamps successfully without visible per-photo navigation.

## 2026-05-29: Single-Zip Sample Export

Decision: Package sampled metadata, photos, and fixer scripts into one zip file.

Alternatives considered:

- Download metadata and photos as separate files
- Ask the user to disable Chrome's "Ask where to save each file before downloading" setting

Reason: The user wants to keep Chrome's per-download prompt setting enabled. A single zip avoids one save dialog per file and matches the likely final export UX.

## 2026-05-29: Batch Launcher Plus PowerShell Fixer

Decision: Generate `fix_dates.bat` as the double-click entry point and `fix_dates.ps1` as the actual metadata parser/ExifTool runner.

Alternatives considered:

- Pure batch script
- Browser-side EXIF editing

Reason: Batch is poor at parsing JSON. PowerShell is available on Windows and can parse `metadata-preview.json` cleanly, while the batch file keeps the user-facing workflow simple.
