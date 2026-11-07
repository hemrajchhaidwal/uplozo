# Uplozo — Chrome extension (v0.6)

Every upload, accepted. Uplozo catches a file when you pick it in any upload field, reads the field's rules, fixes the file on your device, and puts the fixed file back before the website sees it.

## Install (for testing)

1. Unzip `uplozo-extension.zip` (or run `npm run build` and use `dist/`).
2. Open `chrome://extensions`, turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the unzipped folder (the one with `manifest.json`).
4. A welcome tab opens with a practice field. Pick any photo to see it fixed.

## What works in this version

- Catches file picks (`input` and `change` events) and drag-and-drop on any site and frame, before the site's own code.
- Reads rules from: saved rules for the site, the field's `accept`, plugin attributes (`data-max-size`, WPForms-style markup, CF7 `limit-`), and nearby help text ("20 KB to 50 KB", "200 × 230 pixels", "3.5 cm × 4.5 cm", "max 2 MB", "JPG only").
- Converts images on the device: JPG, PNG, WebP, HEIC/HEIF → the allowed type; fixes orientation; strips metadata; crops to shape; resizes; hits a KB range (quality search, then pixel shrink; JPEG minimums reached by padding with a harmless comment block, pixels untouched).
- Cards (closed shadow root): working, fixed (with Undo and Change), confirm presets when rules are unclear, readability warning, error. Light and dark mode, keyboard and screen-reader friendly.
- Popup: on/off per site, recent fixes, saved rules, pause for 1 hour. Settings page: card position, auto-hide, saved rules (remove, export, import), sites turned off, privacy.
- Any failure or a 25-second timeout gives the site the original file, so Uplozo never breaks an upload.

- Documents: PDF compression and page picking, images to PDF, PDF to JPG, shrinking Word/Excel/PowerPoint/ODF files, clear guidance for Office-to-PDF and old formats.
- Built-in portal rules in `src/rules/portals.json` (used only when an entry is marked verified).
- Retry after a site rejects a file (error text, banners or alert pop-ups), learning that site's limits; fields inside web components.

- Hindi and English everywhere (cards, menu, settings, welcome page, error messages). Settings → Language: Automatic (follows the browser), English or हिन्दी. The rule reader also understands Hindi instructions and errors ("20 KB से 50 KB के बीच", "50 केबी से कम", "केवल जेपीजी", Devanagari digits).
- Fields inside frames get their card on the main page, so the outer page's banners and overlays can't cover it, and buttons still act on the field inside the frame.
- Accessibility: announcements through live regions that stay on the page, focus moves into question cards and returns to the field afterwards, Escape closes, Alt+Shift+U jumps to the card, the timer pauses on hover or focus (default 15 s, or 8 s, 30 s, never), high-contrast mode, and a WCAG 2.1 AA check (axe) on every card and page in both languages.
- Two builds: **all sites** (`uplozo-extension.zip`) and **ask per site** (`uplozo-extension-ask-per-site.zip`). The second has no site access at install; the user allows each site from the toolbar menu.

## Not yet (next phases)

- Office to PDF conversion (needs LibreOffice in the browser; too large for v1).
- Fields inside closed shadow roots; sites that use the File System Access picker (`showOpenFilePicker`).
- Verified built-in rules for top portals (`src/rules/portals.json` entries are placeholders until checked against official notices).

## Store

`store/` holds everything for the Chrome Web Store: `LISTING.md` (text in English and Hindi, permission justifications, privacy answers), `privacy-policy.html` (host it and paste the URL), and `images/` (five 1280 × 800 screenshots and two promo tiles, captured with the real extension by `node scripts/store-shots.mjs`).

## Develop

```
npm install
npm run build             # dist/          all-sites build (closed shadow root)
npm run build:ask         # dist-ask/      ask-per-site build
node build.mjs --test     # dist-test/     open shadow root so tests can click cards
node build.mjs --ask --test
npm test                  # 81 unit tests (rule reader incl. Hindi, quality score, error detection, translations)
npm run e2e               # 41 browser tests with the real extension (PROGRESS=1 prints each as it finishes)
npm run e2e:ask           # 4 browser tests for the ask-per-site build
npm run package           # uplozo-extension.zip
npm run package:ask       # uplozo-extension-ask-per-site.zip
npm run package:dev       # uplozo-dev.zip: "Uplozo DEV" test copy for the live Chrome test (tests/live/)
node scripts/store-shots.mjs   # store screenshots and promo tiles
```

Manual check for the ask-per-site build (Chrome's permission prompt can't be automated): load `dist-ask/`, open a form, click the toolbar icon, press "Allow on this site", accept Chrome's prompt, pick a file. It should be fixed without reloading the page.

E2E needs Playwright with Chromium (`NODE_PATH=$(npm root -g)` if installed globally).

## How it fits together

- `src/content.js` — catches picks and drops, detects rules (`src/lib/rules.js`, `src/lib/parse-text.js`), shows cards (`src/ui/card.js`), puts files back.
- `src/background.js` — routes jobs to the offscreen document, relays cards between frames and the main page, handles the shortcut, and (ask build) registers scripts for allowed sites.
- `src/ui/remote.js` — cards for fields in frames, drawn by the main page.
- `src/lib/i18n.js` — every word in English and Hindi.
- `src/offscreen.js` — the hidden converter page. PDF and Office work runs here (`src/lib/docs.js`: pdf.js in a worker, pdf-lib, JSZip).
- `sandbox.html` — image conversion runs in a sandboxed extension page (`src/sandbox.js`, `src/lib/image.js`, `src/lib/quality.js`), because the HEIC decoder needs dynamic code, which Chrome only allows in sandboxed pages.
- Storage: `chrome.storage.local`. Network: only the Uplozo API (`src/lib/reporter.js`): anonymous error reports and feedback out, community rules in. Everything passes `src/lib/telemetry.js` first.
- `backend/`: the API on Cloudflare Workers + D1 (see AUTOMATION.md). `.github/workflows/`: CI, auto-resolve with Claude Code, release to the Chrome Web Store, API deploy.

## Licences

Uplozo code: yours. HEIC decoding uses libheif-js (LGPL-3.0), shipped unmodified as `vendor/libheif-bundle.js` (licence in `vendor/LICENSE-libheif.txt`). PDF: pdf.js (Apache-2.0, `vendor/LICENSE-pdfjs.txt`) and pdf-lib (MIT). Office files: JSZip (MIT). Tests only: axe-core (MPL-2.0), not shipped.
