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

Phase 1 prototype is working for a limited sample. The extension can capture Facebook photo grid records, replay the photo detail GraphQL query for a small sample, build metadata, download sampled photos into a single zip, and include first-draft timestamp fixer scripts.

Start next session with [Session Handoff](docs/session-handoff-2026-05-29.md).

## Documentation

- [Project Plan](docs/project-plan.md)
- [Architecture](docs/architecture.md)
- [Phase 1 Research Plan](docs/phase-1-research.md)
- [Decision Log](docs/decision-log.md)
- [Manual Test Guide](docs/manual-test.md)
- [Session Handoff](docs/session-handoff-2026-05-29.md)

## Privacy Direction

The MVP is local-first. Photos and metadata should stay on the user's computer. No cloud upload is planned for the first version.
