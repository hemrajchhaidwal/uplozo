// Exam guide pages: /exams/<slug>/. Upload limits change between cycles. Each figure here is from the latest
// published notice as summarised by several coaching sites (checked on `checked`); where sources disagree the page
// says so instead of picking one. Re-check against the official notice before each form season.

const JPG = ['image/jpeg'], PDF = ['application/pdf'];
const bankDocs = [
  { id: 'photo', name: 'Photograph', spec: 'JPG, 20–50 KB, 200 × 230 pixels, recent colour photo, light (preferably white) background.', rule: { types: JPG, sizeKB: { min: 20, max: 50 }, pixels: { width: 200, height: 230, mode: 'exact' }, kind: 'photo' } },
  { id: 'sign', name: 'Signature', spec: 'JPG, 10–20 KB, 140 × 60 pixels, black ink on white paper. Signatures in CAPITAL letters are not accepted.', rule: { types: JPG, sizeKB: { min: 10, max: 20 }, pixels: { width: 140, height: 60, mode: 'exact' }, kind: 'signature' } },
  { id: 'thumb', name: 'Left thumb impression', spec: 'JPG, 20–50 KB, 240 × 240 pixels, black or blue ink on white paper.', rule: { types: JPG, sizeKB: { min: 20, max: 50 }, pixels: { width: 240, height: 240, mode: 'exact' }, kind: 'thumb' } },
  { id: 'decl', name: 'Handwritten declaration', spec: 'JPG, 50–100 KB, 800 × 400 pixels (10 × 5 cm at 200 DPI), black ink on white paper, in your own handwriting, not in capitals.', rule: { types: JPG, sizeKB: { min: 50, max: 100 }, pixels: { width: 800, height: 400, mode: 'exact' }, kind: 'document' } },
];

