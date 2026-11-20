# Uplozo for Android

On a phone, a form's **Choose file** opens Android's file picker. Uplozo appears there as an app to pick from.
The person picks their file in Uplozo, says what the form asks for (a preset, the form's own instructions pasted
in, or their own limits), and the fixed file goes straight back to the form. Opened from the home screen or
from **Share → Uplozo**, it fixes a file to save or share instead.

Files are fixed on the phone and never sent anywhere except the form. Uplozo's screens and converter are blocked from
the internet; the app's internet permission is used only by its built-in browser (below), to load the forms people
open in it.

## How it is built

| Part | Where | What it does |
|---|---|---|
| Screen | `src/android/app.js`, `app.html` | Choose file, presets, pasted instructions, custom limits, password / page / name-and-date questions, result. English and Hindi, light and dark. Built for Chrome 61 so it opens on any WebView. |
| Converter | `src/android/engine.js` + `src/lib/*` | The same code as the Chrome extension: photos, signatures, HEIC, PDFs (fit, unlock, pick pages, merge), Word/Excel to PDF, face and background cleanup. Needs a WebView of Chrome 80+. |
| App | `android/app/src/main/java/…` | `PickActivity` answers the file picker (`GET_CONTENT`), `MainActivity` the launcher and Share. The page runs in a WebView served from the APK; picked files are streamed to it at `/input/<id>` and returned through a `FileProvider`. |
| Fallback | `NativeImage.kt` | If the phone's WebView is too old for the converter, photos and signatures are fixed by Android itself (size, pixels, JPEG/PNG). The screen says PDFs need a WebView update. |

Phones: Android 7.0 (API 24) and newer, about 97% of phones in use. The converter runs on any phone whose
Android System WebView is updated (Play Store), which is almost all of them.

## Build on a computer

```
npm ci
node scripts/build-android.mjs      # screen + converter into app/src/main/assets/www
node tests/e2e/android.mjs           # tests them in Chromium
cd android && ./gradlew assembleDebug testDebugUnitTest
```

The APK is `android/app/build/outputs/apk/debug/app-debug.apk`. Needs JDK 21 and the Android SDK (platform 36).

## Test APKs from GitHub

Every push that touches the app runs the **Android** workflow: tests, then a signed APK on the **android-test**
release (`https://github.com/<owner>/<repo>/releases/tag/android-test`). Open that page on the phone, tap the
newest `uplozo-0.1.N.apk`, and allow "Install unknown apps" for the browser when Android asks.

Run `bash scripts/setup-android-signing.sh` once on your Mac first. It makes the signing key (kept in
`Documents/Uplozo signing key (keep safe)`, back it up) and gives it to GitHub, so each new test APK installs over
the last one. Without it, APKs are debug-signed and you must uninstall before installing a newer one.

## What to check on a phone

