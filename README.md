# PagePack Studio 1.0.0

A private, reusable Manifest V3 Chrome extension for saving authorised HTML documents and interactive workbooks to standalone HTML. Repository name: `zageabb/PagePack_Studio`.

## Install on macOS

1. Unzip the distribution to a permanent folder (for example Documents/PagePack-Studio).
2. In Chrome open `chrome://extensions`.
3. Enable **Developer mode** using the switch in the upper right.
4. Click **Load unpacked** and select the **extension** directory containing `manifest.json`, not the outer distribution folder.
5. Open the puzzle-piece Extensions menu and pin **PagePack Studio**.
6. Open a workbook normally and sign in to the publisher if required. Click the pinned extension icon. It opens a persistent Studio tab rather than a popup.
7. Click **Scan source tab**, select the likely workbook, then **Check offline compatibility**. Review the report, confirm that you trust the source and have permission, and click **Save offline copy**. Choose the filename in Save As.
8. Open the saved file directly from Finder in Chrome. Disconnect Wi-Fi and test all sections before relying on it. The export itself requires no extension, API, account or server.

Do not change the export filename/location while relying solely on file-URL localStorage. Use the built-in answer backup where available.

### If the attachment cannot be read

The original source must be a clean HTML document, not a portal shell. Click **Open original attachment** or use the publisher's normal Download option. Save the attachment manually; if it opens as a wrapper, locate the original attachment download provided by the site. In Studio click **Import HTML file** and choose the downloaded file. No permanent file-system permission is needed. Direct local HTML import also works from Studio opened on any ordinary tab. Imported files cannot resolve missing relative/remote assets (v1).

The privately supplied local iO Academy workbook is a compatible offline-engine candidate; the static tests recognise and re-key its engine without copying that private file into this ZIP. Try importing it first. An existing PagePack export is already usable directly; to create an independent copy, import the *original* source again.

### Snapshots

Select a document and confirm trust, then click **Save readable snapshot**. If the selected document is accessible, this captures rendered HTML without scripts, forms, frames or editable controls. It can retain text that was dynamically displayed, so review for personal information before retaining. It is not an interactive copy. On import it processes the original HTML rather than executing it. No MHTML capture in v1.

## What it supports

- User-driven frame/attachment discovery, recommendations inferred from visible controls and PACK evidence, manual candidate selection.
- Authorised same-origin GET in the original document's isolated execution context. It does not read cookies, generate authentication headers, or bypass access controls. Redirects are rejected and original browser download/import is the fallback.
- Portable inline HTML/CSS/JS with restrictive CSP, subject to original protections and compatibility review.
- Small same-origin raster images, fonts, media and CSS stylesheets (1 MiB each, 6 MiB aggregate, 60 unique resources, 12 seconds per read, 8 MiB HTML). CSS URL matching supports simple forms; CSS imports and srcset variants are not recursively bundled. External JavaScript, modules, nested export frames, and detected server dependencies block interactive save. The report identifies these limitations; no silent claim of compatibility.
- Narrow PACK adapter: recognised JSON data and particular engine anchors, exact standalone portal bridge marker, optional Google Fonts removed, fresh random export ID plus deterministic content fingerprint, last section, warning on storage failure, validated answer JSON import/export. Existing private/offline sample is re-keyed. Unknown PACK versions are not rewritten. One new compatibility check generates each independent export.
- Generic inline workbooks: native markup and scripts preserved when no unsupported dependency is detected. Unknown localStorage usage is blocked because isolation cannot be promised. No generic answer migration.
- No analytics, API keys, external services, remote extension code, or captured HTML execution inside Studio.

Static analysis is intentionally conservative, not an audit. A script can use unfamiliar techniques, dynamically render resources, change location, or embed personal information in a way scanning cannot recognise. CSP blocks normal automatic script/resource connections, submissions, frames and workers but cannot guarantee arbitrary scripts will never navigate the browser or trigger a user-directed link. Only retain trusted publisher content. Review data and obey your authorisation, course terms and privacy rules. Source page answers are not intentionally fetched from browser storage; server-generated HTML might still embed state. Suspicious credentials/hidden account state are rejected heuristically, not guaranteed to be discovered. Snapshot captures displayed text, not native answer state. The iO Academy live site has not been tested in this environment.

## Architecture

```
extension/
  manifest.json   MV3 minimal permissions
  worker.js       open persistent Studio tab from user action
  studio.html     interface
  studio.css      interface design
  studio.js       orchestration, origin request, file import, download status
  capture.js      isolated page inspection / bounded authorised reads
  export.js       inert DOM parsing, resource processing, compatibility report, CSP
  adapter.js      narrowly recognised PACK adapter, native answer backup
fixtures/         original invented examples, independent of extension install
tests/            static and browser integration checks
```

Add publisher adapters by matching explicit structure and exact engine signatures, transforming only known code anchors and testing original and converted controls. No arbitrary HTML is executed to identify a publisher.

## Permissions

| Permission | Purpose |
|---|---|
| activeTab | Temporary access to the tab explicitly selected by clicking the extension |
| scripting | Inspect permitted frames and perform bounded same-origin reads in the isolated world |
| downloads | Native Chrome Save As and completion/interruption monitoring |
| optional HTTP/HTTPS host origins | Only the selected frame origin is requested on user action; installation asks for no permanent host access |

Chrome remembers granted optional host access. Remove it from Chrome extension site access when done. Cross-origin links without an accessible live frame are import-only. Some inaccessible nested/sandboxed frames cannot be enumerated. Document IDs and URLs are checked to prevent accidentally reading a replacement page. A source navigation during an operation causes an error; rescan. Browser-restricted pages cannot be scanned.

## Local test examples

From the distribution directory:

```bash
python3 -m http.server 8765 --directory fixtures
```

Open http://127.0.0.1:8765/wrapper.html. It embeds the synthetic nine-section workbook with a separate mock bridge and an optional remote font. The font is intentionally remote in the *source fixture*; the export removes it. Then try alternate.html (four topics), login.html, server-dependent.html, failed-asset.html and denied-frame.html (localhost is a distinct origin from 127.0.0.1).

See TESTING.md for exact acceptance steps and actual test status. No source content from the private workbook is included.

## Development and dependencies

No build step, no runtime libraries and no third-party code in the installed extension. Python 3 and Node.js 22+ are used solely for tests. Browser test uses Playwright (install separately; not shipped as a runtime dependency). Playwright is Apache-2.0 licensed. The synthetic test materials and source are supplied for your use and modification.

Official references consulted:
- https://developer.chrome.com/docs/extensions/develop/concepts/activeTab
- https://developer.chrome.com/docs/extensions/reference/api/scripting
- https://developer.chrome.com/docs/extensions/develop/concepts/network-requests
- https://developer.chrome.com/docs/extensions/reference/api/downloads
- https://developer.chrome.com/docs/extensions/reference/api/pageCapture
- https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage

## CI

Use the operator-approved [ForgeBridge plan](ci/README.md); GitHub Actions is intentionally absent. Browser acceptance remains mandatory before declaring the release accepted.
