# Architecture

## Recommended Approach

Use a Manifest V3 Chrome extension with an API/data-first scanner and visible-page fallback.

The scanner should capture metadata while the Facebook session is active. The timestamp fixer should run locally after export, because a Chrome extension cannot reliably modify files already saved to disk or update Windows filesystem timestamps.

## Current Prototype

The current code is still a Phase 1 prototype. Most behavior lives in:

- `extension/src/content/page-probe.js`: injected into the Facebook page context so it can observe `fetch` and `XMLHttpRequest`, capture GraphQL request templates, parse response bodies, and replay the photo detail query.
- `extension/src/content/content-script.js`: bridges page-probe messages to the extension popup, stores discovered records in memory, runs limited scanner calls, and prepares metadata.
- `extension/src/popup/popup.js`: development UI for discovery reports, detail replay tests, limited scanner runs, metadata preview download, and sample zip export.

This is intentionally not yet the final production architecture. It proves the Facebook data path and export mechanics before moving logic into cleaner modules.

## Components

### Extension UI

Side panel or popup that lets the user:

- start a scan
- select export mode
- enter their Facebook display name
- monitor progress
- inspect failures and unknown metadata
- generate/download the export package

### Content Script

Runs on Facebook pages and extracts page-visible data.

Responsibilities:

- detect supported page type
- inspect DOM-rendered photo grids
- read visible uploader/date/tag text when available
- send discovered candidates to the service worker

### Page Data Probe

Development-focused module for Phase 1. It inspects Facebook page state and network-shaped data available in the page context.

Responsibilities:

- identify photo records
- identify pagination cursors
- locate metadata fields
- produce redacted diagnostic output

Current responsibilities also include capturing a valid `CometPhotoRootContentQuery` request template in page memory and replaying it for a small number of sampled photo IDs.

### Service Worker

Coordinates extension state.

Responsibilities:

- store scan progress
- schedule paced fetch/download work
- deduplicate photo records
- manage retries
- generate export artifacts

Current status: placeholder only. Most prototype coordination is in the content script and popup.

### Export Builder

Creates a local export bundle.

Responsibilities:

- normalize filenames
- organize classified folders
- write `metadata.json`
- generate `fix_dates.bat`
- generate export instructions

Current implementation: popup builds an uncompressed zip in memory containing `metadata-preview.json`, sampled photos, `fix_dates.bat`, and `fix_dates.ps1`.

### Local Timestamp Fixer

Windows batch file generated with the export package. Uses ExifTool to update EXIF and filesystem timestamps from `metadata.json`.

Current implementation: sample zip includes `fix_dates.bat` and `fix_dates.ps1`. The script currently checks for `exiftool` on PATH only. Next improvement is to also detect `exiftool.exe` in the extracted export folder.

## Data Flow

```mermaid
flowchart LR
  A["Facebook Photos Page"] --> B["Content Script"]
  A --> C["Page Data Probe"]
  B --> D["Service Worker"]
  C --> D
  D --> E["Photo Index"]
  E --> F["Export Builder"]
  F --> G["Photos"]
  F --> H["metadata.json"]
  F --> I["fix_dates.bat"]
  H --> J["ExifTool Timestamp Repair"]
  I --> J
  G --> J
```

## Key Risks

- Facebook page data and internal APIs can change without notice.
- Uploader/date data may not be available for every photo.
- Full-resolution image URLs may expire or require authenticated session cookies.
- Chrome download behavior may not support every desired folder/export pattern cleanly.
- ExifTool installation is a local prerequisite for timestamp repair.

## Confirmed Facebook Queries

Observed on May 29, 2026:

- Grid pagination: `ProfileCometAppCollectionPhotosRendererPaginationQuery`, doc ID `27028962643386672`, key variables include `count`, `cursor`, `id`, `scale`, and `tagged_user_ids`.
- Photo detail: `CometPhotoRootContentQuery`, doc ID `27029443813382386`, key variable `nodeID`.

These IDs may change. The prototype captures request templates at runtime instead of hard-coding tokens.
