# Phase 1 Research Plan

## Objective

Discover the most reliable local data source for Facebook tagged-photo indexing and metadata extraction.

## Questions To Answer

- Where does Facebook expose the full photo list?
- Is there a pagination cursor for "Photos of you"?
- Are high-resolution image URLs available without opening every photo?
- Are upload/post dates available in the same record as image URLs?
- Is uploader/owner available in the same record?
- Can tagged-person text be captured reliably?
- Which fields are stable enough to build against?

## Candidate Data Sources

### 1. Page State

Inspect scripts, bootstrapped data, and React/Relay records already loaded into the page.

Pros:

- likely fastest
- can index without moving the visible page

Cons:

- brittle and undocumented
- may be minified or obfuscated

### 2. Network Responses

Observe Facebook GraphQL or internal API responses made by the page.

Pros:

- likely contains pagination and structured records
- matches the behavior of the existing extension

Cons:

- request shapes can change
- Chrome extension access to response bodies may require careful design

### 3. DOM Fallback

Scroll and parse visible photo cards or viewer content.

Pros:

- simplest to understand
- uses what the user can see

Cons:

- slower
- may require opening photos for dates/uploaders
- less suitable for 1,800+ photos

## Discovery Output

Phase 1 should produce a redacted report with examples like:

```json
{
  "photoId": "redacted",
  "filename": "example_n.jpg",
  "imageUrlSource": "network",
  "dateSource": "record.creation_time",
  "uploaderSource": "record.owner.name",
  "confidence": "high"
}
```

## Current Probe

The extension now has two discovery layers:

- a DOM/page report that samples visible images, photo links, script signals, and visible date/tag text
- a page-context network probe that hooks `fetch` and `XMLHttpRequest` after extension injection, then summarizes response bodies that contain photo/date/uploader-shaped signals
- request-shape summaries for GraphQL calls, including parameter keys, doc IDs, friendly operation names when present, and variable key names only
- generic parsing for Facebook GraphQL response bodies that contain photo records shaped like `id` plus `viewer_image.uri`
- generic parsing for detail-like records that contain a photo/story `id` plus `creation_time`, `created_time`, `taken_time`, `publish_time`, `owner`, `author`, or `actor`

For best results, reload the Facebook Photos page after loading or reloading the extension. The network probe is most useful when installed before Facebook issues pagination/API requests.

## Confirmed Findings

- `ProfileCometAppCollectionPhotosRendererPaginationQuery` is the photo-grid pagination query observed on the user's `photos_of` page.
- Observed `doc_id`: `27028962643386672` on May 29, 2026.
- Observed variable keys: `count`, `created_time_end`, `created_time_start`, `cursor`, `id`, `scale`, `tagged_user_ids`.
- Observed response shape includes photo `id`, `accessibility_caption`, and `viewer_image.uri`.
- The pagination response appears to provide image URLs but not obvious upload date or uploader fields.
- Next validation target is a photo viewer/detail request that provides date and uploader for one selected photo.
- Photo viewer/detail responses provide dated image records with `created_time`, `image.uri`, and a matching photo/story ID.
- A sibling detail record can provide uploader/actor name for the same photo ID; the probe merges these in `discoveredDatedPhotoRecords`.
- The probe now correlates response summaries with the GraphQL request summary that produced them, so `datedPhotoEndpoint` can identify the detail operation/doc ID without exposing token values.
- A small detail replay test can reuse the captured `CometPhotoRootContentQuery` template in page memory and replace `variables.nodeID` for a limited sample of photo IDs.
- A 5-photo replay test succeeded on May 29, 2026: all 5 sampled photo IDs returned HTTP 200 with dated photo records.
- Confirmed detail endpoint: `CometPhotoRootContentQuery`, observed `doc_id` `27029443813382386`, key variable `nodeID`.
- The replay test confirmed background enrichment is feasible without visibly opening every photo, as long as the page has captured a valid detail request template during the current session.

## Safety Rules

- Do not upload photos or metadata.
- Do not store auth cookies or tokens in project files.
- Redact profile IDs, access tokens, and private URLs before documenting examples.
- Only inspect data available to the logged-in browser session.
