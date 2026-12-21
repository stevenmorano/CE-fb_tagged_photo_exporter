# Facebook Tagged Photo Exporter

Personal-use Chrome extension for exporting Facebook tagged photos with local metadata preservation and timestamp repair.

## Goal

Facebook photo exports often lose useful date metadata, so bulk-downloaded photos show up as if they were all taken on the download day. This project aims to export tagged Facebook photos while preserving Facebook-side metadata, then use a local Windows timestamp fixer to write useful dates back into the files.

## Planned MVP

- Index Facebook "Photos of you" and related photo grids from the current browser session.
- Capture photo URL, filename, Facebook upload/post date, uploader name, and confidence metadata where available.
- Export photos plus `metadata.json`.
- Classify photos into `uploaded_by_me`, `uploaded_by_others`, and `unknown_uploader`.
- Generate a Windows `fix_dates.bat` that uses ExifTool to write EXIF dates and filesystem timestamps locally.

## Current Status

The Phase 1 prototype contains a limited sampler, metadata preview, and a local ZIP export that includes first-draft timestamp repair scripts.

The five-photo result is recorded in the [May 29 handoff](docs/session-handoff-2026-05-29.md). Timestamp repair remains a separate check on disposable copies.

## Documentation

- [Project Plan](docs/project-plan.md)
- [Architecture](docs/architecture.md)
- [Phase 1 Research Plan](docs/phase-1-research.md)
- [Decision Log](docs/decision-log.md)
- [Manual Test Guide](docs/manual-test.md)
- [Session Handoff](docs/session-handoff-2026-05-29.md)

## Privacy Direction

The MVP is local-first. Photos and metadata should stay on the user's computer. No cloud upload is planned for the first version.

## Local verification

Run `npm run check` from the repository root to verify the project layout. The unpacked extension root is [extension/](extension/). The [manual test guide](docs/manual-test.md) describes the bounded authenticated workflow. Automated scaffold and syntax checks use no live session.

## Project handoff

- [Project status](PROJECT_STATUS.md) records the milestone, verification, and next action.
- [Project instructions](AGENTS.md) apply to Codex and Antigravity.
