# ForgeBridge local CI

GitHub Actions is intentionally absent. Use an existing operator-approved, digest-pinned rootless Podman image containing Node.js >= 18 and Python 3 (the QueryBridge upgraded CI image is a possible fit; verify its actual name and tool versions). No npm install, network, browser or private training file is required for this static gate.

Register `zageabb/PagePack_Studio` in ForgeBridge with that exact approved image and the command arrays/resource settings from `forgebridge-plan.json`. The JSON is a reviewable proposal, not a trusted worker config; the image digest and plan must be approved on the worker, independently of PR content. If there are queued/running jobs, wait for them to drain rather than cancel them. Ensure the GitHub reader/reporter and PR discovery policies include the new repository, enabling reporting before discovery if applicable. Refresh the mirror and queue the exact PR head SHA, or allow configured PR discovery to do so.

This static gate tests manifest, JS syntax, adapter recognition and code syntax, identity separation, bridge removal and generic-adapter exclusion. Browser acceptance is a separately required gate: run `node tests/test.cjs` on macOS with Playwright Chromium as described in TESTING.md. Do not merge on static CI alone without the browser acceptance result. A browser-capable ForgeBridge image can be separately approved later after verifying Chromium's container resource requirements and offline operation.

Never upload exported workbooks, downloaded attachments, answer backups, credentials, session state or private acceptance files to this public GitHub repository.