export const EXAMS = [
  {
    slug: 'ibps-po', name: 'IBPS PO', edition: '2026', published: '2026-11-10', checked: '2026-11-10', official: 'https://www.ibps.in/',
    title: 'IBPS PO photo, signature, thumb and declaration size (2026)',
    description: 'IBPS PO 2026 upload sizes: photo 20–50 KB (200 × 230 px), signature 10–20 KB (140 × 60 px), thumb 20–50 KB, declaration 50–100 KB. Fix them free.',
    intro: 'IBPS uses the same four uploads for PO, Clerk and RRB forms. Fix each one below to the exact KB and pixels; your files stay on your device.',
    docs: bankDocs,
    notes: [
      'Scan or photograph documents at 200 DPI or more, in colour.',
      'The declaration text is given in the notification; copy it exactly, in English, in your own handwriting.',
      'Some guides mention English or Hindi for the declaration and a name-and-date strip on the photo; follow the current notice.',
    ],
  },
  {
    slug: 'sbi-po', name: 'SBI PO', edition: '2026', published: '2026-11-10', checked: '2026-11-10', official: 'https://sbi.co.in/web/careers',
    title: 'SBI PO photo, signature, thumb and declaration size (2026)',
    description: 'SBI PO 2026 uploads: photo 20–50 KB, signature 10–20 KB, left thumb 20–50 KB, declaration 50–100 KB, plus a live photo. Fix each file here, free.',
    intro: 'SBI asks for four uploads and also takes a live photo during registration. Fix each upload below to the exact KB and pixels.',
    docs: bankDocs,
    notes: [
      'A live photo is captured during registration with your webcam, or by scanning a QR code with your phone.',
      'If the left thumb is not available, the right thumb can be used.',
      'Scan at 200 DPI or more, in true colour.',
    ],
  },
  {
    slug: 'neet-ug', name: 'NEET UG', edition: '2026', published: '2026-11-10', checked: '2026-11-10', official: 'https://neet.nta.nic.in/',
    title: 'NEET UG photo and signature size (2026): KB, format, rules',
    description: 'NEET UG 2026 uploads: photo JPG 10–200 KB on white with 80% face, signature JPG (sources differ), left thumb impression. Fix each file here, free.',
    intro: 'NTA checks NEET photos closely: white background, face and both ears clearly visible. Fix each upload below; your files stay on your device.',
    docs: [
      { id: 'photo', name: 'Passport-size photograph', spec: 'JPG, 10–200 KB, colour or black-and-white, plain white background, face about 80% of the photo including ears, taken this year. No caps, no editing.', rule: { types: JPG, sizeKB: { min: 10, max: 200 }, kind: 'photo', look: { background: 'white', face: 0.8 } } },
      { id: 'sign', name: 'Signature', spec: 'JPG. Published guides differ on the size (4–30 KB in some, 10–100 KB in others), so Uplozo makes it 10–30 KB, which fits both; check the bulletin. Black ink on white paper, not in capitals.', rule: { types: JPG, sizeKB: { min: 10, max: 30 }, kind: 'signature' } },
      { id: 'thumb', name: 'Left thumb impression', spec: 'JPG, 10–200 KB, clear impression in black or blue ink on white paper.', rule: { types: JPG, sizeKB: { min: 10, max: 200 }, kind: 'thumb' } },
    ],
    notes: [
      'A postcard-size photo (4 × 6 inches) is also asked for in recent bulletins; use the same photo, sized as the bulletin says.',
      'Some guides say a live photo is taken during the form; follow the current bulletin.',
      'Spectacles only if you normally wear them; no Polaroid or computer-made photos.',
    ],
  },
  {
    slug: 'jee-main', name: 'JEE Main', edition: '2027 Session 1', published: '2026-11-10', checked: '2026-11-10', official: 'https://jeemain.nta.nic.in/',
    title: 'JEE Main photo, signature and Class 10 PDF size (2027)',
    description: 'JEE Main 2027 uploads: photo JPG 10–200 KB, signature JPG 10–100 KB, Class 10 certificate PDF 50–300 KB, plus a live photo. Fix each file here, free.',
    intro: 'NTA takes a live photo during the JEE Main form and also asks for these uploads. Fix each one below to the size the form takes.',
    docs: [
      { id: 'photo', name: 'Photograph', spec: 'JPG, 10–200 KB, recent colour passport-size photo, plain white background, face about 80% including ears, no mask.', rule: { types: JPG, sizeKB: { min: 10, max: 200 }, kind: 'photo', look: { background: 'white' } } },
      { id: 'sign', name: 'Signature', spec: 'JPG, 10–100 KB, blue or black pen on plain white paper.', rule: { types: JPG, sizeKB: { min: 10, max: 100 }, kind: 'signature' } },
      { id: 'class10', name: 'Class 10 certificate', spec: 'PDF, 50–300 KB.', rule: { types: PDF, sizeKB: { min: 50, max: 300 } } },
      { id: 'cert', name: 'PwD / other certificates', spec: 'PDF, 50–300 KB.', rule: { types: PDF, sizeKB: { min: 50, max: 300 } } },
    ],
    notes: ['A live photo is mandatory: taken with your webcam, or by scanning a QR code with your phone.'],
  },
  {
    slug: 'upsc-cse', name: 'UPSC Civil Services', edition: '2026', published: '2026-11-10', checked: '2026-11-10', official: 'https://upsconline.nic.in/',
    title: 'UPSC photo and triple signature size (Civil Services 2026)',
    description: 'UPSC CSE 2026 uploads: photo JPG 20–200 KB on white, triple signature JPG 20–100 KB (350–500 px), plus a matching live photo. Fix each file free.',
    intro: 'UPSC now takes a live photo that must match your uploaded photo, and asks for one image with your signature three times. Fix each upload below.',
    docs: [
      { id: 'photo', name: 'Photograph', spec: 'JPG, 20–200 KB, recent colour photo, plain white background, face about 75% of the photo, both ears visible, no dark glasses or uniform.', rule: { types: JPG, sizeKB: { min: 20, max: 200 }, kind: 'photo', look: { background: 'white', face: 0.75 } } },
      { id: 'sign', name: 'Signature (three times)', spec: 'JPG, 20–100 KB, 350–500 pixels. Sign three times one below the other, in black ink on plain white paper, scanned as one image.', rule: { types: JPG, sizeKB: { min: 20, max: 100 }, pixels: { width: 500, height: 500, mode: 'max' }, kind: 'signature' } },
    ],
    notes: [
      'Name the files “photo” and “signature” if the form asks.',
      'The live photo is taken with your webcam or by scanning a QR code with your phone; it must match the uploaded photo.',
      'Blue ink, signatures side by side, ruled paper and blurred scans are rejected.',
    ],
  },
  {
    slug: 'ssc-cgl', name: 'SSC CGL / CHSL', edition: '2026', published: '2026-11-10', checked: '2026-11-10', official: 'https://ssc.gov.in/',
    title: 'SSC CGL and CHSL signature size and live photo rules (2026)',
    description: 'SSC 2026 forms take your photo live by webcam or phone; the signature is a JPG of 10–20 KB, about 140 × 60 px (4 × 2 cm). Fix it here, free.',
    intro: 'SSC no longer accepts an uploaded photo: it is captured live in the application. The signature is still uploaded, and that is where most forms get stuck.',
    docs: [
      { id: 'sign', name: 'Signature', spec: 'JPG, 10–20 KB, about 140 × 60 pixels (some guides say 4 × 2 cm), black ink on white paper, not in capitals.', rule: { types: JPG, sizeKB: { min: 10, max: 20 }, pixels: { width: 140, height: 60, mode: 'exact' }, kind: 'signature' } },
      { id: 'thumb', name: 'Thumb impression (visually impaired candidates)', spec: 'Uploaded in place of the signature; same size limits.', rule: { types: JPG, sizeKB: { min: 10, max: 20 }, pixels: { width: 140, height: 60, mode: 'exact' }, kind: 'thumb' } },
    ],
    notes: [
      'Live photo: plain background, good light, face inside the on-screen frame, no cap, mask or glasses.',
      'Candidates registered with Aadhaar-based One-Time Registration are treated differently for photo checks; follow the portal.',
    ],
  },
  {
    slug: 'ctet', name: 'CTET', edition: '2026', published: '2026-11-13', checked: '2026-11-13', official: 'https://ctet.nic.in/',
    title: 'CTET photo and signature size: 10–100 KB and 3–30 KB (2026)',
    description: 'CTET 2026 uploads from the CBSE bulletin: photo JPG 10–100 KB at 3.5 × 4.5 cm, signature JPG 3–30 KB at 3.5 × 1.5 cm. Fix both here, free.',
    intro: 'CBSE asks for just two uploads in the CTET form, and the photo is matched with you at the exam centre. Fix both below to the sizes in the bulletin.',
    docs: [
      { id: 'photo', name: 'Photograph', spec: 'JPG, 10–100 KB, 3.5 cm wide × 4.5 cm high. It is matched with you at the exam centre, so use a clear, current photo.', rule: { types: JPG, sizeKB: { min: 10, max: 100 }, kind: 'photo' } },
      { id: 'sign', name: 'Signature', spec: 'JPG, 3–30 KB, 3.5 cm long × 1.5 cm high.', rule: { types: JPG, sizeKB: { min: 3, max: 30 }, kind: 'signature' } },
    ],
    notes: [
      'From the CBSE information bulletin for CTET September 2026. The next session’s bulletin can change these limits; check it on ctet.nic.in before you apply.',
      'Uploading both the photo and the signature is mandatory.',
    ],
  },
];

