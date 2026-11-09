# Uplozo for Android

On a phone, a form's **Choose file** opens Android's file picker. Uplozo appears there as an app to pick from.
The person picks their file in Uplozo, says what the form asks for (a preset, the form's own instructions pasted
in, or their own limits), and the fixed file goes straight back to the form. Opened from the home screen or
from **Share → Uplozo**, it fixes a file to save or share instead.

Nothing leaves the phone: the app has no internet permission.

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

## Google Play (later)

Needs a Google Play developer account (one-time US$25) in Globlly's name. The workflow already builds a
signed release; Play needs an `.aab` (`./gradlew bundleRelease`), a privacy policy (the website's), the Data
safety form (no data collected, no internet), and screenshots.
