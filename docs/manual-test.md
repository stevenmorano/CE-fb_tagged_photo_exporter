# Manual Test Guide

## Load The Extension

1. Open Chrome.
2. Go to `chrome://extensions`.
3. Turn on Developer mode.
4. Click "Load unpacked".
5. Select `D:\CodexWorkspaces\CE-fb_tagged_photo_exporter\extension`.

## Run Phase 1 Probe

1. Open your Facebook "Photos of you" page.
2. Click the extension icon.
3. Click "Check Facebook Page".
4. Confirm it returns the Facebook page title and URL.
5. Click "Run Discovery Report".
6. Click "Copy Summary".
7. Paste the summary back into the chat.

## Run Network Probe

After the extension has been loaded:

1. Go back to `chrome://extensions`.
2. Click the reload icon on this extension.
3. Reload the Facebook "Photos of you" page.
4. Wait for the grid to settle.
5. Scroll down a little so Facebook loads more photos.
6. Click the extension icon.
7. Click "Run Discovery Report".
8. Click "Copy Summary" and paste that into the chat.

Use "Copy Full Report" only when we specifically need the raw details.

## Run Photo Detail Probe

1. Reload the extension in `chrome://extensions`.
2. Reload the Facebook "Photos of you" page.
3. Click one photo so the photo viewer opens and the right-side post details are visible.
4. Wait a few seconds.
5. Click the extension icon.
6. Leave "Sample limit" at `5` unless we need more examples.
7. Click "Run Discovery Report".
8. Click "Copy Summary" and paste that into the chat.

The useful sections are `discoveredDatedPhotoRecords` and `datedPhotoEndpoint`. If `datedPhotoEndpoint` has a `docId` or friendly name, we have the detail request pattern.

## Run Small Detail Enrichment Test

Use this only after the page has both:

- a few discovered grid photo records from scrolling the photos page
- a captured `CometPhotoRootContentQuery` from opening one photo viewer

Steps:

1. Reload the extension in `chrome://extensions`.
2. Reload the Facebook "Photos of you" page.
3. Scroll a little so grid photo records are captured.
4. Click one photo and wait for the right-side details.
5. Leave "Sample limit" at `5`.
6. Click "Test Detail Enrich".
7. Click "Copy Summary" and paste that into the chat.

The test replays the captured detail GraphQL request for only the sampled photo IDs. It should return dated photo records if background enrichment is feasible.

## Run Limited Scanner

Use this after the small detail enrichment test works.

1. Reload the extension in `chrome://extensions`.
2. Reload the Facebook "Photos of you" page.
3. Scroll a little so grid photo records are captured.
4. Click one photo and wait for the right-side details.
5. Leave "Sample limit" at `5`.
6. Click "Run Limited Scanner".
7. Click "Copy Summary" and paste that into the chat.

The limited scanner combines grid records with background detail enrichment and returns a preview list with photo ID, date, owner, dimensions, caption, and image URL.

## Download Metadata Preview

After "Run Limited Scanner" succeeds:

1. Click "Download Metadata Preview".
2. Save `metadata-preview.json` locally.
3. Do not paste the downloaded JSON into chat, because it may contain full Facebook image URLs.

The downloaded preview is the first draft of the future `metadata.json` export file.

## Download Sample Export

After "Run Limited Scanner" succeeds:

1. Click "Download Sample Export".
2. Choose where to save `facebook-tagged-photo-export.zip`.
3. Open the zip and confirm it contains `metadata-preview.json`, `fix_dates.bat`, `fix_dates.ps1`, and the sampled photos under `facebook-tagged-photo-export/photos/`.
4. Extract the zip before running `fix_dates.bat`.

This is the first draft of the export package. It is intentionally limited by "Sample limit".

## Run Timestamp Fixer

Current status: first draft.

1. Extract `facebook-tagged-photo-export.zip`.
2. Run `fix_dates.bat` from the extracted `facebook-tagged-photo-export` folder.
3. If it says ExifTool was not found, install ExifTool or place `exiftool.exe` beside `fix_dates.bat`.

Known issue: the current generated script checks PATH only. The next implementation step is to also check for `exiftool.exe` beside the batch file.

## What To Look For

The first report should tell us:

- how many images are visible to the DOM
- whether Facebook CDN image URLs are visible
- whether photo links are present
- whether page scripts contain signals like `Relay`, `GraphQL`, `Photo`, `owner`, or `creation_time`
- whether visible date or "with ..." text is present on the current page

This report is redacted enough for normal troubleshooting, but still glance at it before sharing. Do not share anything that looks like a token, cookie, or private URL you are uncomfortable posting.
