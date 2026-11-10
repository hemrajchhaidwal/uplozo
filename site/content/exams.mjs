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
    slug: 'ibps-po', name: 'IBPS PO', edition: '2026', checked: '2026-11-10', official: 'https://www.ibps.in/',
    title: 'IBPS PO photo, signature, thumb and declaration size (2026)',
    description: 'IBPS PO 2026 upload sizes: photo 20–50 KB at 200 × 230 px, signature 10–20 KB at 140 × 60 px, left thumb 20–50 KB, handwritten declaration 50–100 KB at 800 × 400 px. Fix each file here, free.',
    intro: 'IBPS uses the same four uploads for PO, Clerk and RRB forms. Fix each one below to the exact KB and pixels; your files stay on your device.',
    docs: bankDocs,
    notes: [
      'Scan or photograph documents at 200 DPI or more, in colour.',
      'The declaration text is given in the notification; copy it exactly, in English, in your own handwriting.',
      'Some guides mention English or Hindi for the declaration and a name-and-date strip on the photo; follow the current notice.',
    ],
  },
  {
    slug: 'sbi-po', name: 'SBI PO', edition: '2026', checked: '2026-11-10', official: 'https://sbi.co.in/web/careers',
    title: 'SBI PO photo, signature, thumb and declaration size (2026)',
    description: 'SBI PO 2026 uploads: photo 20–50 KB at 200 × 230 px, signature 10–20 KB at 140 × 60 px, left thumb 20–50 KB at 240 × 240 px, declaration 50–100 KB at 800 × 400 px, plus a live photo. Fix each file here, free.',
    intro: 'SBI asks for four uploads and also takes a live photo during registration. Fix each upload below to the exact KB and pixels.',
    docs: bankDocs,
    notes: [
      'A live photo is captured during registration with your webcam, or by scanning a QR code with your phone.',
      'If the left thumb is not available, the right thumb can be used.',
      'Scan at 200 DPI or more, in true colour.',
    ],
  },
  {
    slug: 'neet-ug', name: 'NEET UG', edition: '2026', checked: '2026-11-10', official: 'https://neet.nta.nic.in/',
    title: 'NEET UG photo and signature size (2026): KB, format, rules',
    description: 'NEET UG 2026 uploads: passport photo JPG 10–200 KB on a white background with 80% face, signature JPG (sources differ: 4–30 KB or 10–100 KB), left thumb impression. Fix each file here, free.',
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
    slug: 'jee-main', name: 'JEE Main', edition: '2027 Session 1', checked: '2026-11-10', official: 'https://jeemain.nta.nic.in/',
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
    slug: 'upsc-cse', name: 'UPSC Civil Services', edition: '2026', checked: '2026-11-10', official: 'https://upsconline.nic.in/',
    title: 'UPSC photo and triple signature size (Civil Services 2026)',
    description: 'UPSC CSE 2026 uploads: photo JPG 20–200 KB on white background, triple signature JPG 20–100 KB (350–500 px), plus a live photo that must match. Fix each file here, free.',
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
    slug: 'ssc-cgl', name: 'SSC CGL / CHSL', edition: '2026', checked: '2026-11-10', official: 'https://ssc.gov.in/',
    title: 'SSC CGL and CHSL signature size and live photo rules (2026)',
    description: 'SSC 2026 forms take the photo live with your webcam or phone; the signature is uploaded as JPG, 10–20 KB, about 140 × 60 px (4 × 2 cm). Fix your signature here, free.',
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
];
