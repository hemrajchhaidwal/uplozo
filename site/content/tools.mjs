// Free tool pages on uplozo.globlly.com: each fixes a file in the visitor's browser with Uplozo's own converter
// (nothing is uploaded). scripts/build-site.mjs turns these into /tools/<slug>/ and /hi/tools/<slug>/.
// A rule is the converter's: {types, sizeKB:{min,max}, pixels:{width,height,mode}, kind, pages}.

const JPG = ['image/jpeg'], PDF = ['application/pdf'];
const IMAGES = 'image/*,.heic,.heif';

export const TOOLS = [
  {
    slug: 'resize-photo-in-kb',
    accept: IMAGES, controls: ['kb', 'px', 'format'],
    presets: [
      { id: 'p1', label: { en: '20–50 KB · 200 × 230 px', hi: '20–50 KB · 200 × 230 px' }, rule: { types: JPG, sizeKB: { min: 20, max: 50 }, pixels: { width: 200, height: 230, mode: 'exact' }, kind: 'photo' } },
      { id: 'p2', label: { en: 'Under 50 KB', hi: '50 KB से कम' }, rule: { types: JPG, sizeKB: { max: 50 }, kind: 'photo' } },
      { id: 'p3', label: { en: 'Under 100 KB', hi: '100 KB से कम' }, rule: { types: JPG, sizeKB: { max: 100 }, kind: 'photo' } },
      { id: 'p4', label: { en: 'Under 200 KB', hi: '200 KB से कम' }, rule: { types: JPG, sizeKB: { max: 200 }, kind: 'photo' } },
      { id: 'p5', label: { en: '10–200 KB', hi: '10–200 KB' }, rule: { types: JPG, sizeKB: { min: 10, max: 200 }, kind: 'photo' } },
    ],
    en: {
      title: 'Resize photo in KB for online forms (20 KB, 50 KB, 100 KB)',
      h1: 'Resize a photo to the KB the form asks for',
      description: 'Free: make any photo 20–50 KB, under 100 KB or any size in KB, at the exact pixels, as JPG. Works on your phone or computer. Your photo is never uploaded.',
      intro: 'Forms reject photos that are a few KB too big or too small. Choose your photo, pick the limits from the form, and download a JPG that fits: right size in KB, right pixels, white edges never cut off your face.',
      faq: [
        ['How do I make a photo exactly 20 to 50 KB?', 'Choose “20–50 KB · 200 × 230 px” or type your own smallest and largest KB. Uplozo finds the best quality inside that range; if the photo is too small, it raises the size without changing what you see.'],
        ['Is my photo uploaded anywhere?', 'No. The photo is changed inside your browser on this device. Nothing is sent to Uplozo or anyone else.'],
        ['The form also gives a size in cm. What do I enter?', 'Forms in India usually mean pixels at 200 DPI: 3.5 × 4.5 cm is about 276 × 354 pixels. If the form gives pixels, use those.'],
        ['Can it convert an iPhone HEIC photo?', 'Yes. HEIC, PNG and WebP photos come out as JPG, which almost every form accepts.'],
        ['Does it work on a phone?', 'Yes, in Chrome or any modern browser. On Android, the Uplozo app also fixes the photo straight from the form’s Choose file.'],
      ],
    },
    hi: {
      title: 'ऑनलाइन फ़ॉर्म के लिए फ़ोटो का साइज़ KB में करें (20 KB, 50 KB, 100 KB)',
      h1: 'फ़ोटो को उतने KB का करें जितना फ़ॉर्म माँगता है',
      description: 'मुफ़्त: किसी भी फ़ोटो को 20–50 KB, 100 KB से कम या किसी भी KB में, सही पिक्सेल पर JPG बनाएँ। फ़ोन या कंप्यूटर पर। फ़ोटो कहीं अपलोड नहीं होती।',
      intro: 'फ़ॉर्म कुछ KB ज़्यादा या कम होने पर भी फ़ोटो लौटा देते हैं। अपनी फ़ोटो चुनें, फ़ॉर्म की सीमा चुनें, और सही KB व पिक्सेल वाली JPG डाउनलोड करें।',
      faq: [
        ['फ़ोटो को ठीक 20 से 50 KB कैसे करें?', '“20–50 KB · 200 × 230 px” चुनें या अपने कम से कम और ज़्यादा से ज़्यादा KB लिखें। Uplozo उसी सीमा में सबसे अच्छी क्वालिटी देता है; फ़ोटो छोटी हो तो दिखने में बदलाव किए बिना साइज़ बढ़ा देता है।'],
        ['क्या मेरी फ़ोटो कहीं अपलोड होती है?', 'नहीं। फ़ोटो इसी डिवाइस पर आपके ब्राउज़र में बदलती है। Uplozo या किसी और को कुछ नहीं भेजा जाता।'],
        ['फ़ॉर्म cm में साइज़ देता है, क्या लिखें?', 'भारत के फ़ॉर्म आम तौर पर 200 DPI पर पिक्सेल मानते हैं: 3.5 × 4.5 cm लगभग 276 × 354 पिक्सेल है। फ़ॉर्म पिक्सेल दे तो वही लिखें।'],
        ['क्या iPhone की HEIC फ़ोटो बदल सकती है?', 'हाँ। HEIC, PNG और WebP फ़ोटो JPG बन जाती हैं, जो लगभग हर फ़ॉर्म लेता है।'],
        ['क्या यह फ़ोन पर चलता है?', 'हाँ, Chrome या किसी भी नए ब्राउज़र में। Android पर Uplozo ऐप फ़ॉर्म के Choose file से ही फ़ोटो ठीक कर देता है।'],
      ],
    },
  },
  {
    slug: 'signature-resize',
    accept: IMAGES, controls: ['kb', 'px'], clean: true,
    presets: [
      { id: 's1', label: { en: '10–20 KB · 140 × 60 px', hi: '10–20 KB · 140 × 60 px' }, rule: { types: JPG, sizeKB: { min: 10, max: 20 }, pixels: { width: 140, height: 60, mode: 'exact' }, kind: 'signature' } },
      { id: 's2', label: { en: 'Under 20 KB', hi: '20 KB से कम' }, rule: { types: JPG, sizeKB: { max: 20 }, kind: 'signature' } },
      { id: 's3', label: { en: '4–30 KB', hi: '4–30 KB' }, rule: { types: JPG, sizeKB: { min: 4, max: 30 }, kind: 'signature' } },
      { id: 's4', label: { en: '10–100 KB', hi: '10–100 KB' }, rule: { types: JPG, sizeKB: { min: 10, max: 100 }, kind: 'signature' } },
      { id: 's5', label: { en: 'Thumb impression 20–50 KB · 240 × 240 px', hi: 'अंगूठे का निशान 20–50 KB · 240 × 240 px' }, rule: { types: JPG, sizeKB: { min: 20, max: 50 }, pixels: { width: 240, height: 240, mode: 'exact' }, kind: 'thumb' } },
    ],
    en: {
      title: 'Signature resize for online forms: 10–20 KB, 140 × 60 pixels',
      h1: 'Resize your signature for the form',
      description: 'Free signature resizer: turns a phone photo of your signature into clean dark ink on white, cropped and sized to 10–20 KB and 140 × 60 pixels or any limit. Nothing is uploaded.',
      intro: 'Sign on plain white paper, take a photo, and choose it here. Uplozo makes the ink dark and the paper white, crops close to the signature, and fits it to the form’s KB and pixels without cutting it.',
      faq: [
        ['My signature photo has shadows and grey paper. Will it be accepted?', 'Uplozo cleans it: the paper becomes white and the ink dark, so the signature is clear even at 140 × 60 pixels.'],
        ['What size is a signature usually?', 'Many bank and SSC forms ask for 10–20 KB at 140 × 60 pixels; NTA exams accept larger files. Always check the form, then pick or type its limits.'],
        ['Can I resize a thumb impression too?', 'Yes. Choose “Thumb impression 20–50 KB · 240 × 240 px” or type the form’s limits.'],
        ['Is my signature sent to a server?', 'No. Everything happens in your browser on this device.'],
      ],
    },
    hi: {
      title: 'ऑनलाइन फ़ॉर्म के लिए हस्ताक्षर का साइज़: 10–20 KB, 140 × 60 पिक्सेल',
      h1: 'फ़ॉर्म के लिए अपना हस्ताक्षर ठीक करें',
      description: 'मुफ़्त: हस्ताक्षर की फ़ोन फ़ोटो को सफ़ेद पर गहरी स्याही बनाएँ, काटें और 10–20 KB व 140 × 60 पिक्सेल या किसी भी सीमा में लाएँ। कुछ अपलोड नहीं होता।',
      intro: 'सफ़ेद कागज़ पर हस्ताक्षर करें, फ़ोटो लें और यहाँ चुनें। Uplozo स्याही गहरी और कागज़ सफ़ेद करता है, हस्ताक्षर के पास से काटता है और बिना कटे फ़ॉर्म के KB व पिक्सेल में लाता है।',
      faq: [
        ['हस्ताक्षर की फ़ोटो में छाया और धूसर कागज़ है, क्या चलेगा?', 'Uplozo इसे साफ़ करता है: कागज़ सफ़ेद और स्याही गहरी, ताकि 140 × 60 पिक्सेल पर भी हस्ताक्षर साफ़ दिखे।'],
        ['हस्ताक्षर आम तौर पर कितने साइज़ का होता है?', 'कई बैंक और SSC फ़ॉर्म 140 × 60 पिक्सेल पर 10–20 KB माँगते हैं; NTA परीक्षाएँ बड़ी फ़ाइल लेती हैं। फ़ॉर्म देखें और उसकी सीमा चुनें।'],
        ['क्या अंगूठे का निशान भी ठीक हो सकता है?', 'हाँ। “अंगूठे का निशान 20–50 KB · 240 × 240 px” चुनें या फ़ॉर्म की सीमा लिखें।'],
        ['क्या मेरा हस्ताक्षर सर्वर पर जाता है?', 'नहीं। सब कुछ इसी डिवाइस पर आपके ब्राउज़र में होता है।'],
      ],
    },
  },
  {
    slug: 'compress-pdf',
    accept: '.pdf,application/pdf', controls: ['maxkb', 'pages'],
    presets: [
      { id: 'c1', label: { en: 'Under 100 KB', hi: '100 KB से कम' }, rule: { types: PDF, sizeKB: { max: 100 } } },
      { id: 'c2', label: { en: 'Under 200 KB', hi: '200 KB से कम' }, rule: { types: PDF, sizeKB: { max: 200 } } },
      { id: 'c3', label: { en: 'Under 300 KB', hi: '300 KB से कम' }, rule: { types: PDF, sizeKB: { max: 300 } } },
      { id: 'c4', label: { en: 'Under 500 KB', hi: '500 KB से कम' }, rule: { types: PDF, sizeKB: { max: 500 } } },
      { id: 'c5', label: { en: 'Under 1 MB', hi: '1 MB से कम' }, rule: { types: PDF, sizeKB: { max: 1024 } } },
    ],
    en: {
      title: 'Compress PDF to 100 KB, 200 KB or 500 KB for online forms',
      h1: 'Compress a PDF under the form’s size limit',
      description: 'Free PDF compressor for forms: bring a certificate or marksheet PDF under 100 KB, 200 KB, 500 KB or any limit, and keep only the pages you need. Works in your browser; nothing is uploaded.',
      intro: 'Scanned certificates are often several MB. Choose the PDF and the form’s limit: Uplozo first tries lossless ways, then sharpens readable page images until the PDF fits. Too many pages? Keep only the ones the form needs.',
      faq: [
        ['How do I make a PDF smaller than 100 KB?', 'Choose “Under 100 KB” or type your limit. Uplozo keeps text readable; if a long scan can’t fit, it tells you and lets you keep fewer pages.'],
        ['Will the PDF still be readable?', 'Uplozo picks the sharpest result that fits and shows you a preview before you download.'],
        ['My PDF is password-protected.', 'Type the password when asked; the form gets an unlocked copy. See also “Unlock Aadhaar PDF”.'],
        ['Is the PDF uploaded?', 'No. It is compressed inside your browser on this device.'],
      ],
    },
    hi: {
      title: 'ऑनलाइन फ़ॉर्म के लिए PDF को 100 KB, 200 KB या 500 KB तक छोटा करें',
      h1: 'PDF को फ़ॉर्म की साइज़ सीमा में लाएँ',
      description: 'मुफ़्त PDF कंप्रेसर: सर्टिफ़िकेट या मार्कशीट की PDF को 100 KB, 200 KB, 500 KB या किसी भी सीमा में लाएँ, और सिर्फ़ ज़रूरी पेज रखें। ब्राउज़र में ही; कुछ अपलोड नहीं होता।',
      intro: 'स्कैन किए सर्टिफ़िकेट अक्सर कई MB के होते हैं। PDF और फ़ॉर्म की सीमा चुनें: Uplozo पहले बिना क्वालिटी खोए छोटा करने की कोशिश करता है, फिर पढ़ने लायक पेज बनाकर सीमा में लाता है।',
      faq: [
        ['PDF को 100 KB से कम कैसे करें?', '“100 KB से कम” चुनें या अपनी सीमा लिखें। Uplozo लिखावट पढ़ने लायक रखता है; लंबा स्कैन न आए तो बताता है और कम पेज रखने देता है।'],
        ['क्या PDF पढ़ने लायक रहेगी?', 'Uplozo सीमा में सबसे साफ़ नतीजा चुनता है और डाउनलोड से पहले प्रीव्यू दिखाता है।'],
        ['मेरी PDF पासवर्ड से लॉक है।', 'पूछे जाने पर पासवर्ड लिखें; फ़ॉर्म को बिना लॉक की कॉपी मिलेगी।'],
        ['क्या PDF अपलोड होती है?', 'नहीं। यह इसी डिवाइस पर आपके ब्राउज़र में छोटी होती है।'],
      ],
    },
  },
  {
    slug: 'unlock-aadhaar-pdf',
    accept: '.pdf,application/pdf', controls: ['maxkb'],
    presets: [
      { id: 'u1', label: { en: 'Unlock only', hi: 'सिर्फ़ अनलॉक' }, rule: { types: PDF } },
      { id: 'u2', label: { en: 'Unlock, under 500 KB', hi: 'अनलॉक, 500 KB से कम' }, rule: { types: PDF, sizeKB: { max: 500 } } },
      { id: 'u3', label: { en: 'Unlock, under 200 KB', hi: 'अनलॉक, 200 KB से कम' }, rule: { types: PDF, sizeKB: { max: 200 } } },
    ],
    en: {
      title: 'Remove password from e-Aadhaar PDF for online forms',
      h1: 'Unlock your e-Aadhaar PDF for a form',
      description: 'Forms can’t open a password-protected e-Aadhaar. Type the password once and download an unlocked PDF, optionally under 200 or 500 KB. The password and the file stay on your device.',
      intro: 'Every e-Aadhaar downloaded from UIDAI is locked with a password, and most forms reject it or show a blank page. Choose the PDF, type the password, and download an unlocked copy the form can read.',
      faq: [
        ['What is the e-Aadhaar password?', 'The first four letters of your name as on Aadhaar, in CAPITALS, followed by your birth year. For example ASHA1999.'],
        ['Is my Aadhaar uploaded?', 'No. The PDF is opened and unlocked inside your browser; the password is used once and never saved or sent.'],
        ['Can it also make it smaller?', 'Yes: choose “Unlock, under 500 KB” or type a limit.'],
        ['Does it work for other locked PDFs?', 'Yes, for any PDF whose password you know: bank statements, certificates, admit cards.'],
      ],
    },
    hi: {
      title: 'ऑनलाइन फ़ॉर्म के लिए ई-आधार PDF से पासवर्ड हटाएँ',
      h1: 'फ़ॉर्म के लिए अपनी ई-आधार PDF अनलॉक करें',
      description: 'फ़ॉर्म पासवर्ड वाली ई-आधार नहीं खोल पाते। एक बार पासवर्ड लिखें और बिना लॉक की PDF डाउनलोड करें, चाहें तो 200 या 500 KB से कम। पासवर्ड और फ़ाइल आपके डिवाइस पर ही रहते हैं।',
      intro: 'UIDAI से डाउनलोड हर ई-आधार पासवर्ड से लॉक होता है, और ज़्यादातर फ़ॉर्म उसे लौटा देते हैं या खाली पेज दिखाते हैं। PDF चुनें, पासवर्ड लिखें, और फ़ॉर्म के लायक बिना लॉक की कॉपी लें।',
      faq: [
        ['ई-आधार का पासवर्ड क्या होता है?', 'आधार पर लिखे नाम के पहले चार अक्षर CAPITAL में, फिर जन्म का साल। जैसे ASHA1999।'],
        ['क्या मेरा आधार अपलोड होता है?', 'नहीं। PDF आपके ब्राउज़र में ही खुलती और अनलॉक होती है; पासवर्ड एक बार इस्तेमाल होता है, कभी सेव या भेजा नहीं जाता।'],
        ['क्या इसे छोटा भी कर सकते हैं?', 'हाँ: “अनलॉक, 500 KB से कम” चुनें या सीमा लिखें।'],
        ['क्या दूसरी लॉक PDF भी खुलेंगी?', 'हाँ, जिनका पासवर्ड आपको पता है: बैंक स्टेटमेंट, सर्टिफ़िकेट, एडमिट कार्ड।'],
      ],
    },
  },
  {
    slug: 'merge-pdf',
    accept: '.pdf,application/pdf,image/*,.heic', multiple: true, controls: ['maxkb'],
    presets: [
      { id: 'm1', label: { en: 'Under 500 KB', hi: '500 KB से कम' }, rule: { types: PDF, sizeKB: { max: 500 } } },
      { id: 'm2', label: { en: 'Under 1 MB', hi: '1 MB से कम' }, rule: { types: PDF, sizeKB: { max: 1024 } } },
      { id: 'm3', label: { en: 'Under 2 MB', hi: '2 MB से कम' }, rule: { types: PDF, sizeKB: { max: 2048 } } },
    ],
    en: {
      title: 'Merge PDF and photos into one PDF under the size limit',
      h1: 'Put several files into one PDF',
      description: 'Free: merge PDFs and photos (10th and 12th marksheets, both sides of an ID) into one PDF under 500 KB, 1 MB or any limit. Locked PDFs are unlocked with your password. Nothing is uploaded.',
      intro: 'Forms often have one upload box for several documents. Choose all the files in the order you want; Uplozo puts them into one PDF that fits the form’s limit.',
      faq: [
        ['Can I mix photos and PDFs?', 'Yes. Photos become A4 pages; PDFs keep their pages.'],
        ['One of my PDFs has a password.', 'Uplozo asks for it while merging; the merged PDF is unlocked.'],
        ['Is anything uploaded?', 'No. The files are merged inside your browser on this device.'],
      ],
    },
    hi: {
      title: 'PDF और फ़ोटो को साइज़ सीमा में एक PDF में जोड़ें',
      h1: 'कई फ़ाइलों को एक PDF में रखें',
      description: 'मुफ़्त: PDF और फ़ोटो (10वीं-12वीं की मार्कशीट, ID के दोनों तरफ़) को 500 KB, 1 MB या किसी भी सीमा में एक PDF बनाएँ। लॉक PDF आपके पासवर्ड से खुलती हैं। कुछ अपलोड नहीं होता।',
      intro: 'फ़ॉर्म में अक्सर कई दस्तावेज़ों के लिए एक ही अपलोड होता है। सारी फ़ाइलें क्रम से चुनें; Uplozo उन्हें फ़ॉर्म की सीमा में एक PDF बना देता है।',
      faq: [
        ['क्या फ़ोटो और PDF साथ में जोड़ सकते हैं?', 'हाँ। फ़ोटो A4 पेज बनती हैं; PDF के पेज वैसे ही रहते हैं।'],
        ['मेरी एक PDF में पासवर्ड है।', 'जोड़ते समय Uplozo पासवर्ड पूछता है; जुड़ी हुई PDF बिना लॉक की होती है।'],
        ['क्या कुछ अपलोड होता है?', 'नहीं। फ़ाइलें इसी डिवाइस पर आपके ब्राउज़र में जुड़ती हैं।'],
      ],
    },
  },
  {
    slug: 'jpg-to-pdf',
    accept: 'image/*,.heic,.heif', multiple: true, controls: ['maxkb'],
    presets: [
      { id: 'j1', label: { en: 'Under 200 KB', hi: '200 KB से कम' }, rule: { types: PDF, sizeKB: { max: 200 } } },
      { id: 'j2', label: { en: 'Under 500 KB', hi: '500 KB से कम' }, rule: { types: PDF, sizeKB: { max: 500 } } },
      { id: 'j3', label: { en: 'Under 1 MB', hi: '1 MB से कम' }, rule: { types: PDF, sizeKB: { max: 1024 } } },
    ],
    en: {
      title: 'JPG to PDF under 200 KB or 500 KB for online forms',
      h1: 'Turn photos of documents into a PDF',
      description: 'Free: turn one or more photos (JPG, PNG, HEIC) of a certificate or ID into a single PDF under 200 KB, 500 KB or any limit. Works in your browser; nothing is uploaded.',
      intro: 'When a form wants a PDF but you only have photos of the document, choose them here in order. Each becomes an A4 page in one PDF that fits the limit.',
      faq: [
        ['Can I add several photos?', 'Yes, choose them all at once; each becomes one page, in the order chosen.'],
        ['Will the text stay readable?', 'Uplozo keeps the sharpest result that fits the limit and shows a preview.'],
        ['Is anything uploaded?', 'No. The PDF is made inside your browser on this device.'],
      ],
    },
    hi: {
      title: 'ऑनलाइन फ़ॉर्म के लिए JPG से PDF, 200 KB या 500 KB से कम',
      h1: 'दस्तावेज़ की फ़ोटो को PDF बनाएँ',
      description: 'मुफ़्त: सर्टिफ़िकेट या ID की एक या कई फ़ोटो (JPG, PNG, HEIC) को 200 KB, 500 KB या किसी भी सीमा में एक PDF बनाएँ। ब्राउज़र में ही; कुछ अपलोड नहीं होता।',
      intro: 'फ़ॉर्म PDF माँगे और आपके पास सिर्फ़ फ़ोटो हों, तो उन्हें क्रम से यहाँ चुनें। हर फ़ोटो एक A4 पेज बनती है, एक PDF में, सीमा के अंदर।',
      faq: [
        ['क्या कई फ़ोटो जोड़ सकते हैं?', 'हाँ, एक साथ चुनें; हर फ़ोटो एक पेज बनेगी, चुने गए क्रम में।'],
        ['क्या लिखावट पढ़ने लायक रहेगी?', 'Uplozo सीमा में सबसे साफ़ नतीजा रखता है और प्रीव्यू दिखाता है।'],
        ['क्या कुछ अपलोड होता है?', 'नहीं। PDF इसी डिवाइस पर आपके ब्राउज़र में बनती है।'],
      ],
    },
  },
  {
    slug: 'word-to-pdf',
    accept: '.docx,.xlsx', controls: ['maxkb'],
    presets: [
      { id: 'w1', label: { en: 'Any size', hi: 'कोई भी साइज़' }, rule: { types: PDF } },
      { id: 'w2', label: { en: 'Under 500 KB', hi: '500 KB से कम' }, rule: { types: PDF, sizeKB: { max: 500 } } },
      { id: 'w3', label: { en: 'Under 1 MB', hi: '1 MB से कम' }, rule: { types: PDF, sizeKB: { max: 1024 } } },
    ],
    en: {
      title: 'Word to PDF for online forms (resume, marksheet) — free, no upload',
      h1: 'Turn a Word or Excel file into a PDF',
      description: 'Free: convert a .docx resume or .xlsx marksheet into a PDF the form accepts, under a size limit if needed. Converted in your browser; nothing is uploaded.',
      intro: 'Forms that say “PDF only” reject Word files. Choose the .docx or .xlsx file; Uplozo lays it out on A4 pages and gives you a PDF.',
      faq: [
        ['Which files work?', 'Word .docx and Excel .xlsx. Older .doc and .xls files: open them in Word or Excel and save as PDF.'],
        ['Will it look exactly like Word?', 'Text, tables, pictures and page layout come through. Unusual fonts may be replaced by similar ones; check the preview.'],
        ['Is my file uploaded?', 'No. It is converted inside your browser on this device.'],
      ],
    },
    hi: {
      title: 'ऑनलाइन फ़ॉर्म के लिए Word से PDF (रिज़्यूमे, मार्कशीट) — मुफ़्त, बिना अपलोड',
      h1: 'Word या Excel फ़ाइल को PDF बनाएँ',
      description: 'मुफ़्त: .docx रिज़्यूमे या .xlsx मार्कशीट को फ़ॉर्म के लायक PDF बनाएँ, ज़रूरत हो तो साइज़ सीमा में। ब्राउज़र में ही; कुछ अपलोड नहीं होता।',
      intro: '“सिर्फ़ PDF” वाले फ़ॉर्म Word फ़ाइल लौटा देते हैं। .docx या .xlsx फ़ाइल चुनें; Uplozo उसे A4 पेजों पर PDF बना देता है।',
      faq: [
        ['कौन-सी फ़ाइलें चलेंगी?', 'Word .docx और Excel .xlsx। पुरानी .doc और .xls फ़ाइलें Word या Excel में खोलकर PDF के रूप में सेव करें।'],
        ['क्या यह बिल्कुल Word जैसी दिखेगी?', 'टेक्स्ट, टेबल, तस्वीरें और पेज लेआउट आ जाते हैं। अलग फ़ॉन्ट की जगह मिलते-जुलते फ़ॉन्ट आ सकते हैं; प्रीव्यू देखें।'],
        ['क्या मेरी फ़ाइल अपलोड होती है?', 'नहीं। यह इसी डिवाइस पर आपके ब्राउज़र में बदलती है।'],
      ],
    },
  },
];
