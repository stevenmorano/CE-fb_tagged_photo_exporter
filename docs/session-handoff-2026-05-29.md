# Session Handoff: 2026-05-29

## Where We Left Off

We built and tested a Phase 1 prototype for a personal-use Facebook tagged photo exporter. The prototype proves the core data path:

- collect photo IDs and image URLs from Facebook's photo grid query
- capture Facebook's photo detail query by opening one photo once
- replay that detail query in the background for sampled photo IDs
- extract upload/post timestamps
- generate metadata for sampled records
- download sampled photos and metadata as one zip
- include first-draft timestamp fixer scripts in the zip

The project is not production-ready yet, but the risky technical unknown is mostly answered: background timestamp enrichment is feasible without visibly opening every photo.

## Confirmed Working

- MV3 unpacked extension loads from `D:\CodexWorkspaces\CE-fb_tagged_photo_exporter\extension`.
- `Run Discovery Report` produces short summaries.
- `Test Detail Enrich` successfully replayed `CometPhotoRootContentQuery` for 5 photo IDs.
- `Run Limited Scanner` successfully enriched 5 of 5 sampled records.
- `Download Metadata Preview` creates local JSON with 5 `photos` entries.
- `Download Sample Export` creates one `facebook-tagged-photo-export.zip`.
- The zip contains:

```text
facebook-tagged-photo-export/
  metadata-preview.json
  fix_dates.bat
  fix_dates.ps1
  photos/
    <photo-id>.jpg
```

## Confirmed Facebook Data Sources

Grid pagination query:

```text
ProfileCometAppCollectionPhotosRendererPaginationQuery
doc_id: 27028962643386672
variables: count, created_time_end, created_time_start, cursor, id, scale, tagged_user_ids
```

Photo detail query:

```text
CometPhotoRootContentQuery
doc_id: 27029443813382386
key variable: nodeID
```

The grid query provides photo IDs, image URLs, dimensions, and accessibility captions. The detail query provides per-photo timestamps when replayed with `variables.nodeID`.

## Current Limitation

ExifTool is not installed or not on PATH on the user's machine. Running `fix_dates.bat` currently prints:

```text
ExifTool was not found on PATH.
Install it first, then run this file again:
  https://exiftool.org/
```

Next implementation step should improve the generated fixer to look for `exiftool.exe` in the same extracted folder as `fix_dates.bat`, so the user can download ExifTool and place it beside the scripts without editing Windows PATH.

## Current Uploader State

The prototype can detect `ownerIdPresent: true` for replayed detail records. Owner names sometimes appear in viewer responses and were observed for a photo uploaded by `Jerry Morano`, but the limited scanner often returns `ownerName: null`.

Next work should improve owner/uploader extraction from the detail response. This matters for future classification into:

- `uploaded_by_me`
- `uploaded_by_others`
- `unknown_uploader`

## How To Reproduce The Current Working Flow

1. Go to `chrome://extensions`.
2. Reload the unpacked extension.
3. Open Facebook `Photos of you`.
4. Scroll a little to load grid records.
5. Open one photo and wait for the right-side detail panel.
6. Keep `Sample limit` at `5`.
7. Click `Run Limited Scanner`.
8. Confirm result shows `requested: 5`, `gridRecords: 5`, and `enriched: 5`.
9. Click `Download Sample Export`.
10. Save `facebook-tagged-photo-export.zip`.
11. Extract the zip before running `fix_dates.bat`.

## Recommended Next Session Plan

1. Improve `fix_dates.ps1` generation to find local `exiftool.exe` in `$PSScriptRoot` before checking PATH.
2. Rebuild sample zip and verify `fix_dates.bat` reaches ExifTool when `exiftool.exe` is placed in the extracted folder.
3. If ExifTool is available, run the fixer on the 5-photo sample and verify dates changed.
4. Improve owner/uploader extraction from `CometPhotoRootContentQuery`.
5. Add a small export README file inside the zip.
6. Raise sample testing from 5 to 10 or 25 after the above works.

## Files To Start With

- `extension/src/popup/popup.js`: zip builder and generated fixer scripts.
- `extension/src/content/content-script.js`: limited scanner, metadata preview, record merging.
- `extension/src/content/page-probe.js`: GraphQL capture, response parsing, detail replay.
- `docs/manual-test.md`: current manual testing flow.
- `docs/phase-1-research.md`: confirmed query findings.

## Verification Commands

Run from `D:\CodexWorkspaces\CE-fb_tagged_photo_exporter`:

```powershell
node scripts/check-project.js
node --check extension/src/content/content-script.js
node --check extension/src/content/page-probe.js
node --check extension/src/popup/popup.js
```

All checks were passing at the end of this session.
