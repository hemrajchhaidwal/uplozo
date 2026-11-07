# Chrome Web Store listing: Uplozo

Copy these into the Chrome Web Store Developer Dashboard. Fields are listed in the order the dashboard asks for them.

Website: https://uplozo.globlly.com
Support email: uplozo@globlly.com
Privacy policy URL: https://uplozo.globlly.com/privacy

Before submitting:

- Upload the `store/site/` folder to the host behind `uplozo.globlly.com`. It serves the policy at `/privacy`.
- Open https://uplozo.globlly.com/privacy in a private window and check it loads.
- Paste the URLs and email into the dashboard fields below.

## Store listing

**Name:** Uplozo

**Homepage URL:** https://uplozo.globlly.com

**Support URL / email:** uplozo@globlly.com (the dashboard's *Support* field also accepts a URL; use https://uplozo.globlly.com once the site has a contact section)

**Summary** (up to 132 characters; the manifest description is used):

> Every upload, accepted. Fixes your photos, signatures and PDFs on your device so upload fields accept them.

**Category:** Tools (alternative: Productivity)

**Language:** English, plus Hindi (हिन्दी). Add the Hindi description under *Add a language*.

### Description (English)

```
Every upload, accepted.

Forms reject files all the time: "Photo must be JPG, 20 KB to 50 KB", "Signature 140 × 60 pixels", "PDF under 1 MB, max 5 pages". Uplozo fixes your file to match, automatically, the moment you pick it, before the website even sees it.

HOW IT WORKS
• Pick a file as usual. No new buttons, any site.
• Uplozo reads the field's rules: allowed types, size in KB, photo size in pixels or cm, number of pages.
• It fixes the file on your device and hands the fixed file to the site.
• A small card shows what changed, with Undo, Preview and a quality score.

WHAT IT CAN FIX
• Photos and signatures: JPG, PNG, WebP and iPhone HEIC to the type the field wants, resized, cropped and compressed to an exact KB range.
• PDFs: compressed under a size limit, with a page picker when a field allows fewer pages.
• Images to PDF and PDF to JPG, when a field only takes one of them.
• Word, Excel and PowerPoint files: pictures inside shrunk to fit a size limit.

SMART WHEN SITES ARE UNCLEAR
• No limits shown? Pick Photo, Signature or Document and Uplozo uses common limits.
• Site rejected the file after upload? Uplozo reads the error ("must be less than 30 KB"), fixes your original again and remembers that site's rule.
• Works in frames, drag-and-drop zones and modern web components.

PRIVATE BY DESIGN
• Your files never leave your device. Nothing is uploaded to Uplozo.
• No accounts, no ads, no tracking.
• Anonymous error reports (never your files, file names or page addresses) help fix problems fast. Turn them off anytime in Settings.
• Faces and content are never changed. Only size, crop, format and compression.

ACCESSIBLE AND IN HINDI
• Full Hindi interface (हिन्दी), and it reads Hindi instructions like "20 KB से 50 KB के बीच".
• Works with screen readers and the keyboard: Alt+Shift+U jumps to the card.

Made for exam, job, visa, bank, college and government forms, and every other upload field.
```

### Description (Hindi, हिन्दी)

```
हर अपलोड, स्वीकार।

फ़ॉर्म अक्सर फ़ाइलें अस्वीकार कर देते हैं: "फ़ोटो JPG में, 20 KB से 50 KB के बीच", "हस्ताक्षर 140 × 60 पिक्सेल", "PDF 1 MB से कम, ज़्यादा से ज़्यादा 5 पेज"। Uplozo फ़ाइल चुनते ही उसे अपने-आप सही बना देता है, वेबसाइट के देखने से पहले ही।

कैसे काम करता है
• हमेशा की तरह फ़ाइल चुनें। कोई नया बटन नहीं, कोई भी साइट।
• Uplozo फ़ील्ड के नियम पढ़ता है: फ़ाइल टाइप, KB में साइज़, पिक्सेल या सेमी में फ़ोटो का साइज़, पेजों की संख्या।
• आपके ही डिवाइस पर फ़ाइल ठीक करके साइट को देता है।
• एक छोटा कार्ड बताता है कि क्या बदला, साथ में "वापस लें", प्रीव्यू और क्वालिटी स्कोर।

क्या-क्या ठीक कर सकता है
• फ़ोटो और हस्ताक्षर: JPG, PNG, WebP और iPhone की HEIC फ़ाइलें, सही टाइप, साइज़, क्रॉप और KB में।
• PDF: साइज़ सीमा के अंदर कंप्रेस, और कम पेज चाहिए तो पेज चुनने का विकल्प।
• इमेज से PDF और PDF से JPG, जब फ़ील्ड सिर्फ़ एक ही लेता हो।
• Word, Excel और PowerPoint फ़ाइलें: अंदर की तस्वीरें छोटी करके साइज़ सीमा में।

जब साइट साफ़ न बताए
• सीमा नहीं लिखी? फ़ोटो, हस्ताक्षर या दस्तावेज़ चुनें।
• अपलोड के बाद साइट ने फ़ाइल लौटा दी? Uplozo एरर संदेश पढ़कर मूल फ़ाइल फिर से ठीक करता है और उस साइट का नियम याद रखता है।

प्राइवेसी
• आपकी फ़ाइलें आपके डिवाइस से बाहर नहीं जातीं। Uplozo पर कुछ भी अपलोड नहीं होता।
• न अकाउंट, न एनालिटिक्स, न ट्रैकिंग।
• चेहरा या सामग्री कभी नहीं बदली जाती।

परीक्षा, नौकरी, वीज़ा, बैंक, कॉलेज और सरकारी फ़ॉर्म के लिए, और हर अपलोड फ़ील्ड के लिए।
```

### Graphics (in `store/images/`)

| Asset | File | Size |
|---|---|---|
| Store icon | `dist/icons/128.png` | 128 × 128 |
| Screenshot 1: fixed card | `screenshot-1-fixed.png` | 1280 × 800 |
| Screenshot 2: question card | `screenshot-2-ask.png` | 1280 × 800 |
| Screenshot 3: PDF page picker | `screenshot-3-pages.png` | 1280 × 800 |
| Screenshot 4: site rejected, retried | `screenshot-4-retry.png` | 1280 × 800 |
| Screenshot 5: Hindi | `screenshot-5-hindi.png` | 1280 × 800 |
| Small promo tile | `promo-small-440x280.png` | 440 × 280 |
| Marquee promo tile | `promo-marquee-1400x560.png` | 1400 × 560 |

The screenshots are real captures of the extension running on a demo form (`scripts/store-shots.mjs`), not mock-ups.

## Privacy practices tab

**Privacy policy URL:** https://uplozo.globlly.com/privacy

**Single purpose:**

> Uplozo has one purpose: when you pick a file in a website's upload field, it changes that file on your device so it meets the field's stated requirements (file type, size and dimensions), and gives the fixed file to the field.

**Permission justifications:**

| Permission | Justification to paste |
|---|---|
| Host permissions (`<all_urls>`) | Upload fields can be on any website the user visits (exam, job, government, bank and other forms). Uplozo must run on the page to catch the file the user picks, read that field's requirements from the page, and put the fixed file back into the same field. Processing happens on the device; no page data is collected or sent. |
| `alarms` | Sends queued error reports in batches about every 30 minutes, and refreshes the downloaded list of site limits about every 6 hours. |
| `storage` | Saves the user's settings, field rules the user chooses to keep, and a short list of recent fixes (type and size only) in local extension storage. |
| `offscreen` | Image, HEIC and PDF conversion uses canvas and WebAssembly in a hidden extension page, so heavy work doesn't run inside the website's page. |
| `scripting`, `activeTab` (ask-per-site version only) | After the user allows a site from the toolbar menu, Uplozo registers its content script for that site only and starts it in the open tab. |

**Remote code:** No, I am not using remote code. All code, including the WebAssembly HEIC decoder and the PDF library, is in the package. The extension downloads one JSON list of field limits (`/v1/rules`). It is plain data, validated before use, and never executed.

**Data usage** (version 0.6 and later). Tick these, with the notes in brackets for your own reference:

- **Personally identifiable information:** yes. Only an email address a user chooses to type into "Report a problem", for a reply.
- **Web history:** yes. Only site names (hostnames, never full addresses) where an upload fix failed, and only if the user turns on "Include site names in reports". Off by default.
- **Website content:** yes. Only the error message a site showed after an upload, and only with "Include site names" on.
- **User activity:** yes. Anonymous daily counts of fixes, undos and retries, and error reports. No identifiers, can be turned off.
- Leave all other types unticked: health, financial, authentication, personal communications, location.

Justification text, if asked:

> Uplozo sends anonymous error reports when fixing a file fails: error type, file kind and size range, and the field's limits. These never include files, file names or page addresses, and users can turn them off. Site names and site error messages are sent only if the user opts in, to learn each site's limits. An email is sent only if the user writes one in a feedback form.

Then tick all three certifications:

- Not sold to third parties.
- Not used for purposes unrelated to the single purpose.
- Not used for creditworthiness or lending.

## If review asks about broad host access

Upload the ask-per-site build instead (`uplozo-extension-ask-per-site.zip`). It has no site access at install. The user allows each site from the toolbar menu, and only those sites can be reached. Everything else is identical.

Reply to the reviewer:

> We also have a version with optional host permissions only. Each site is granted by the user from the action popup. We submitted that version to remove broad access at install.

## Before you publish

- Test both zips on 3 to 5 real portals. Use a test account and never submit a real application while testing.
- Have a native speaker read the Hindi strings in `src/lib/i18n.js`. They were written carefully but not reviewed by one.
- Check the name "Uplozo" for trademark conflicts in India and your other target markets.