// Hindi versions of the guides (/hi/exams/<slug>/). The limits come from the `rule` of each upload above, so only the
// words are here. When a figure changes above, change it here too: tests/unit/exams-hi.test.mjs fails until the
// Hindi text gives the same KB range as the rule.
const bankHi = {
  photo: ['फ़ोटो', 'JPG, 20–50 KB, 200 × 230 पिक्सेल, हाल की रंगीन फ़ोटो, हल्की (बेहतर हो सफ़ेद) पृष्ठभूमि।'],
  sign: ['हस्ताक्षर', 'JPG, 10–20 KB, 140 × 60 पिक्सेल, सफ़ेद काग़ज़ पर काली स्याही। CAPITAL अक्षरों में हस्ताक्षर मान्य नहीं।'],
  thumb: ['बाएँ अँगूठे का निशान', 'JPG, 20–50 KB, 240 × 240 पिक्सेल, सफ़ेद काग़ज़ पर काली या नीली स्याही।'],
  decl: ['हाथ से लिखा घोषणा-पत्र', 'JPG, 50–100 KB, 800 × 400 पिक्सेल (200 DPI पर 10 × 5 cm), सफ़ेद काग़ज़ पर काली स्याही, अपनी लिखावट में, CAPITAL अक्षरों में नहीं।'],
};
export const EXAMS_HI = {
  'ibps-po': {
    title: 'IBPS PO फ़ोटो, हस्ताक्षर, अँगूठा, घोषणा-पत्र साइज़ (2026)',
    description: 'IBPS PO 2026 अपलोड: फ़ोटो 20–50 KB (200 × 230 px), हस्ताक्षर 10–20 KB (140 × 60 px), अँगूठा 20–50 KB, घोषणा-पत्र 50–100 KB। मुफ़्त में ठीक करें।',
    intro: 'IBPS के PO, Clerk और RRB फ़ॉर्म में यही चार अपलोड होते हैं। हर फ़ाइल को नीचे सही KB और पिक्सेल में ठीक करें; फ़ाइलें आपके डिवाइस पर ही रहती हैं।',
    docs: bankHi,
    notes: ['दस्तावेज़ 200 DPI या उससे ज़्यादा पर, रंगीन स्कैन करें या फ़ोटो लें।', 'घोषणा-पत्र का पाठ नोटिफ़िकेशन में दिया होता है; उसे अंग्रेज़ी में, अपनी लिखावट में, हूबहू लिखें।', 'कुछ गाइड घोषणा-पत्र के लिए अंग्रेज़ी या हिंदी और फ़ोटो पर नाम-तारीख़ की पट्टी बताती हैं; मौजूदा नोटिस मानें।'],
  },
  'sbi-po': {
    title: 'SBI PO फ़ोटो, हस्ताक्षर, अँगूठा, घोषणा-पत्र साइज़ (2026)',
    description: 'SBI PO 2026 अपलोड: फ़ोटो 20–50 KB, हस्ताक्षर 10–20 KB, बायाँ अँगूठा 20–50 KB, घोषणा-पत्र 50–100 KB, साथ में लाइव फ़ोटो। मुफ़्त में ठीक करें।',
    intro: 'SBI चार फ़ाइलें अपलोड करवाता है और रजिस्ट्रेशन के दौरान लाइव फ़ोटो भी लेता है। हर फ़ाइल को नीचे सही KB और पिक्सेल में ठीक करें।',
    docs: bankHi,
    notes: ['रजिस्ट्रेशन के दौरान वेबकैम से, या फ़ोन से QR कोड स्कैन करके लाइव फ़ोटो ली जाती है।', 'बायाँ अँगूठा न हो तो दायाँ अँगूठा इस्तेमाल कर सकते हैं।', '200 DPI या उससे ज़्यादा पर, रंगीन स्कैन करें।'],
  },
  'neet-ug': {
    title: 'NEET UG फ़ोटो और हस्ताक्षर का साइज़ (2026): KB और नियम',
    description: 'NEET UG 2026 अपलोड: फ़ोटो JPG 10–200 KB, सफ़ेद पृष्ठभूमि, 80% चेहरा; हस्ताक्षर JPG (स्रोतों में अंतर); बाएँ अँगूठे का निशान। मुफ़्त में ठीक करें।',
    intro: 'NTA NEET की फ़ोटो ध्यान से जाँचता है: सफ़ेद पृष्ठभूमि, चेहरा और दोनों कान साफ़ दिखें। हर फ़ाइल नीचे ठीक करें; फ़ाइलें आपके डिवाइस पर ही रहती हैं।',
    docs: {
      photo: ['पासपोर्ट साइज़ फ़ोटो', 'JPG, 10–200 KB, रंगीन या ब्लैक-एंड-व्हाइट, सादी सफ़ेद पृष्ठभूमि, कानों समेत चेहरा फ़ोटो का लगभग 80%, इसी साल की। टोपी और एडिटिंग नहीं।'],
      sign: ['हस्ताक्षर', 'JPG। प्रकाशित गाइड में साइज़ अलग-अलग है (कुछ में 4–30 KB, कुछ में 10–100 KB), इसलिए Uplozo इसे 10–30 KB बनाता है, जो दोनों में फ़िट है; बुलेटिन देखें। सफ़ेद काग़ज़ पर काली स्याही, CAPITAL अक्षरों में नहीं।'],
      thumb: ['बाएँ अँगूठे का निशान', 'JPG, 10–200 KB, सफ़ेद काग़ज़ पर काली या नीली स्याही से साफ़ निशान।'],
    },
    notes: ['हाल के बुलेटिन में पोस्टकार्ड साइज़ (4 × 6 इंच) फ़ोटो भी माँगी गई है; वही फ़ोटो बुलेटिन के बताए साइज़ में लगाएँ।', 'कुछ गाइड के अनुसार फ़ॉर्म के दौरान लाइव फ़ोटो ली जाती है; मौजूदा बुलेटिन मानें।', 'चश्मा तभी जब आप आमतौर पर पहनते हों; Polaroid या कंप्यूटर से बनी फ़ोटो नहीं।'],
  },
  'jee-main': {
    title: 'JEE Main फ़ोटो, हस्ताक्षर और 10वीं PDF का साइज़ (2027)',
    description: 'JEE Main 2027 अपलोड: फ़ोटो JPG 10–200 KB, हस्ताक्षर JPG 10–100 KB, 10वीं का प्रमाणपत्र PDF 50–300 KB, साथ में लाइव फ़ोटो। मुफ़्त में ठीक करें।',
    intro: 'NTA JEE Main फ़ॉर्म के दौरान लाइव फ़ोटो लेता है और ये फ़ाइलें भी माँगता है। हर फ़ाइल नीचे फ़ॉर्म के साइज़ में ठीक करें।',
    docs: {
      photo: ['फ़ोटो', 'JPG, 10–200 KB, हाल की रंगीन पासपोर्ट साइज़ फ़ोटो, सादी सफ़ेद पृष्ठभूमि, कानों समेत चेहरा लगभग 80%, मास्क नहीं।'],
      sign: ['हस्ताक्षर', 'JPG, 10–100 KB, सादे सफ़ेद काग़ज़ पर नीले या काले पेन से।'],
      class10: ['10वीं का प्रमाणपत्र', 'PDF, 50–300 KB।'],
      cert: ['PwD / अन्य प्रमाणपत्र', 'PDF, 50–300 KB।'],
    },
    notes: ['लाइव फ़ोटो ज़रूरी है: वेबकैम से, या फ़ोन से QR कोड स्कैन करके।'],
  },
  'upsc-cse': {
    title: 'UPSC फ़ोटो और तीन बार हस्ताक्षर का साइज़ (सिविल सेवा 2026)',
    description: 'UPSC CSE 2026 अपलोड: फ़ोटो JPG 20–200 KB सफ़ेद पृष्ठभूमि पर, तीन हस्ताक्षर JPG 20–100 KB (350–500 px), साथ में मिलती लाइव फ़ोटो।',
    intro: 'UPSC अब लाइव फ़ोटो लेता है जो अपलोड की गई फ़ोटो से मिलनी चाहिए, और एक इमेज में तीन बार हस्ताक्षर माँगता है। हर फ़ाइल नीचे ठीक करें।',
    docs: {
      photo: ['फ़ोटो', 'JPG, 20–200 KB, हाल की रंगीन फ़ोटो, सादी सफ़ेद पृष्ठभूमि, चेहरा फ़ोटो का लगभग 75%, दोनों कान दिखें, काला चश्मा या यूनिफ़ॉर्म नहीं।'],
      sign: ['हस्ताक्षर (तीन बार)', 'JPG, 20–100 KB, 350–500 पिक्सेल। सादे सफ़ेद काग़ज़ पर काली स्याही से एक के नीचे एक तीन बार हस्ताक्षर करें और एक ही इमेज में स्कैन करें।'],
    },
    notes: ['फ़ॉर्म कहे तो फ़ाइलों के नाम “photo” और “signature” रखें।', 'लाइव फ़ोटो वेबकैम से या फ़ोन से QR कोड स्कैन करके ली जाती है; यह अपलोड की गई फ़ोटो से मिलनी चाहिए।', 'नीली स्याही, साथ-साथ हस्ताक्षर, लाइन वाला काग़ज़ और धुंधले स्कैन रिजेक्ट होते हैं।'],
  },
  'ssc-cgl': {
    title: 'SSC CGL और CHSL हस्ताक्षर का साइज़ और लाइव फ़ोटो नियम (2026)',
    description: 'SSC 2026 फ़ॉर्म में फ़ोटो वेबकैम या फ़ोन से लाइव ली जाती है; हस्ताक्षर JPG, 10–20 KB, लगभग 140 × 60 px (4 × 2 cm)। मुफ़्त में ठीक करें।',
    intro: 'SSC अब अपलोड की गई फ़ोटो नहीं लेता: फ़ोटो आवेदन में लाइव ली जाती है। हस्ताक्षर अब भी अपलोड होता है, और ज़्यादातर फ़ॉर्म वहीं अटकते हैं।',
    docs: {
      sign: ['हस्ताक्षर', 'JPG, 10–20 KB, लगभग 140 × 60 पिक्सेल (कुछ गाइड 4 × 2 cm बताती हैं), सफ़ेद काग़ज़ पर काली स्याही, CAPITAL अक्षरों में नहीं।'],
      thumb: ['अँगूठे का निशान (दृष्टिबाधित उम्मीदवार)', 'हस्ताक्षर की जगह अपलोड होता है; साइज़ सीमा वही।'],
    },
    notes: ['लाइव फ़ोटो: सादी पृष्ठभूमि, अच्छी रोशनी, चेहरा स्क्रीन के फ़्रेम के अंदर, टोपी, मास्क या चश्मा नहीं।', 'Aadhaar आधारित वन-टाइम रजिस्ट्रेशन वाले उम्मीदवारों की फ़ोटो जाँच अलग होती है; पोर्टल के निर्देश मानें।'],
  },
  ctet: {
    title: 'CTET फ़ोटो, हस्ताक्षर का साइज़: 10–100 KB, 3–30 KB (2026)',
    description: 'CBSE बुलेटिन के अनुसार CTET 2026 अपलोड: फ़ोटो JPG 10–100 KB, 3.5 × 4.5 cm; हस्ताक्षर JPG 3–30 KB, 3.5 × 1.5 cm। मुफ़्त में ठीक करें।',
    intro: 'CTET फ़ॉर्म में CBSE सिर्फ़ दो फ़ाइलें माँगता है, और परीक्षा केंद्र पर फ़ोटो आपसे मिलाई जाती है। दोनों को नीचे बुलेटिन के साइज़ में ठीक करें।',
    docs: {
      photo: ['फ़ोटो', 'JPG, 10–100 KB, 3.5 cm चौड़ी × 4.5 cm ऊँची। परीक्षा केंद्र पर यह आपसे मिलाई जाती है, इसलिए साफ़ और ताज़ा फ़ोटो लगाएँ।'],
      sign: ['हस्ताक्षर', 'JPG, 3–30 KB, 3.5 cm लंबा × 1.5 cm ऊँचा।'],
    },
    notes: ['CBSE के CTET सितंबर 2026 सूचना बुलेटिन से। अगले सत्र का बुलेटिन ये सीमाएँ बदल सकता है; आवेदन से पहले ctet.nic.in पर देखें।', 'फ़ोटो और हस्ताक्षर दोनों अपलोड करना ज़रूरी है।'],
  },
};
