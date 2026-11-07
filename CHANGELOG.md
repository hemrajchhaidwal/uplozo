# Changelog

From 0.6.1 on, each release's notes are on the GitHub Releases page, collected from `changes/` (see changes/README.md). The version number is set by the Release workflow, never by hand.

## 0.6.0 — error reports, feedback, self-healing
- Release gate: merging makes a pre-release; a scheduled live test in the owner's Chrome (Claude in Chrome, `tests/live/CHECKLIST.md`) must pass before the new Publish workflow sends it to the Chrome Web Store.
- Releases: the version is picked by the Release workflow (last tag + 1); pull requests add notes in `changes/` instead of editing the version or CHANGELOG. Only the newest pre-release is tested and published; Publish cancels an older submission still in store review.
- Safety: automated agents treat issue and report text as untrusted; pull requests from user reports or touching privacy/permission/dependency files are labeled for careful review. AUTOMATION_PAT is required.
- "Uplozo DEV" build (`npm run package:dev`): release code plus test hooks (version, settings, reload) for the live test; reports off.
- Anonymous error reports (on by default, off switch in Settings → Privacy): error type, file kind and size range, the field's limits, version and browser. Never files, file names, page addresses or IDs; a filter (`src/lib/telemetry.js`) strips links, emails, paths, file names and long numbers on the device, and the server filters again.
- "Include site names in reports" (off by default; asked on the welcome page): lets the server learn each site's real limits.
- "Not right?" on the fix card and a "Report a problem" page (toolbar menu and Settings), in English and Hindi.
- Community rules: limits several different people's sites stated are published and downloaded by every install (data only, validated); withdrawn automatically if people undo them.
- Crash capture in the background, converter and sandbox pages.
- Backend (`backend/`): Cloudflare Worker + D1 with rate limiting, hourly job that opens/updates/reopens GitHub issues, publishes and withdraws community rules, and deletes old data.
- Automation (`.github/workflows/`): CI on every change, Claude Code fixes issues labeled `auto-fix`/`triage` and opens a pull request, merging releases to the Chrome Web Store, API deploys itself.
- Privacy policy version 2 and updated store disclosures.
- Tests: 50 browser tests (9 new, incl. byte-level checks of everything sent), 88 unit tests, 8 backend logic tests, 10 backend integration tests.

## 0.5.1 — contact details
- Website https://uplozo.globlly.com, support email uplozo@globlly.com and privacy policy at https://uplozo.globlly.com/privacy: in the privacy policy, the store listing, the manifest (homepage link in Chrome's extension details) and the Privacy section of Settings.
- `store/site/`: the privacy policy ready to upload, served at `/privacy`.

## 0.5.0 — Hindi, accessibility, frames, store
- Hindi interface (cards, menu, settings, welcome, converter messages) with a Language setting: Automatic, English, हिन्दी. Store name and description in both languages.
- Reads Hindi instructions and error messages: "20 KB से 50 KB के बीच", "50 केबी से कम", "अधिकतम 2 एमबी", "केवल जेपीजी", Devanagari digits.
- Cards for fields inside frames are shown by the main page, above its banners and overlays; the buttons still act on the field in the frame.
- Accessibility: live regions that stay on the page, focus handling for question cards (and back to the field after), Escape, Alt+Shift+U to reach the card, the timer pauses on hover and focus, high-contrast mode, Import button reachable by keyboard, darker green for 4.5:1 contrast. Checked with axe (WCAG 2.1 AA) on all cards and pages in both languages.
- Fix card stays 15 seconds by default (was 8); 30 seconds added.
- Ask-per-site build (`npm run package:ask`): no site access at install; allow each site from the toolbar menu; settings list allowed sites with "Remove access".
- A second copy of the content script in the same page does nothing (guard).
- Store kit: listing text (English and Hindi), permission justifications, privacy policy page, five screenshots and two promo tiles.
- Tests: 41 browser tests (14 new), 4 for the ask build, 81 unit tests (15 new).

