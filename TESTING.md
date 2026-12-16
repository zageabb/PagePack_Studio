# PagePack Studio acceptance

## Actual execution in build environment

Passed:
- Syntax checks for all extension JavaScript files.
- Manifest and requested permissions check.
- Safe filename, sensitive URL detection and UTF-8 decode checks.
- PACK adapter recognition, transformed script syntax, exact bridge removal, distinct export IDs with stable workbook identity and repeated conversion guard for synthetic fixture.
- The same adapter checks against the supplied private local HTML (not shipped).
- No publisher adapter applied to the alternate layout.

Blocked / untested: browser integration run was attempted, but the Chromium launcher pointed at a missing executable. Therefore no live Chrome extension installation, frame discovery, source fetch, UI Save As, actual offline rendering, persistence, backup, print, clipboard or navigation is marked passed. Live iO Academy site not accessed or tested. No functional browser assertion completed.

## Automated checks on Mac

Install Node.js 22+ and Python 3. In the distribution root:

```bash
node tests/static.mjs
npm install --no-save playwright
npx playwright install chromium
node tests/test.cjs
```

Set CHROMIUM to an explicit Chromium executable if necessary. Playwright's bundled Chromium supports extension sideloading; the branded Chrome build might not allow automated extension flags. The browser test uses a disposable profile and generated exports in a temporary folder. It checks the transformation modules inside the actual extension, opens exports offline and exercises interactions, storage and backup. To check your own private local sample as well:

```bash
PRIVATE_SAMPLE="/absolute/path/to/your/workbook.html" node tests/static.mjs
PRIVATE_SAMPLE="/absolute/path/to/your/workbook.html" node tests/test.cjs
```

## Manual end-to-end checklist

Run the fixture server and install the extension according to README.

| Action | Expected |
|---|---|
| Open wrapper.html at 127.0.0.1, click pinned action, scan | Embedded workbook is recommended, main shell distinct |
| Select workbook, check compatibility | PACK adapter, bridge removed, remote font removed, not described as verified |
| Save As, cancel once then save again | Cancellation/error or interrupted state; success only after download completion |
| Import workbook.html directly | Same adapter recognition without portal |
| Disable extension, disconnect network, open saved HTML | Nine sections and Previous/Next work, no auto network requests (DevTools Network) |
| Enter café, quotes, apostrophe and literal angle brackets; reveal answer; rate goal | Controls work, summary shows literal text |
| Reload and close/reopen same file | Last section and answers restored, or visible storage warning |
| Export independently twice | Second starts blank, first retains its state; portal untouched |
| Export answers JSON, import into second copy, confirm | Matching fields restored |
| Import malformed JSON, oversized file, wrong workbook, invalid rating or unknown field | Existing answers remain intact |
| Copy summary and print preview | Copy succeeds or text selectable; summary visible in print |
| alternate.html | Four independent sections, generic candidate, no PACK rewrite |
| login.html | Rejected as login content |
| server-dependent.html and failed-asset.html | Interactive export blocked, reasons shown, snapshot offered |
| denied-frame.html | Distinct-origin frame listed as limited; deny permission; no silent access |
| Navigate source after scanning | Check/save aborts rather than using replacement |
| Disconnect after export and close Studio | Standalone file opens without extension |
| Live site | Only after authorisation: select embedded workbook, test original source or normal-download import; compare all controls offline, check live answers stay untouched |

The tests do not prove safety or compatibility of arbitrary scripts. Do not publish private captured content to GitHub.