1. Chrome, any site with a file field (for example https://uplozo.globlly.com/try): **Choose file**. Uplozo is in
   the list. On Android 13+ Chrome may first show the photo picker for picture-only fields: tap **Browse** (or ⋮ →
   Browse), then Uplozo in the side menu.
2. Photo preset on a camera photo: the form receives a 200 × 230 JPG of 20–50 KB.
3. Locked e-Aadhaar PDF into a PDF field: password asked once, the form gets an unlocked PDF.
4. Two PDFs or photos into a PDF field: one PDF.
5. Word file into a PDF field: a PDF.
6. Home-screen icon: the first time, a short guide shows where Uplozo is in a form's picker ("Practice on a test
   form" opens /try). Fix a photo: it is saved in Pictures › Uplozo and is the newest photo in the form's picker;
   a PDF goes to Download › Uplozo and is first under Recent. Android 7–9 asks once for storage access.
   **Share** and **Save somewhere else** still work.
7. Settings → "Keep a copy of files fixed for a form" (off by default, so unlocked Aadhaar PDFs don't pile up).
8. Phone in Hindi: the screen is in Hindi; Settings → Language switches it.
9. An older phone (Android 7–9) if you have one.
10. Press and hold the Uplozo icon: three shortcuts; "Fix a photo" opens the file picker straight away.
11. After a fix, "Fix another file": the file is under "Recently fixed". From a form, its "Use" button fills the form.
12. Take a screenshot of a form's upload instructions, open Uplozo from the form, tap **Read limits from a screenshot**.
13. Copy a form's instructions, then open Uplozo: it offers the copied limits.
14. Home screen → open a form's website (try uplozo.globlly.com/try): tap Choose file on the Photograph field, pick
    a camera photo: it is fixed without any tap and the page says "Accepted". Also: share a link from Chrome to
    Uplozo ("Open form in Uplozo"), a PDF field, a site's download link, and a Google sign-in button.
15. **Take photo**: next to Choose file. The phone's camera app takes the picture (Uplozo needs no camera
    permission) and it is fixed like a chosen photo. On a PDF field it adds a page. A website field that asks for the
    camera (`capture`) opens it straight away.
16. Android 15 or 16 phone: the top bar and the bottom buttons stay clear of the status bar, the navigation bar and
    the keyboard, in light and dark mode (app screen and browser).

17. **Quick settings button** (Android 7+): on the home screen, "Add Uplozo to quick settings" › Add (Android 13+ asks
    once; older phones show the steps). In Chrome on /try, swipe down from the top and tap **Uplozo**: the file list
    opens straight away. Fix a photo, tap **Back to the form**: Chrome is back, and on Choose file the fixed photo is
    the first one. Checked on a OnePlus Nord CE 2 (Android 13): accepted, 46.5 KB, 200 × 230.
18. **From Chrome's Share menu**: ⋮ › Share › (More) › **Open form in Uplozo** opens the same page in Uplozo's browser,
    with a note to log in again there. On phones whose share sheet shows direct-share targets (Pixel, Samsung) it can
    also appear in the top row; ColorOS lists it among the apps.

## Also in the app

- **Recently fixed files** (home screen): up to 12, 30 days, app-private storage. From a form, "Use" hands one
  straight back; only types the form accepts are listed.
- **Photo switches**: white background, name and date below the photo (also turned on by pasted instructions).
- **Several pictures at once**, each fixed to the same limits (several files into a PDF field still become one PDF).
- **Quality warning** when a picture had to lose detail or came out very small, like the extension's card.
- **"Not right? Tell us"**: opens email to uplozo@globlly.com with the limits and sizes, never the file or its name.
- **Home-screen shortcuts** (press and hold the icon): Fix a photo, Fix a signature, Make a PDF.

- **Read limits from a screenshot**: Google ML Kit's English and Hindi text readers, built into the app (about 12 MB
  more per phone; works offline and without Google Play). Several uploads in one screenshot are split
  (`src/lib/sections.js`) and the person picks which one. A PDF-only form skips the photo parts by itself.
- **Copied instructions**: when Uplozo comes to the front within 5 minutes of a copy, the copied text is checked once;
  limits found are offered ("Use the limits you copied?"). Settings can turn this off.
- **My presets**: Custom limits or pasted instructions saved under a name (up to 12), shown only where the form's
  file types fit.

- **Uplozo's browser** (`BrowserActivity`): open a form's website from the home screen, or share a link to Uplozo.
  `assets/inject/page.js` (built from `src/android/page.js`, the extension's own field reader) runs in every page
  and frame; when a file field is tapped it reports the field's limits, and the file chooser opens Uplozo's screen
  with them: the file is picked, fixed without a tap, and handed to the form. Limits the person changes are
  remembered for that site's field. Downloads, UPI and other app links, Google sign-in (sent to Chrome, because
  Google blocks it in apps) and broken certificates (refused) are handled. Settings → "Sign out of websites opened
  in Uplozo" clears cookies, storage and remembered limits.

ML Kit brings Google's usage logging. The manifest removes its sending service
(`TransportBackendDiscovery`), so its events have no backend and are dropped. After changing dependencies, check
that `grep -n TransportBackendDiscovery android/app/build/intermediates/merged_manifest/release/*/AndroidManifest.xml`
prints nothing.

## Google Play

Everything to paste and upload is in `android/store/PLAY.md`, with the icon, feature graphic and screenshots
beside it. The Android workflow builds the `.aab` for Play once the signing key is set up.