## 0.4.1 — fixes from live testing
- A new pick on a field gets its own retry. Before, once a field had used its one retry, later picks on it were never retried.
- A new pick cancels the watch left over from the previous pick on that field.
- An error message the site writes again (the same text, re-rendered) now counts as a fresh rejection.
- Tests: 27 browser tests, 66 unit tests.

## 0.4.0 — sites that reject files
- Retry once after a site rejects a file: Uplozo watches for about 6 seconds after handing a file over (error text near the field, error banners and live regions, and alert() pop-ups via a small page-world script). If the message states limits ("must be between 20 KB and 50 KB", "should be less than 30 KB", "only JPG"), it fixes your original to those limits and hands it over again.
- Learned rules: limits read from a site's error are saved for that site and field, so the next pick is fixed straight away ("Saved rule for this site").
- When the site's error gives no limits ("Invalid file size"), a card says so instead of guessing.
- Undo and "Upload original" are respected: Uplozo never re-fixes a file you chose to keep.
- File names inside error messages are ignored when reading limits.
- Fields inside web components (open shadow roots) are caught, including the component's own change listener.
- Tests: 26 browser tests (7 new, including a check that the extension makes no network requests), 66 unit tests.

## 0.3.0 — documents and speed
- Speed: big photos are about 10x faster (6 MB JPG: 10 s -> 0.65 s; 10 MB HEIC: 5 s -> about 3 s). Encoding is now synchronous, because Chrome throttles async work in the hidden converter page to about 1 s per step.
- PDF: compress to a size limit (lossless re-save first, then pages saved as images at 150 -> 72 DPI); page picker when a PDF has more pages than allowed; password-protected and damaged PDFs are explained.
- Image -> PDF for PDF-only fields (A4 pages; several images become one PDF).
- PDF -> JPG for image-only fields (first page).
- Word/Excel/PowerPoint/ODF: shrink by recompressing the pictures inside; text and layout untouched; the result is still a valid file.
- Office file in a PDF-only field, or old .doc/.xls/.ppt: a card explains how to Save as PDF / the newer format, and the original is kept.
- Document preset in the "What is this file for?" card now makes a PDF under 1 MB.
- Built-in portal rules file (src/rules/portals.json) with a loader. Entries are used only when marked verified.
- Change button simplified: pick a preset and the original file is fixed again with it.
- Tests: 19 browser tests (6 new for documents), 51 unit tests.

## 0.2.3 — quality checks
- Every fixed image gets a quality score (SSIM, 0 to 1) comparing the saved file with the picture before compression, measured at up to 1024 px. The card shows it in words: Looks the same (0.95+), Slightly softer (0.88–0.95), Visibly softer (below 0.88).
- Below 0.88, a warning card appears before the site gets the file, with Use anyway / Upload original.
- New Preview button on the fixed and warning cards: before and after side by side with type, size and pixels, plus Save a copy.
- Tests: quality unit tests; every browser test now fails if a fixed file scores below 0.88, and saves a before/after shot. New strict-limit (12 KB) warning test.

## 0.2.2
- Fix: upload fields inside frames that a page builds with document.write (online code editors, previews, some portals) were not caught. Uplozo now re-attaches when a frame's document is replaced.
- Cards say JPG instead of JPEG.
- Tested on live sites: the-internet.herokuapp.com, FilePond, Dropzone, W3Schools Try it.

## 0.2.1
- Fix: a large PNG under a size limit was left too big yet shown as fixed. PNGs now switch to JPG when the field allows it (or shrink until they fit).
- Every result is checked against all the field's limits before the card says "Fixed"; otherwise the original is kept and the card explains why.
- Very large images (panoramas, scans) are first brought under 24 megapixels.
- The card now names the real source of the limit (for example "From the page's settings").
- New test: 23833 x 10217 PNG panorama.

## 0.2.0 — phases 1–2
- Catch file picks and drops on any site before the site's code; put fixed files back; Undo.
- Rule detection from saved rules, `accept`, plugin attributes and nearby text.
- On-device image conversion: JPG/PNG/WebP/HEIC, crop, resize, KB-range targeting, JPEG padding for minimums.
- Cards: working, fixed, confirm presets, readability warning, error. Popup and settings page. Welcome page with a practice field.
- 45 unit tests, 10 end-to-end tests.
