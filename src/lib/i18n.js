// All words Uplozo shows, in English and Hindi. One module for every page, card and converter.
// A value is a string with {name} slots, or a function for plurals and word order.
// Hindi uses Western digits (as most Indian portals do) and keeps file terms like JPG, PDF and KB.

const plural = (n, one, many) => (n === 1 ? one : many);

const en = {
  // Shared
  upload: 'Upload', close: 'Close', gotIt: 'Got it', uploadOriginal: 'Upload original', settings: 'Settings',
  kind_photo: 'Photo', kind_signature: 'Signature', kind_document: 'Document',
  pages: (v) => v.n + plural(v.n, ' page', ' pages'),
  upToPages: (v) => 'up to ' + v.n + plural(v.n, ' page', ' pages'),
  under: 'under {x}', atLeastKB: 'at least {n} KB',

  // Cards
  preview: 'Preview', hidePreview: 'Hide preview', originalFile: 'Original file', fixedFile: 'Fixed file',
  before: 'Before', after: 'After', saveCopy: 'Save a copy',
  enlarged: 'The fixed file is small, so it’s shown enlarged with its real pixels. ',
  scoreNote: 'Quality score {s} of 1 compares the saved file with the picture before compression.',
  q_good: 'Looks the same', q_ok: 'Slightly softer', q_poor: 'Visibly softer',
  working: 'Fitting your file…', makingIt: 'Making it {what}', safeHere: 'Your file is fixed on this device and never uploaded to Uplozo.',
  fixedTitle: 'Fixed for this field', readyToSubmit: '{field} · ready to submit', fileFixed: 'File fixed',
  pagesAsImages: 'pages saved as images', undo: 'Undo', change: 'Change',
  manyFixed: (v) => v.n + ' files fixed',
  src_saved: 'Saved rule for this site', src_builtin: 'Uplozo’s rule for this portal', src_text: 'From the page’s instructions',
  src_plugin: 'From the page’s settings', src_accept: 'From the field’s settings', src_preset: 'You chose this',
  src_fallback: 'No limits shown: made it lighter', src_error: 'From the site’s error',
  src_community: 'Learned from other users on this site',
  src_opener: 'From the limits next to the link you clicked',
  notRight: 'Not right?', fbTitle: 'What went wrong?', fb_rejected: 'The site still rejected it', fb_looks_bad: 'It looks bad or unreadable',
  fb_wrong_size: 'Wrong size, type or pixels', fb_not_caught: 'Uplozo didn’t fix a file it should have', fb_idea: 'An idea or request', fb_other: 'Something else',
  fbNote: 'Anything else? (optional) Shown on our public bug tracker, so don’t include personal details.', fbIncludeSite: 'Include this site’s name ({host})',
  fbSend: 'Send', fbCancel: 'Cancel', fbThanks: 'Thanks. Your report was sent; it helps fix this for everyone.', fbQueued: 'Saved. It will be sent when you’re back online.',
  fbNoFile: 'Your file is never sent, only its type, size and the field’s limits.',
  reportProblem: 'Report a problem', fbPageTitle: 'Report a problem', fbPageLead: 'Tell us what went wrong. We read every report, and many are fixed automatically within days.',
  fbEmail: 'Your email (optional)', fbEmailWhy: 'Only if you want a reply. We also write once when it’s fixed.', fbWhat: 'What happened?', fbSite: 'Website (optional)', fbSiteWhy: 'The site’s name helps us fix its limits. Never the full address.',
  fbSent: 'Sent. Thank you!', fbFail: 'Couldn’t send right now. Saved, and will be sent automatically later.',
  cleanup: 'Clean up photos and signatures', cleanupWhy: 'Signatures and thumb impressions become dark ink on white paper, cropped close. Passport-style photos are centred on the face, with a white background when the page asks for one. All on this computer. Turn off to only resize.',
  cleaned_background: 'White background, as the page asks', cleaned_face: 'Centred on the face',
  cleaned_stamp: 'Name and photo date added below', stampTitle: 'Add your name and the photo date?', stampWhy: 'This field asks for the name and the date the photo was taken, written below the photo.', stampName: 'Name (as on the form)', stampDate: 'Date the photo was taken', stampDateFound: 'Date read from the photo. Change it if it is wrong.', stampDateMissing: 'This photo doesn’t say when it was taken. Enter the date yourself.', stampRemember: 'Remember my name on this computer', stampAdd: 'Add and fix', stampSkip: 'Without name and date', stampNeedName: 'Enter your name.', stampNeedDate: 'Enter the date the photo was taken.', stampFutureDate: 'This date is in the future. Enter the date the photo was taken.', photoName: 'Name for photos', photoNameWhy: 'Printed under photos when a form asks for name and date. Kept only on this computer.',
  cleanedInk: 'Cleaned: white paper, dark ink, cropped', cleanedThumb: 'Cleaned: white paper, dark print, cropped',
  telemetry: 'Send anonymous error reports', telemetryWhy: 'When fixing a file fails, Uplozo sends the error, file type and size range, and the field’s limits. Never your file, its name, or the page address.',
  shareSites: 'Include site names in reports', shareSitesWhy: 'Lets Uplozo learn each site’s real limits and fix them for everyone. Only the site’s name (like example.com).',
  remoteRules: 'Use limits learned from other users', remoteRulesWhy: 'Downloads a list of field limits once in a while. Nothing about you is sent.',
  improveTitle: 'Help make Uplozo better', improveLead: 'Uplozo sends anonymous error reports so problems get fixed quickly: never your files, file names or page addresses. You can turn this off in Settings.',
  improveSites: 'Also include the names of sites where fixing failed, so their limits can be fixed for everyone.',
  askTitle: 'What is this file for?', askWhy: 'This field didn’t say its limits.', askLabel: 'Choose what this file is for',
  justLighter: 'Just lighter', pdfUnder1MB: 'PDF · under 1 MB', jpgUnder1MB: 'JPG · under 1 MB', jpgUnder500: 'JPG · under 500 KB',
  remember: 'Remember for this site', fixIt: 'Fix it',
  worseTitle: 'This file may look worse', smallTitle: 'This file will be very small',
  worseWhy: 'To fit the limits, it lost detail (quality score {s} of 1). Check the preview before you upload.',
  smallWhy: 'At {kb} and {w}×{h} px, text or a face may be hard to read.', useAnyway: 'Use anyway',
  keepUpTo: (v) => 'Keep up to ' + v.n + plural(v.n, ' page', ' pages'),
  pdfHas: 'This PDF has {p} pages. This field allows {n}.', showingFirst: ' Showing the first {k}.',
  page: 'Page {i}', keepPage: 'Keep page {i}', selected: '{n} of {m} selected', keepThese: 'Keep these pages', choosePages: 'Choose pages to keep',
  retryTitle: 'The site asked for a different file', siteSaidQuote: 'The site said: “{t}”', fixingAgain: 'Fixing your original again with these limits…',
  rejectedTitle: 'The site didn’t accept the file', rejectedWhy: 'It didn’t say which limits it needs, so Uplozo can’t fix it automatically.',
  originalKept: 'Your original file was kept.',
  reachCard: 'Press Alt+Shift+U to reach the Uplozo card.',

  // Content script
  noAnswer: 'No answer from the converter.', tooLong: 'Fixing took too long, so your original file was kept.',
  oldOfficeTitle: 'This old Office file can’t be changed here', oldFormat: '{name} uses an old format.',
  openInOffice: 'Open it in Word, Excel or PowerPoint', saveAsPdf: 'File → Save as → PDF',
  saveAsNew: 'File → Save as → the newer format (.docx, .xlsx or .pptx)', pickNewFile: 'Pick the new file here',
  needsPdfTitle: 'This field needs a PDF', officeNoPdf: 'Office files can’t be turned into PDF here yet.',
  openFileInOffice: 'Open the file in Word, Excel or PowerPoint', pickNewPdf: 'Pick the new PDF here',
  couldntFix: 'Couldn’t fix this file', couldntFit: 'Couldn’t fit this file',

  // Converter
  heicUnreadable: 'This HEIC file could not be read.', noImages: 'This field doesn’t accept images.',
  imgTooBig: 'This image can’t get under {max} KB without losing too much detail.',
  imgTooSmall: 'This image can’t reach {min} KB as {type}.',
  pdfTooSmall: 'This PDF can’t be brought up to {min} KB.',
  imgOutside: (v) => 'The result is ' + v.kb + ' KB, outside the ' + (v.min != null ? v.min + '–' : 'up to ') + v.max + ' KB this field allows.',
  imgPixels: 'This image can’t be made {w}×{h} px.', imgType: 'This field doesn’t accept {type} files.',
  pdfNeedsPassword: 'This PDF is locked with a password.', pdfWrongPassword: 'That password didn’t open the PDF.', pdfDamagedNamed: '{name} couldn’t be opened. It may be damaged.', mergeTooManyPages: 'Together these files make {p} pages; the field allows {n}.', cleaned_unlocked: 'Unlocked on this computer (password not kept)', cleaned_merged: 'Joined {n} files into one PDF, in the order picked', pickPageTitle: 'Which page should be the picture?', pickPageWhy: 'This field needs a picture, and the PDF has {p} pages. ', usePage: 'Use page {i}', useThisPage: 'Use this page', pwTitle: 'Enter the PDF password', pwWhy: '{name} is locked, so the form can’t read it. Uplozo unlocks it here and makes an unlocked copy.', pwLabel: 'Password', pwHint: 'e-Aadhaar: the first 4 letters of your name in CAPITALS and your birth year, e.g. ASHA1999.', pwShow: 'Show password', pwUnlock: 'Unlock and fix', pwWrong: 'That password didn’t work. Check capitals and try again.', pwNeed: 'Enter the password.', pwSafe: 'The password is used only on this computer and never saved or sent.', addTitle: 'Add your other documents?', addWhy: 'This field wants everything in one PDF. Pick the other files (PDF or photos): they are joined after this one, in name order.', addBtn: 'Add files', addSkip: 'Just this file',
  pdfDamaged: 'This PDF couldn’t be opened. It may be damaged.', pdfLocked: 'This PDF is password-protected, so it can’t be changed here.',
  pdfTooBig: 'This PDF can’t get under {max} KB and stay readable. Try fewer pages.', pdfImageFail: 'An image couldn’t be added to the PDF.',
  imagesPdfTooBig: 'These images can’t fit in one PDF under {kb} KB.',
  officeDamaged: 'This file couldn’t be opened. It may be damaged or password-protected.',
  officeUnreadable: 'This file couldn’t be read. It may be damaged or saved in an older format.', officeEmpty: 'This file has nothing to put in a PDF.', officeBlank: 'The PDF came out blank, so it wasn’t used.', officeTooManyPages: 'This file makes {p} pages; the field allows {n}.', officePdfTooBig: 'Even as a compact PDF this file is over {max} KB.', cleaned_officePdf: 'Made into a PDF on this computer: check that it looks right', firstPage: 'First page', checkPdfNote: 'Made on this computer from your file. Fonts and spacing can differ a little from Word or Excel; if something looks wrong, use Save as PDF in Word or Excel instead.',
  officeNoPics: 'This file has no pictures to shrink and is still {kb} KB. Try saving it as PDF.',
  officeStillBig: 'Even with smaller pictures this file is {kb} KB, over the {max} KB limit. Try saving it as PDF.',
  unknownJob: 'Unknown job.', convNoStart: 'The converter could not start.', convFailed: 'Something went wrong while fixing this file.',

  // Popup
  st_on: 'On', st_off: 'Off', st_paused: 'Paused', st_offHere: 'Off here',
  cantRun: 'Uplozo can’t run on this page. Open a website with an upload form.', thisSite: 'This site',
  fixedHereCount: (v) => v.n + plural(v.n, ' file', ' files') + ' fixed here recently', noneFixedHere: 'No files fixed here yet',
  fixOnSite: 'Fix uploads on this site', recentHere: 'Recent fixes here', rulesHere: 'Rules saved for this site',
  nothingYet: 'Nothing yet. Pick a file in any upload field.', noRulesYet: 'None yet. Rules you pick are saved here.',
  pauseHour: 'Pause everywhere for 1 hour', resumeNow: 'Resume now', neverLeave: 'Your files never leave this device',
  ago_now: 'now', ago_min: '{n} min', ago_h: '{n} h',
  needAccess: 'Uplozo isn’t allowed on this site yet.', allowSite: 'Allow on this site',
  allowedSite: 'Allowed. Uplozo is ready on this page.',
  allowedSites: 'Sites you allowed', noneAllowed: 'None yet. Open a site with an upload form and allow Uplozo from the toolbar icon.', removeAccess: 'Remove access', removeAccessFor: 'Remove access for {host}',

  // Settings
  setTitle: 'Uplozo settings', general: 'General', autoFix: 'Fix uploads automatically', autoFixWhy: 'On every site, unless you turn a site off.',
  language: 'Language', languageWhy: 'For cards, this menu and settings.', lang_auto: 'Automatic (browser language)',
  cardPos: 'Card position', cardPosWhy: 'Cards still move if they would cover the form.', bottomRight: 'Bottom right', bottomLeft: 'Bottom left',
  hideAfter: 'Hide the fix card after', hideAfterWhy: 'Hovering over the card or moving focus into it keeps it open.',
  sec8: '8 seconds', sec15: '15 seconds', sec30: '30 seconds', never: 'Never',
  savedRules: 'Saved rules', exportBtn: 'Export', importBtn: 'Import',
  th_site: 'Site', th_field: 'Field', th_type: 'Type', th_size: 'File size', th_pixels: 'Photo size', th_remove: 'Remove',
  noSavedRules: 'No saved rules yet. When you pick a preset and tick “Remember for this site”, it shows up here.',
  upTo: 'up to', remove: 'Remove', removeRuleFor: 'Remove rule for {field} on {host}',
  sitesOff: 'Sites turned off', noneOff: 'None. Uplozo is on everywhere.', turnBackOn: 'Turn back on',
  privacy: 'Privacy', privacyLead: 'Uplozo fixes files inside your browser. Your files, their names and the addresses of pages you visit are never sent to Uplozo or anyone else.',
  flowLabel: 'Your file goes from you, through your browser, to the website you chose',
  flowYou: 'Your file', flowBrowser: 'Your browser fixes it', flowSite: 'The website you chose',
  priv1: 'No accounts, no ads, no tracking across sites or days.', priv2: 'Photos are only resized, cropped, converted or compressed. Faces and content are never changed.',
  contact: 'Questions or problems: {email}', fullPolicy: 'Full privacy policy', website: 'Website',
  priv3: 'Rules you save stay on this computer.', clearAll: 'Delete all saved rules and history',
  notExport: 'That file isn’t an Uplozo rules export.', imported: 'Rules imported.', confirmClear: 'Delete all saved rules and recent history? Your settings stay.',
  cleared: 'Saved rules and history deleted.', shortcut: 'Keyboard shortcut', shortcutWhy: 'Alt+Shift+U moves focus to the card on the page, so you can reach Undo without a mouse.',

  // Welcome
  welcomeTitle: 'Welcome to Uplozo', ready: 'Installed · you’re ready', hero: 'Every upload, accepted.',
  lead: 'When a form asks for a file, Uplozo reads its rules and fixes your photo or signature to match, before the site even sees it.',
  step1: 'Pick a file as usual', step1b: 'No new buttons to learn. Any form, any site.',
  step2: 'Uplozo fixes it to fit', step2b: 'File type, size in KB and photo size. A small card shows what changed, with Undo.',
  step3: 'Your files stay with you', step3b: 'Files are fixed in your browser and never uploaded to Uplozo.',
  tryNow: 'Try it now', practiceSig: 'Practice signature', practiceHelp: 'JPG only · 10 KB to 20 KB · 140 × 60 pixels',
  practicePick: 'Pick any photo or image to see it fixed.', accepted: 'Accepted: {name} · {kb} KB', wouldReject: 'This field would reject: {name} · {kb} KB',
  turnOffHint: 'You can turn Uplozo off for any site from the toolbar icon.', openSettings: 'Open settings',
};

