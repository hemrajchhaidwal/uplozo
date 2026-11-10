# Google Play: everything to paste and upload

Images in this folder: `icon-512.png` (app icon), `feature-graphic.png` (1024 × 500), `screenshots/` (phone,
1080 × 1920, in order). Remake them after screen changes: `node scripts/build-android.mjs && node scripts/android-store.mjs`.

The file to upload is the **.aab** from the latest **Android** workflow run on GitHub (Actions → Android → the run →
Artifacts → `uplozo-play-bundle`). It only appears once `scripts/setup-android-signing.sh` has been run.

---

## 1. Developer account (once)

- play.google.com/console → sign up, US$25 once.
- **Organization** account in Globlly's name (recommended): needs a free D-U-N-S number for Globlly
  (dnb.com, a few days to two weeks). The app can then go public straight away.
- **Personal** account: faster to open, but Google first requires a **closed test with at least 12 testers for
  14 days** before the app can be published (Google's rule as of 2026; check the Console, it may change).
- Either way, Google verifies identity (PAN/Aadhaar or company documents) and a phone number.

## 2. Create the app

- App name: **Uplozo: Fix Files for Forms**
- Default language: English (India) – en-IN. Add Hindi – hi-IN as a translation.
- App, Free.
- Package name (fixed forever once uploaded): `com.globlly.uplozo`
- Play App Signing: **on** (the default). Your key from `setup-android-signing.sh` becomes the *upload key*.

## 3. Store listing

**Short description** (80 characters max)

- en: `Fix any file for an online form: size, format, pixels, pages. On your phone.`
- hi: `फ़ॉर्म के लिए कोई भी फ़ाइल ठीक करें: साइज़, फ़ॉर्मेट, पिक्सेल, पेज। फ़ोन पर ही।`

**Full description, English**

```
"File size must be less than 50 KB." "Only PDF allowed." "Image must be 200 × 230 pixels."

Online forms reject files all the time: too big, too small, wrong format, wrong size in pixels, too many pages, or a PDF that's locked with a password. Uplozo fixes the file on your phone so the form accepts it the first time.

HOW IT WORKS
• In any form, tap Choose file (or Upload) and pick "Uplozo – fix file" in the list.
• Choose your file, then tap what the form asks for. Or let Uplozo read the limits: from a screenshot of the form's instructions, from instructions you copied, or pasted in.
• Tap Fix it. The fixed file goes straight back into the form.
Easiest: open the form's website in Uplozo (or share its link to Uplozo). Then every Choose file is fixed to that field's limits automatically, just like the Uplozo Chrome extension on a computer.
Or open Uplozo first, fix the file, and pick it in the form: it's the newest file at the top.

WHAT IT FIXES
• Size: brings a file between the smallest and largest KB the form allows.
• Format: JPG, PNG and PDF. Phone photos in HEIC become JPG.
• Pixels: exact width × height, or a maximum, with smart cropping that keeps faces centred.
• PDFs: shrinks them, keeps only the pages you choose, unlocks password-protected PDFs once you type the password, and puts several files into one PDF.
• Word and Excel files: turns them into PDF.
• Scanned signatures: dark ink on clean white, at the right size.
• Optional: white background, and your name and the photo's date below the photo, when a form asks for it.

PRIVATE BY DESIGN
• Files are fixed on your phone, never on a server. They go only to the form you are filling in.
• No account, no ads, no tracking.
• Your original file is never changed.

ALSO
• English and हिन्दी.
• Works on Android 7.0 and newer, including low-cost phones.
• Recently fixed files are kept inside the app for 30 days, so you can use them in the next form.
• Save your own limits as presets ("SSC photo"), and start from the home-screen shortcuts.

Uplozo is an independent tool by Globlly. It is not affiliated with any government department or exam body.
```

**Full description, Hindi**

```
"फ़ाइल का साइज़ 50 KB से कम होना चाहिए।" "सिर्फ़ PDF।" "इमेज 200 × 230 पिक्सेल की हो।"

ऑनलाइन फ़ॉर्म अक्सर फ़ाइल लौटा देते हैं: बहुत बड़ी, बहुत छोटी, ग़लत फ़ॉर्मेट, ग़लत पिक्सेल, ज़्यादा पेज, या पासवर्ड से लॉक PDF। Uplozo फ़ाइल को आपके फ़ोन पर ही ठीक करता है, ताकि फ़ॉर्म पहली बार में ही ले ले।

कैसे काम करता है
• किसी भी फ़ॉर्म में Choose file (या Upload) दबाएँ और सूची में "Uplozo – फ़ाइल ठीक करें" चुनें।
• अपनी फ़ाइल चुनें, फिर बताएँ फ़ॉर्म क्या माँगता है। या Uplozo को सीमाएँ पढ़ने दें: फ़ॉर्म के निर्देशों के स्क्रीनशॉट से, कॉपी किए गए निर्देशों से, या चिपकाकर।
• "ठीक करें" दबाएँ। ठीक की गई फ़ाइल सीधे फ़ॉर्म में चली जाती है।
या पहले Uplozo खोलकर फ़ाइल ठीक करें, फिर फ़ॉर्म में चुनें: वह सबसे ऊपर, सबसे नई फ़ाइल होगी।
सबसे आसान: फ़ॉर्म की वेबसाइट Uplozo में खोलें (या उसका लिंक Uplozo पर शेयर करें)। फिर हर Choose file फ़ील्ड की सीमाओं के हिसाब से अपने-आप ठीक होगा।

क्या-क्या ठीक करता है
• साइज़: फ़ॉर्म की कम से कम और ज़्यादा से ज़्यादा KB के बीच।
• फ़ॉर्मेट: JPG, PNG और PDF। फ़ोन की HEIC फ़ोटो JPG बन जाती है।
• पिक्सेल: ठीक चौड़ाई × ऊँचाई, चेहरा बीच में रखते हुए।
• PDF: छोटी करना, चुने हुए पेज रखना, पासवर्ड डालने पर लॉक PDF खोलना, कई फ़ाइलों को एक PDF बनाना।
• Word और Excel फ़ाइलें: PDF में बदलना।
• हस्ताक्षर की फ़ोटो: सफ़ेद पर गहरी स्याही, सही साइज़ में।
• फ़ॉर्म माँगे तो: सफ़ेद बैकग्राउंड, और फ़ोटो के नीचे नाम व फ़ोटो की तारीख़।

आपकी प्राइवेसी
• फ़ाइलें आपके फ़ोन पर ही ठीक होती हैं, किसी सर्वर पर नहीं। वे सिर्फ़ उसी फ़ॉर्म में जाती हैं जिसे आप भर रहे हैं।
• न अकाउंट, न विज्ञापन, न ट्रैकिंग।
• आपकी मूल फ़ाइल कभी नहीं बदलती।

Uplozo, Globlly का एक स्वतंत्र टूल है। यह किसी सरकारी विभाग या परीक्षा संस्था से जुड़ा नहीं है।
```

**Other fields**

- App category: **Tools**. Tags: File management, Productivity (pick the closest Play offers).
- Email: uplozo@globlly.com · Website: https://uplozo.globlly.com · Privacy policy: https://uplozo.globlly.com/privacy
- Graphics: app icon `icon-512.png`, feature graphic `feature-graphic.png`, phone screenshots `screenshots/1…7`.
  (Tablet screenshots are optional; skip them.)

## 4. App content (Policy → App content)

| Question | Answer |
|---|---|
| Privacy policy | https://uplozo.globlly.com/privacy |
| Ads | No ads |
| App access | All functionality is available without special access (no login) |
| Content rating | Questionnaire, category "Utility, productivity, communication, or other". Answer **No** to everything (no violence, user content, sharing location, purchases, gambling). Result: Everyone / 3+. |
| Target audience | 13–15, 16–17, 18 and over (students fill forms too). Not designed for children under 13. |
| News app | No |
| Government app | **No** (it is not made by or for a government). |
| Financial features | None |
| Health | No health features |
| Data safety | See below |

**Data safety form**

- Does your app collect or share any of the required user data types? **No.**
  (Files, screenshots and copied text are processed only on the device and never sent to Globlly or anyone else.
  Google's guidance: data processed only on the device is not "collected".)
- The built-in browser: what people type or upload into a website goes to that website, because they chose to send
  it there, as in any browser. Uplozo itself receives none of it. Read Play's Data safety help on browsers and
  user-initiated transfers before answering, in case Google's wording has changed.
- About the text reader: Google ML Kit normally sends diagnostics (device and app info, performance) to Google over
  HTTPS. In Uplozo it is the version built into the app and its sending service is removed from the manifest, so its
  events are dropped. Check the merged manifest after any dependency update (`android/README.md` has the command).
- That's the whole form: with "No", Play shows "No data collected" and "No data shared".
- If asked about encryption or deletion: not applicable, since nothing is collected.

## 5. First release

1. Testing → **Internal testing** → Create release → upload the `.aab` → release name `0.1.N` → Save → Review → Start
   rollout. Add your own Gmail as a tester and install from the opt-in link: this is the real Play build.
2. Personal account only: Testing → **Closed testing** → same `.aab`, add 12+ testers (a Google Group or emails), and
   keep it running 14 days. Ask testers to actually open it.
3. Production → Create release → the same or newer `.aab` → countries: India (add more later) → Review → rollout.
   First review usually takes a few days.

Every later version: push to GitHub, take the new `.aab` from the Android run, and create a new release (the version
code goes up by itself with each run).
