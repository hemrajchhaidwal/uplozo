# Live Chrome checklist (run before every publish)

The scheduled live-test task works through this list in the owner's everyday Chrome profile with Claude in Chrome. It tests the **Uplozo DEV** copy, which is the release's code plus test hooks, with reports turned off. The owner uses this copy every day, so their settings and learned site limits are backed up first and put back at the end, whatever the verdict. The test hooks answer only on the W3Schools Try-it page.

Every check must pass to publish. A real site that's down or changed counts as **skipped**, not failed. Never submit a form or upload anything for real.

Work only in tabs you open yourself, and close only those. Never touch, read or close the owner's other tabs.

## Setup
1. Open a new tab at https://www.w3schools.com/tags/tryit.asp?filename=tryhtml5_input_type_file.
2. With the JavaScript tool, paste `tests/live/helpers.js`.
3. Run `UZ.dev('status')`.
   - If it times out, the DEV copy isn't loaded or is turned off. **Stop, verdict BLOCKED.**
4. If `version` ≠ the release version:
   1. Run `UZ.dev('reload')`.
   2. Wait 5 s, reload the tab, and paste the helpers again.
   3. If the version still doesn't match, look at `id` in the status reply. Chrome works out an unpacked copy's ID from
      its folder: loaded from /Users/admin/uplozo/dev-build it is `gieaggdfngmafnabpnlfgkgdbplahama`.
      - A different `id` (or none): **verdict BLOCKED**, with the message "Uplozo DEV is loaded from another folder, so
        it never gets the new version. In chrome://extensions: Remove Uplozo DEV, then Load unpacked and choose the
        dev-build folder inside uplozo in your home folder."
      - The same `id`: **verdict BLOCKED**, with the message "Click the reload icon on Uplozo DEV in chrome://extensions".
5. Run `UZ.dev('backup')` and check that the reply has `backup` (not null). If it doesn't: **stop, verdict BLOCKED** ("backup failed"), and change nothing.
   - A backup left by an earlier run that stopped half-way is kept, never replaced, so the owner's own data is what comes back.
6. Run `UZ.dev('reset')`, then `UZ.dev('settings', { autoHideMs: 0 })` so cards stay open for screenshots.
7. Put the test form in the editor and run it: `editor.getDoc().setValue(<contents of tests/live/tryit-form.html>); submitTryit();`. Wait 1.5 s.
8. Create the test photos:
   - `window.big = await UZ.photo('portrait.jpg', 2400, 3200)` (about 3–4 MB)
   - `window.mid = await UZ.photo('portrait-medium.jpg', 900, 1200)` (about 0.5 MB)

## Checks
Pick files with `UZ.pick(id, file)`, wait 4 s, then read `UZ.got()` and take a screenshot.

| # | Do | Pass when |
|---|---|---|
| 1 | `UZ.pick('photo', big)` | `got().photo` is JPEG, 20–50 KB. `UZ.card()` is true and `UZ.cardInFrame()` is false (the card is on the main page). The screenshot shows "Fixed for this field" above any ad. |
| 2 | Click **Undo** on the card | `got().photo.name` is `portrait.jpg` and kb > 1000 (original back) |
| 3 | `UZ.pick('hphoto', big)` | JPEG, 20–50 KB (Hindi instructions read) |
| 4 | `UZ.pick('idp', mid)` | `got().idp` is 20–50 KB, `#iderr` in the frame says OK, and the card shows "From the site's error" |
| 5 | `UZ.pick('att', big)` | Card "What is this file for?" appears with focus on **Fix it** (`document.activeElement` is `UPLOZO-CARD`). Press Shift+Tab, Space (untick Remember), Tab, Return. Then `got().att` is 20–50 KB. |
| 6 | Click inside the card, press **Escape** | Card closes |
| 7 | `UZ.dev('settings', { language: 'hi' })`, reload the tab, set up the form again, `UZ.pick('photo', big)` | Card text is in Hindi: "इस फ़ील्ड के लिए ठीक हो गई" and "वापस लें". Then `UZ.dev('settings', { language: 'auto' })`. |
| 8 | On a fixed card, click **Not right?**, then **Cancel** | The form opens and closes. **Never press Send.** |
| 9 | Open https://the-internet.herokuapp.com/upload. Create a 2400×3200 photo there the same way, then pick it into `#file-upload` | The question card appears. Click **Upload original**. Don't press Upload. |
| 10 | Check `read_console_messages` filtered to "uplozo" | No errors from Uplozo |

## Verdict
- **PASS:** all checks pass (skipped real-site checks are allowed).
- **FAIL:** any check fails. Give the check number, what happened, and a screenshot.
- **BLOCKED:** the DEV copy is missing, the wrong version, or Chrome isn't reachable. Nothing is published.

## Last step, every time (PASS, FAIL, or BLOCKED after step 5)
1. On a W3Schools Try-it tab with the helpers pasted, run `UZ.dev('restore')`.
2. Check that the reply has `ok: true` and `backup: null`, and that `settings` doesn't show `autoHideMs: 0`.
   - If restore fails, say so at the top of the report: "Your Uplozo settings may not be back. Run the live test's last step again or check Uplozo settings."
3. Close the tabs you opened.
