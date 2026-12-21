# Facebook Tagged Photo Exporter project instructions

- Read [PROJECT_STATUS.md](PROJECT_STATUS.md) and the [May 29 handoff](docs/session-handoff-2026-05-29.md). Use the [architecture](docs/architecture.md), [decision log](docs/decision-log.md), and [manual test guide](docs/manual-test.md) for context.
- Keep exports and metadata local. Preserve the provenance and confidence of dates and uploader fields. Keep unresolved uploader identities explicit.
- Run `npm run check` and syntax checks for affected scripts. Use synthetic data or disposable copies for timestamp checks. Keep authenticated platform testing and access to private photos outside routine QA.
- Update the root status after meaningful changes. Keep the dated handoff as checkpoint history.
