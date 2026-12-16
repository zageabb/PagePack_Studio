# PagePack Studio developer instructions
- Keep MV3 extension standalone; no hosted subscription or remote code execution.
- Capture only authorised content; do not bypass site controls or collect credentials, session state or user answers.
- Public source repository: commit only source, invented fixtures and tests. Never commit captured worksheets, exports or answers.
- Use a feature branch and pull request; ForgeBridge exact-head result plus independent browser acceptance required before merge. No GitHub Actions.
- Run `node tests/static.mjs` and document evidence. Browser acceptance is separate; do not claim a pass if unavailable.
- Keep README, TESTING.md, DEVELOPMENT.md and version current. Preserve backwards compatibility and conservative offline checks.