const hi = {
  upload: 'अपलोड', close: 'बंद करें', gotIt: 'ठीक है', uploadOriginal: 'मूल फ़ाइल अपलोड करें', settings: 'सेटिंग्स',
  kind_photo: 'फ़ोटो', kind_signature: 'हस्ताक्षर', kind_document: 'दस्तावेज़',
  pages: (v) => v.n + ' पेज',
  upToPages: (v) => 'ज़्यादा से ज़्यादा ' + v.n + ' पेज',
  under: '{x} से कम', atLeastKB: 'कम से कम {n} KB',

  preview: 'प्रीव्यू', hidePreview: 'प्रीव्यू छिपाएँ', originalFile: 'मूल फ़ाइल', fixedFile: 'ठीक की गई फ़ाइल',
  before: 'पहले', after: 'बाद में', saveCopy: 'एक कॉपी सेव करें',
  enlarged: 'ठीक की गई फ़ाइल छोटी है, इसलिए उसे असली पिक्सेल के साथ बड़ा करके दिखाया गया है। ',
  scoreNote: 'क्वालिटी स्कोर {s} (1 में से) बताता है कि सेव की गई फ़ाइल, कंप्रेस करने से पहले की तस्वीर से कितनी मिलती है।',
  q_good: 'पहले जैसी दिखती है', q_ok: 'थोड़ी धुंधली', q_poor: 'साफ़ तौर पर धुंधली',
  working: 'आपकी फ़ाइल ठीक की जा रही है…', makingIt: 'इसे {what} बनाया जा रहा है', safeHere: 'आपकी फ़ाइल इसी डिवाइस पर ठीक होती है और कभी Uplozo पर अपलोड नहीं होती।',
  fixedTitle: 'इस फ़ील्ड के लिए ठीक हो गई', readyToSubmit: '{field} · सबमिट के लिए तैयार', fileFixed: 'फ़ाइल ठीक हो गई',
  pagesAsImages: 'पेज इमेज के रूप में सेव हुए', undo: 'वापस लें', change: 'बदलें',
  manyFixed: (v) => v.n + ' फ़ाइलें ठीक हुईं',
  src_saved: 'इस साइट का सेव किया गया नियम', src_builtin: 'इस पोर्टल के लिए Uplozo का नियम', src_text: 'पेज पर लिखे निर्देशों से',
  src_plugin: 'पेज की सेटिंग से', src_accept: 'फ़ील्ड की सेटिंग से', src_preset: 'आपने यह चुना',
  src_fallback: 'कोई सीमा नहीं बताई गई: फ़ाइल हल्की कर दी', src_error: 'साइट के एरर संदेश से',
  src_community: 'इस साइट पर दूसरे उपयोगकर्ताओं से सीखा गया',
  src_opener: 'आपने जिस लिंक पर क्लिक किया, उसके पास लिखी सीमा से',
  notRight: 'सही नहीं हुआ?', fbTitle: 'क्या गड़बड़ हुई?', fb_rejected: 'साइट ने फिर भी फ़ाइल अस्वीकार की', fb_looks_bad: 'फ़ाइल ख़राब या पढ़ने लायक नहीं दिखती',
  fb_wrong_size: 'साइज़, टाइप या पिक्सेल ग़लत', fb_not_caught: 'Uplozo ने वह फ़ाइल ठीक नहीं की जो उसे करनी चाहिए थी', fb_idea: 'कोई सुझाव या माँग', fb_other: 'कुछ और',
  fbNote: 'और कुछ? (वैकल्पिक) यह हमारे सार्वजनिक बग ट्रैकर पर दिखता है, इसलिए अपनी निजी जानकारी न लिखें।', fbIncludeSite: 'इस साइट का नाम शामिल करें ({host})',
  fbSend: 'भेजें', fbCancel: 'रद्द करें', fbThanks: 'धन्यवाद। आपकी रिपोर्ट भेज दी गई; इससे सबके लिए यह ठीक करने में मदद मिलती है।', fbQueued: 'सेव हो गई। इंटरनेट आने पर भेज दी जाएगी।',
  fbNoFile: 'आपकी फ़ाइल कभी नहीं भेजी जाती, सिर्फ़ उसका टाइप, साइज़ और फ़ील्ड की सीमाएँ।',
  reportProblem: 'समस्या बताएँ', fbPageTitle: 'समस्या बताएँ', fbPageLead: 'बताइए क्या गड़बड़ हुई। हम हर रिपोर्ट पढ़ते हैं, और कई समस्याएँ कुछ ही दिनों में अपने-आप ठीक हो जाती हैं।',
  fbEmail: 'आपका ईमेल (वैकल्पिक)', fbEmailWhy: 'सिर्फ़ तभी, जब आप जवाब चाहते हैं। ठीक होने पर हम एक बार ईमेल करेंगे।', fbWhat: 'क्या हुआ?', fbSite: 'वेबसाइट (वैकल्पिक)', fbSiteWhy: 'साइट के नाम से हमें उसकी सीमाएँ ठीक करने में मदद मिलती है। पूरा पता कभी नहीं।',
  fbSent: 'भेज दिया गया। धन्यवाद!', fbFail: 'अभी भेजा नहीं जा सका। सेव हो गया है, बाद में अपने-आप भेज दिया जाएगा।',
  cleanup: 'फ़ोटो और हस्ताक्षर साफ़ करें', cleanupWhy: 'हस्ताक्षर और अँगूठे के निशान सफ़ेद कागज़ पर गहरी स्याही बन जाते हैं, पास से कटे हुए। पासपोर्ट जैसी फ़ोटो चेहरे पर केंद्रित होती है, और पेज कहे तो पीछे सफ़ेद। सब इसी कंप्यूटर पर। सिर्फ़ साइज़ बदलना हो तो बंद करें।',
  cleaned_background: 'पेज के कहे अनुसार सफ़ेद बैकग्राउंड', cleaned_face: 'चेहरे पर केंद्रित',
  cleaned_stamp: 'नीचे नाम और फ़ोटो की तारीख़ जोड़ी', stampTitle: 'अपना नाम और फ़ोटो की तारीख़ जोड़ें?', stampWhy: 'यह फ़ील्ड फ़ोटो के नीचे नाम और फ़ोटो खिंचने की तारीख़ माँगता है।', stampName: 'नाम (जैसा फ़ॉर्म में है)', stampDate: 'फ़ोटो खिंचने की तारीख़', stampDateFound: 'तारीख़ फ़ोटो से ली गई है। ग़लत हो तो बदलें।', stampDateMissing: 'इस फ़ोटो में खिंचने की तारीख़ नहीं है। तारीख़ ख़ुद भरें।', stampRemember: 'मेरा नाम इस कंप्यूटर पर याद रखें', stampAdd: 'जोड़ें और ठीक करें', stampSkip: 'नाम और तारीख़ के बिना', stampNeedName: 'अपना नाम भरें।', stampNeedDate: 'फ़ोटो खिंचने की तारीख़ भरें।', stampFutureDate: 'यह तारीख़ आगे की है। फ़ोटो खिंचने की तारीख़ भरें।', photoName: 'फ़ोटो के लिए नाम', photoNameWhy: 'जब फ़ॉर्म नाम और तारीख़ माँगे तो फ़ोटो के नीचे छपता है। सिर्फ़ इसी कंप्यूटर पर रहता है।',
  cleanedInk: 'साफ़ किया: सफ़ेद कागज़, गहरी स्याही, पास से कटा', cleanedThumb: 'साफ़ किया: सफ़ेद कागज़, गहरा निशान, पास से कटा',
  telemetry: 'गुमनाम एरर रिपोर्ट भेजें', telemetryWhy: 'फ़ाइल ठीक न हो पाने पर Uplozo एरर, फ़ाइल का टाइप, साइज़ की रेंज और फ़ील्ड की सीमाएँ भेजता है। आपकी फ़ाइल, उसका नाम या पेज का पता कभी नहीं।',
  shareSites: 'रिपोर्ट में साइट का नाम शामिल करें', shareSitesWhy: 'इससे Uplozo हर साइट की असली सीमाएँ सीखकर सबके लिए ठीक कर पाता है। सिर्फ़ साइट का नाम (जैसे example.com)।',
  remoteRules: 'दूसरे उपयोगकर्ताओं से सीखी गई सीमाएँ इस्तेमाल करें', remoteRulesWhy: 'कभी-कभी फ़ील्ड की सीमाओं की सूची डाउनलोड करता है। आपके बारे में कुछ नहीं भेजा जाता।',
  improveTitle: 'Uplozo को बेहतर बनाने में मदद करें', improveLead: 'Uplozo गुमनाम एरर रिपोर्ट भेजता है ताकि समस्याएँ जल्दी ठीक हों: आपकी फ़ाइलें, फ़ाइल के नाम या पेज के पते कभी नहीं। आप इसे सेटिंग्स में बंद कर सकते हैं।',
  improveSites: 'जिन साइटों पर फ़ाइल ठीक नहीं हो पाई, उनका नाम भी भेजें, ताकि सबके लिए उनकी सीमाएँ ठीक की जा सकें।',
  askTitle: 'यह फ़ाइल किसलिए है?', askWhy: 'इस फ़ील्ड ने अपनी सीमाएँ नहीं बताईं।', askLabel: 'चुनें कि यह फ़ाइल किसलिए है',
  justLighter: 'बस हल्की करें', pdfUnder1MB: 'PDF · 1 MB से कम', jpgUnder1MB: 'JPG · 1 MB से कम', jpgUnder500: 'JPG · 500 KB से कम',
  remember: 'इस साइट के लिए याद रखें', fixIt: 'ठीक करें',
  worseTitle: 'यह फ़ाइल पहले से ख़राब दिख सकती है', smallTitle: 'यह फ़ाइल बहुत छोटी हो जाएगी',
  worseWhy: 'सीमाओं में लाने के लिए इसकी बारीकी कम हुई (क्वालिटी स्कोर {s}, 1 में से)। अपलोड करने से पहले प्रीव्यू देख लें।',
  smallWhy: '{kb} और {w}×{h} px पर लिखावट या चेहरा पढ़ना मुश्किल हो सकता है।', useAnyway: 'फिर भी इस्तेमाल करें',
  keepUpTo: (v) => 'ज़्यादा से ज़्यादा ' + v.n + ' पेज रखें',
  pdfHas: 'इस PDF में {p} पेज हैं। यह फ़ील्ड {n} पेज लेता है।', showingFirst: ' पहले {k} पेज दिखाए जा रहे हैं।',
  page: 'पेज {i}', keepPage: 'पेज {i} रखें', selected: '{m} में से {n} चुने गए', keepThese: 'ये पेज रखें', choosePages: 'रखने के लिए पेज चुनें',
  retryTitle: 'साइट ने दूसरी तरह की फ़ाइल माँगी', siteSaidQuote: 'साइट ने कहा: “{t}”', fixingAgain: 'इन सीमाओं के साथ आपकी मूल फ़ाइल फिर से ठीक की जा रही है…',
  rejectedTitle: 'साइट ने फ़ाइल स्वीकार नहीं की', rejectedWhy: 'साइट ने नहीं बताया कि उसे कौन-सी सीमाएँ चाहिए, इसलिए Uplozo इसे अपने-आप ठीक नहीं कर सकता।',
  originalKept: 'आपकी मूल फ़ाइल वैसी ही रखी गई।',
  reachCard: 'Uplozo कार्ड तक पहुँचने के लिए Alt+Shift+U दबाएँ।',

  noAnswer: 'कन्वर्टर से कोई जवाब नहीं मिला।', tooLong: 'ठीक करने में बहुत समय लगा, इसलिए आपकी मूल फ़ाइल रखी गई।',
  oldOfficeTitle: 'यह पुरानी Office फ़ाइल यहाँ नहीं बदली जा सकती', oldFormat: '{name} पुराने फ़ॉर्मेट में है।',
  openInOffice: 'इसे Word, Excel या PowerPoint में खोलें', saveAsPdf: 'File → Save as → PDF चुनें',
  saveAsNew: 'File → Save as → नया फ़ॉर्मेट (.docx, .xlsx या .pptx) चुनें', pickNewFile: 'नई फ़ाइल यहाँ चुनें',
  needsPdfTitle: 'इस फ़ील्ड को PDF चाहिए', officeNoPdf: 'Office फ़ाइलें अभी यहाँ PDF में नहीं बदली जा सकतीं।',
  openFileInOffice: 'फ़ाइल को Word, Excel या PowerPoint में खोलें', pickNewPdf: 'नई PDF यहाँ चुनें',
  couldntFix: 'यह फ़ाइल ठीक नहीं हो सकी', couldntFit: 'यह फ़ाइल सीमाओं में नहीं आ सकी',

  heicUnreadable: 'यह HEIC फ़ाइल पढ़ी नहीं जा सकी।', noImages: 'यह फ़ील्ड इमेज स्वीकार नहीं करता।',
  imgTooBig: 'यह इमेज बहुत ज़्यादा बारीकी खोए बिना {max} KB से कम नहीं हो सकती।',
  imgTooSmall: 'यह इमेज {type} के रूप में {min} KB तक नहीं पहुँच सकती।',
  pdfTooSmall: 'यह PDF {min} KB तक नहीं पहुँचाई जा सकती।',
  imgOutside: (v) => 'नतीजा ' + v.kb + ' KB है, जो इस फ़ील्ड की सीमा (' + (v.min != null ? v.min + '–' + v.max : 'ज़्यादा से ज़्यादा ' + v.max) + ' KB) से बाहर है।',
  imgPixels: 'यह इमेज {w}×{h} px की नहीं बनाई जा सकती।', imgType: 'यह फ़ील्ड {type} फ़ाइलें स्वीकार नहीं करता।',
  pdfNeedsPassword: 'यह PDF पासवर्ड से लॉक है।', pdfWrongPassword: 'इस पासवर्ड से PDF नहीं खुली।', pdfDamagedNamed: '{name} खुल नहीं सकी। हो सकता है यह ख़राब हो।', mergeTooManyPages: 'ये फ़ाइलें मिलकर {p} पेज बनती हैं; फ़ील्ड {n} तक लेता है।', cleaned_unlocked: 'इसी कंप्यूटर पर अनलॉक किया (पासवर्ड रखा नहीं गया)', cleaned_merged: '{n} फ़ाइलें चुने गए क्रम में एक PDF में जोड़ीं', pickPageTitle: 'कौन-सा पेज फ़ोटो बने?', pickPageWhy: 'इस फ़ील्ड को फ़ोटो चाहिए, और PDF में {p} पेज हैं। ', usePage: 'पेज {i} इस्तेमाल करें', useThisPage: 'यह पेज इस्तेमाल करें', pwTitle: 'PDF का पासवर्ड भरें', pwWhy: '{name} लॉक है, इसलिए फ़ॉर्म इसे पढ़ नहीं सकता। Uplozo इसे यहीं खोलकर बिना लॉक की कॉपी बनाता है।', pwLabel: 'पासवर्ड', pwHint: 'ई-आधार: आपके नाम के पहले 4 अक्षर CAPITAL में और जन्म का साल, जैसे ASHA1999।', pwShow: 'पासवर्ड दिखाएँ', pwUnlock: 'खोलें और ठीक करें', pwWrong: 'यह पासवर्ड नहीं चला। CAPITAL अक्षर देखकर फिर कोशिश करें।', pwNeed: 'पासवर्ड भरें।', pwSafe: 'पासवर्ड सिर्फ़ इसी कंप्यूटर पर इस्तेमाल होता है, कभी सेव या भेजा नहीं जाता।', addTitle: 'अपने बाकी दस्तावेज़ जोड़ें?', addWhy: 'यह फ़ील्ड सब कुछ एक PDF में चाहता है। बाकी फ़ाइलें (PDF या फ़ोटो) चुनें: वे इसके बाद, नाम के क्रम में जुड़ेंगी।', addBtn: 'फ़ाइलें जोड़ें', addSkip: 'सिर्फ़ यही फ़ाइल',
  pdfDamaged: 'यह PDF खुल नहीं सकी। हो सकता है यह ख़राब हो।', pdfLocked: 'यह PDF पासवर्ड से सुरक्षित है, इसलिए यहाँ बदली नहीं जा सकती।',
  pdfTooBig: 'यह PDF पढ़ने लायक रहते हुए {max} KB से कम नहीं हो सकती। कम पेज रखकर देखें।', pdfImageFail: 'एक इमेज PDF में नहीं जोड़ी जा सकी।',
  imagesPdfTooBig: 'ये इमेज {kb} KB से कम की एक PDF में नहीं आ सकतीं।',
  officeDamaged: 'यह फ़ाइल खुल नहीं सकी। हो सकता है यह ख़राब हो या पासवर्ड से सुरक्षित हो।',
  officeUnreadable: 'यह फ़ाइल पढ़ी नहीं जा सकी। हो सकता है यह ख़राब हो या पुराने फ़ॉर्मेट में हो।', officeEmpty: 'इस फ़ाइल में PDF में डालने लायक कुछ नहीं है।', officeBlank: 'PDF खाली बनी, इसलिए इस्तेमाल नहीं की गई।', officeTooManyPages: 'इस फ़ाइल से {p} पेज बनते हैं; फ़ील्ड {n} तक लेता है।', officePdfTooBig: 'छोटी PDF बनाकर भी यह फ़ाइल {max} KB से बड़ी है।', cleaned_officePdf: 'इसी कंप्यूटर पर PDF बनाई गई: देख लें कि सही दिखती है', firstPage: 'पहला पेज', checkPdfNote: 'आपकी फ़ाइल से इसी कंप्यूटर पर बनी। फ़ॉन्ट और जगह Word या Excel से थोड़ी अलग हो सकती है; कुछ ग़लत दिखे तो Word या Excel में Save as PDF करें।',
  officeNoPics: 'इस फ़ाइल में छोटी करने लायक कोई तस्वीर नहीं है और यह अब भी {kb} KB है। इसे PDF के रूप में सेव करके देखें।',
  officeStillBig: 'तस्वीरें छोटी करने के बाद भी यह फ़ाइल {kb} KB है, जो {max} KB की सीमा से ज़्यादा है। इसे PDF के रूप में सेव करके देखें।',
  unknownJob: 'यह काम पहचाना नहीं गया।', convNoStart: 'कन्वर्टर शुरू नहीं हो सका।', convFailed: 'इस फ़ाइल को ठीक करते समय कुछ गड़बड़ हो गई।',

  st_on: 'चालू', st_off: 'बंद', st_paused: 'रुका हुआ', st_offHere: 'यहाँ बंद',
  cantRun: 'Uplozo इस पेज पर नहीं चल सकता। अपलोड फ़ॉर्म वाली कोई वेबसाइट खोलें।', thisSite: 'यह साइट',
  fixedHereCount: (v) => 'हाल में यहाँ ' + v.n + (v.n === 1 ? ' फ़ाइल ठीक हुई' : ' फ़ाइलें ठीक हुईं'), noneFixedHere: 'यहाँ अभी तक कोई फ़ाइल ठीक नहीं हुई',
  fixOnSite: 'इस साइट पर अपलोड ठीक करें', recentHere: 'यहाँ हाल में ठीक हुई फ़ाइलें', rulesHere: 'इस साइट के सेव किए गए नियम',
  nothingYet: 'अभी कुछ नहीं। किसी भी अपलोड फ़ील्ड में फ़ाइल चुनें।', noRulesYet: 'अभी कोई नहीं। आप जो नियम चुनते हैं, वे यहाँ सेव होते हैं।',
  pauseHour: 'हर जगह 1 घंटे के लिए रोकें', resumeNow: 'अभी फिर शुरू करें', neverLeave: 'आपकी फ़ाइलें इस डिवाइस से बाहर नहीं जातीं',
  ago_now: 'अभी', ago_min: '{n} मिनट', ago_h: '{n} घंटे',
  needAccess: 'Uplozo को अभी इस साइट पर चलने की अनुमति नहीं है।', allowSite: 'इस साइट पर अनुमति दें',
  allowedSite: 'अनुमति मिल गई। Uplozo इस पेज पर तैयार है।',
  allowedSites: 'जिन साइटों को आपने अनुमति दी', noneAllowed: 'अभी कोई नहीं। अपलोड फ़ॉर्म वाली कोई साइट खोलें और टूलबार आइकन से Uplozo को अनुमति दें।', removeAccess: 'अनुमति हटाएँ', removeAccessFor: '{host} की अनुमति हटाएँ',

  setTitle: 'Uplozo सेटिंग्स', general: 'सामान्य', autoFix: 'अपलोड अपने-आप ठीक करें', autoFixWhy: 'हर साइट पर, जब तक आप किसी साइट पर बंद न करें।',
  language: 'भाषा', languageWhy: 'कार्ड, इस मेन्यू और सेटिंग्स के लिए।', lang_auto: 'अपने-आप (ब्राउज़र की भाषा)',
  cardPos: 'कार्ड की जगह', cardPosWhy: 'अगर कार्ड फ़ॉर्म को ढके, तो वह अपने-आप खिसक जाता है।', bottomRight: 'नीचे दाईं ओर', bottomLeft: 'नीचे बाईं ओर',
  hideAfter: 'ठीक होने का कार्ड इतनी देर बाद छिपाएँ', hideAfterWhy: 'कार्ड पर माउस रखने या उस पर फ़ोकस जाने से वह खुला रहता है।',
  sec8: '8 सेकंड', sec15: '15 सेकंड', sec30: '30 सेकंड', never: 'कभी नहीं',
  savedRules: 'सेव किए गए नियम', exportBtn: 'एक्सपोर्ट', importBtn: 'इंपोर्ट',
  th_site: 'साइट', th_field: 'फ़ील्ड', th_type: 'टाइप', th_size: 'फ़ाइल साइज़', th_pixels: 'फ़ोटो साइज़', th_remove: 'हटाएँ',
  noSavedRules: 'अभी कोई नियम सेव नहीं है। जब आप कोई प्रीसेट चुनकर “इस साइट के लिए याद रखें” पर टिक करेंगे, तो वह यहाँ दिखेगा।',
  upTo: 'ज़्यादा से ज़्यादा', remove: 'हटाएँ', removeRuleFor: '{host} पर {field} का नियम हटाएँ',
  sitesOff: 'जिन साइटों पर बंद है', noneOff: 'कोई नहीं। Uplozo हर जगह चालू है।', turnBackOn: 'फिर से चालू करें',
  privacy: 'प्राइवेसी', privacyLead: 'Uplozo फ़ाइलें आपके ब्राउज़र के अंदर ही ठीक करता है। आपकी फ़ाइलें, उनके नाम और आपके खोले गए पेजों के पते कभी Uplozo या किसी और को नहीं भेजे जाते।',
  flowLabel: 'आपकी फ़ाइल आपसे, आपके ब्राउज़र से होकर, आपकी चुनी हुई वेबसाइट तक जाती है',
  flowYou: 'आपकी फ़ाइल', flowBrowser: 'आपका ब्राउज़र उसे ठीक करता है', flowSite: 'आपकी चुनी हुई वेबसाइट',
  priv1: 'न कोई अकाउंट, न विज्ञापन, न साइटों या दिनों के पार ट्रैकिंग।', priv2: 'फ़ोटो का सिर्फ़ साइज़, क्रॉप, फ़ॉर्मेट या कंप्रेशन बदला जाता है। चेहरा या सामग्री कभी नहीं बदली जाती।',
  contact: 'सवाल या कोई समस्या: {email}', fullPolicy: 'पूरी प्राइवेसी पॉलिसी', website: 'वेबसाइट',
  priv3: 'आपके सेव किए नियम इसी कंप्यूटर पर रहते हैं।', clearAll: 'सारे सेव किए नियम और हिस्ट्री मिटाएँ',
  notExport: 'यह फ़ाइल Uplozo नियमों का एक्सपोर्ट नहीं है।', imported: 'नियम इंपोर्ट हो गए।', confirmClear: 'सारे सेव किए नियम और हाल की हिस्ट्री मिटाएँ? आपकी सेटिंग्स बनी रहेंगी।',
  cleared: 'सेव किए नियम और हिस्ट्री मिटा दी गई।', shortcut: 'कीबोर्ड शॉर्टकट', shortcutWhy: 'Alt+Shift+U दबाने से फ़ोकस पेज पर दिख रहे कार्ड पर चला जाता है, ताकि आप बिना माउस के “वापस लें” तक पहुँच सकें।',

  welcomeTitle: 'Uplozo में आपका स्वागत है', ready: 'इंस्टॉल हो गया · आप तैयार हैं', hero: 'हर अपलोड, स्वीकार।',
  lead: 'जब कोई फ़ॉर्म फ़ाइल माँगता है, तो Uplozo उसके नियम पढ़कर आपकी फ़ोटो या हस्ताक्षर उनके मुताबिक़ ठीक कर देता है, साइट के देखने से पहले ही।',
  step1: 'हमेशा की तरह फ़ाइल चुनें', step1b: 'कोई नया बटन सीखने की ज़रूरत नहीं। कोई भी फ़ॉर्म, कोई भी साइट।',
  step2: 'Uplozo उसे सही बना देता है', step2b: 'फ़ाइल टाइप, KB में साइज़ और फ़ोटो का साइज़। एक छोटा कार्ड बताता है कि क्या बदला, साथ में “वापस लें” भी।',
  step3: 'आपकी फ़ाइलें आपके पास रहती हैं', step3b: 'फ़ाइलें आपके ब्राउज़र में ठीक होती हैं और कभी Uplozo पर अपलोड नहीं होतीं।',
  tryNow: 'अभी आज़माएँ', practiceSig: 'अभ्यास के लिए हस्ताक्षर', practiceHelp: 'केवल JPG · 10 KB से 20 KB · 140 × 60 पिक्सेल',
  practicePick: 'ठीक होते देखने के लिए कोई भी फ़ोटो या इमेज चुनें।', accepted: 'स्वीकार: {name} · {kb} KB', wouldReject: 'यह फ़ील्ड इसे अस्वीकार करता: {name} · {kb} KB',
  turnOffHint: 'टूलबार आइकन से आप किसी भी साइट पर Uplozo बंद कर सकते हैं।', openSettings: 'सेटिंग्स खोलें',
};

export const DICTS = { en, hi };
export const LANGS = [['auto', null], ['en', 'English'], ['hi', 'हिन्दी']];

let current = 'en';

/** 'en' or 'hi' from a setting ('auto' | 'en' | 'hi') and the browser's languages. */
export function resolveLang(setting, navLangs) {
  if (setting === 'en' || setting === 'hi') return setting;
  const list = navLangs || (typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : []);
  return /^hi\b/i.test(String(list[0] || '')) ? 'hi' : 'en';
}
export function setLang(l) { current = l === 'hi' ? 'hi' : 'en'; }
export function getLang() { return current; }

/** Look up a word. Missing Hindi falls back to English, so nothing ever shows a raw key. */
export function t(key, vars = {}) {
  const v = DICTS[current][key] ?? en[key];
  if (v == null) return key;
  if (typeof v === 'function') return v(vars);
  return v.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : ''));
}

/** Fill a static page: [data-i18n] text, [data-i18n-aria] labels, [data-i18n-title] titles, and <html lang>. */
export function applyI18n(doc = document) {
  doc.documentElement.lang = current;
  doc.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  doc.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  doc.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
}
