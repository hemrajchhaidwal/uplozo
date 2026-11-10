// Original artwork for the generated pages (scripts/build-site.mjs): line icons, little file pictures, the
// "rejected → accepted" illustration for each tool, exam badges and the size diagram for each upload.
// Everything is inline SVG or HTML: no extra downloads, sharp on every screen, and text stays translatable.
// No third-party logos: exams get a lettered badge, not their emblem.

const svg = (body, w = 24, h = 24, extra = '') => '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true" focusable="false"' + extra + '>' + body + '</svg>';
const st = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';

// ---- line icons (24 × 24, currentColor) ----
const I = {
  photo: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="12" cy="11" r="3"/><path d="M6.5 19c1-2.6 3-4 5.5-4s4.5 1.4 5.5 4"/>',
  signature: '<path d="M3.5 16.5c2.5-1 3.5-6 5.5-6 2.2 0-.8 6 1.4 6 1.6 0 2.4-3.5 4-3.5 1.2 0 .8 2.2 2 2.2 1 0 1.8-.8 4.1-1.2"/><path d="M3.5 20h17"/>',
  thumb: '<path d="M8 20c-1.5-1.8-2.5-4.3-2.5-7.5a6.5 6.5 0 0 1 13 0c0 2-.3 3.6-.9 5"/><path d="M11 20.5c-1-1.6-2-4-2-7a3 3 0 0 1 6 0c0 2.5-.5 4.4-1.3 6"/><path d="M12 13.5c0 2.4.5 4.6 1.6 6.6"/>',
  doc: '<path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8z"/><path d="M14 3.5V8h4.5M8.5 12.5h7M8.5 16h5"/>',
  pdf: '<path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8z"/><path d="M14 3.5V8h4.5"/><path d="M8.5 16.5v-4h1.6a1.2 1.2 0 0 1 0 2.4H8.5M13 12.5v4h.9a2 2 0 0 0 0-4z"/>',
  unlock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.7"/><circle cx="12" cy="15.5" r="1.4"/>',
  merge: '<rect x="3.5" y="3.5" width="8" height="10" rx="1.5"/><rect x="12.5" y="3.5" width="8" height="10" rx="1.5"/><path d="M7.5 13.5v2.5a2 2 0 0 0 2 2H12m4.5-4.5v2.5a2 2 0 0 1-2 2H12m0 0v2.5"/>',
  compress: '<path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8z"/><path d="M14 3.5V8h4.5M12 10v6m-2.5-2.5L12 16l2.5-2.5"/>',
  images: '<rect x="6.5" y="3.5" width="14" height="12" rx="2"/><path d="M3.5 7.5v10a3 3 0 0 0 3 3h10"/><circle cx="11" cy="8" r="1.5"/><path d="m20.5 12.5-3.5-3.5-6.5 6.5"/>',
  word: '<path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8z"/><path d="M14 3.5V8h4.5M8.5 12l1.2 5 1.3-3.5 1.3 3.5 1.2-5"/>',
  upload: '<path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9"/><path d="M4.5 14.5v3a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5v-3"/>',
  sliders: '<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  download: '<path d="M12 4.5v11m-4.5-4.5L12 15.5l4.5-4.5"/><path d="M4.5 18.5h15"/>',
  shield: '<path d="M12 3.5 5 6.2v5.3c0 4.3 3 7.6 7 9 4-1.4 7-4.7 7-9V6.2z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  free: '<path d="M3.5 12.4V5a1.5 1.5 0 0 1 1.5-1.5h7.4l8.1 8.1a1.5 1.5 0 0 1 0 2.1l-6.3 6.3a1.5 1.5 0 0 1-2.1 0z"/><path d="M8.5 7.5h4m-4 2h4m-4 0c3 0 3 3.5 0 3.5l3.5 3"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="m6.5 6.5 11 11m0-11-11 11"/>',
  arrow: '<path d="M4.5 12h15m-5-5 5 5-5 5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4m8-4v4"/>',
  external: '<path d="M14 4.5h5.5V10M19.5 4.5 11 13"/><path d="M17.5 14v4a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  browser: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M3 9h18"/><circle cx="6" cy="6.8" r=".6" fill="currentColor"/><circle cx="8.2" cy="6.8" r=".6" fill="currentColor"/>',
  bolt: '<path d="M13 3.5 5.5 13.5h6L11 20.5l7.5-10h-6z"/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><path d="m3.5 6.5 1 1 2-2M3.5 12l1 1 2-2M3.5 17.5l1 1 2-2"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.1"/>',
};
export const icon = (name, size = 24, cls = '') => svg('<g ' + st + '>' + (I[name] || I.doc) + '</g>', 24, 24, ' class="ic' + (cls ? ' ' + cls : '') + '" style="width:' + size + 'px;height:' + size + 'px"');

// ---- little file pictures (the "thumbnail" of a file), 48 × 60 ----
const paper = (inner, w = 48, h = 60) => '<rect x=".75" y=".75" width="' + (w - 1.5) + '" height="' + (h - 1.5) + '" rx="5" fill="#fff" stroke="#D5DFDC" stroke-width="1.5"/>' + inner;
const T = {
  portrait: () => '<rect width="48" height="60" rx="5" fill="#EEF4F6"/><circle cx="24" cy="24" r="9.5" fill="#C9A68A"/><path d="M14.5 21c0-7 4.5-10.5 9.5-10.5s9.5 3.5 9.5 10.5c-2-3.4-5.5-5-9.5-5s-7.5 1.6-9.5 5z" fill="#2B2420"/><path d="M6 60c1.5-12 8.5-17.5 18-17.5S40.5 48 42 60z" fill="#2F5D7C"/><path d="M19.5 42.8 24 49l4.5-6.2" fill="#fff"/>',
  signature: () => paper('<path d="M7 38c5-2 6.5-14 11-14 4.4 0-1.5 13 3 13 3.4 0 4.6-8 8-8 2.6 0 1.6 5 4.2 5 2 0 3.4-1.4 7.8-2.4" fill="none" stroke="#1B2A6B" stroke-width="2.2" stroke-linecap="round"/><path d="M8 46h32" stroke="#E4EBE9" stroke-width="1.5"/>'),
  thumb: () => paper('<g fill="none" stroke="#1B2A6B" stroke-width="1.6" stroke-linecap="round" opacity=".85"><ellipse cx="24" cy="31" rx="13" ry="17"/><ellipse cx="24" cy="31.5" rx="9.5" ry="13"/><ellipse cx="24" cy="32" rx="6" ry="9"/><ellipse cx="24" cy="32.5" rx="2.6" ry="4.5"/></g>'),
  decl: () => paper('<g stroke="#E4EBE9" stroke-width="1.2"><path d="M7 16h34M7 24h34M7 32h34M7 40h34M7 48h34"/></g><g fill="none" stroke="#1B2A6B" stroke-width="1.5" stroke-linecap="round"><path d="M8 15c3-2 5 1 8-1s4 1 7-1 5 1 8-1 4 0 7-1"/><path d="M8 23c3-2 5 1 8-1s4 1 7-1 5 1 8-1"/><path d="M8 31c3-2 5 1 8-1s4 1 7-1 5 1 9-1"/><path d="M28 47c2-3 4 1 6-2s3 1 6-1"/></g>'),
  pdf: () => paper('<path d="M33 .75v9.5a2 2 0 0 0 2 2h12.25" fill="none" stroke="#D5DFDC" stroke-width="1.5"/><g fill="#E4EBE9"><rect x="8" y="18" width="26" height="3" rx="1.5"/><rect x="8" y="25" width="32" height="3" rx="1.5"/><rect x="8" y="32" width="29" height="3" rx="1.5"/></g><rect x="8" y="42" width="22" height="11" rx="3" fill="#C8321F"/><text x="19" y="50.3" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.5" font-weight="800" fill="#fff">PDF</text>'),
  locked: () => T.pdf() + '<rect x="26" y="30" width="18" height="15" rx="3" fill="#0B1715"/><path d="M29.5 30v-3.5a5.5 5.5 0 0 1 11 0V30" fill="none" stroke="#0B1715" stroke-width="2.4"/><circle cx="35" cy="37.5" r="2" fill="#F4A93B"/>',
  docx: () => paper('<g fill="#E4EBE9"><rect x="8" y="12" width="32" height="3" rx="1.5"/><rect x="8" y="19" width="26" height="3" rx="1.5"/><rect x="8" y="26" width="30" height="3" rx="1.5"/></g><rect x="8" y="42" width="28" height="11" rx="3" fill="#2B5CB8"/><text x="22" y="50.3" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.5" font-weight="800" fill="#fff">DOCX</text>'),
  stack: () => '<g transform="translate(6 0)"><rect x=".75" y=".75" width="34" height="44" rx="4" fill="#fff" stroke="#D5DFDC" stroke-width="1.5"/></g><g transform="translate(3 7)"><rect x=".75" y=".75" width="34" height="44" rx="4" fill="#fff" stroke="#D5DFDC" stroke-width="1.5"/></g><g transform="translate(0 14)"><rect x=".75" y=".75" width="34" height="44" rx="4" fill="#fff" stroke="#D5DFDC" stroke-width="1.5"/><rect x="6" y="8" width="20" height="3" rx="1.5" fill="#E4EBE9"/><rect x="6" y="15" width="24" height="3" rx="1.5" fill="#E4EBE9"/><rect x="6" y="29" width="18" height="9" rx="2.5" fill="#0B6E63"/></g>',
  photos: () => '<g transform="rotate(-6 24 30)"><rect x="4" y="8" width="36" height="46" rx="4" fill="#fff" stroke="#D5DFDC" stroke-width="1.5"/><rect x="8" y="12" width="28" height="30" rx="2" fill="#E6F3F0"/></g><rect x="9" y="5" width="36" height="46" rx="4" fill="#fff" stroke="#D5DFDC" stroke-width="1.5"/><rect x="13" y="9" width="28" height="30" rx="2" fill="#F1E3C8"/><path d="m13 35 9-9 6 6 4-4 9 9v2H13z" fill="#C9A26B"/><circle cx="34" cy="16" r="3" fill="#F4A93B"/>',
};
export const thumb = (kind, w = 48) => svg(T[kind] ? T[kind]() : T.pdf(), 48, 60, ' class="thumb" style="width:' + w + 'px;height:' + Math.round(w * 1.25) + 'px"');

// ---- per tool: icon, card line, and the rejected → accepted picture ----
export const TOOL_ART = {
  'resize-photo-in-kb': { icon: 'photo', before: 'portrait', after: 'portrait',
    en: { card: 'Any photo to the exact KB and pixels', form: 'Photograph · JPG · 20–50 KB · 200 × 230 px', bName: 'IMG_2041.HEIC', bSize: '4.7 MB', bWhy: 'Too big, wrong format', aName: 'photo.jpg', aSize: '48 KB · 200 × 230 px' },
    hi: { card: 'कोई भी फ़ोटो सही KB और पिक्सेल में', form: 'फ़ोटो · JPG · 20–50 KB · 200 × 230 px', bName: 'IMG_2041.HEIC', bSize: '4.7 MB', bWhy: 'बहुत बड़ी, ग़लत फ़ॉर्मेट', aName: 'photo.jpg', aSize: '48 KB · 200 × 230 px' } },
  'signature-resize': { icon: 'signature', before: 'signature', after: 'signature',
    en: { card: 'Phone photo of a signature → clean ink, right size', form: 'Signature · JPG · 10–20 KB · 140 × 60 px', bName: 'signature.jpg', bSize: '2.1 MB', bWhy: 'Grey paper, too big', aName: 'signature.jpg', aSize: '16 KB · 140 × 60 px' },
    hi: { card: 'हस्ताक्षर की फ़ोटो → साफ़ स्याही, सही साइज़', form: 'हस्ताक्षर · JPG · 10–20 KB · 140 × 60 px', bName: 'signature.jpg', bSize: '2.1 MB', bWhy: 'धूसर काग़ज़, बहुत बड़ी', aName: 'signature.jpg', aSize: '16 KB · 140 × 60 px' } },
  'compress-pdf': { icon: 'compress', before: 'pdf', after: 'pdf',
    en: { card: 'Bring a PDF under 100, 200 or 500 KB', form: 'Marksheet · PDF · under 200 KB', bName: 'marksheet.pdf', bSize: '3.8 MB', bWhy: 'Too big', aName: 'marksheet.pdf', aSize: '184 KB' },
    hi: { card: 'PDF को 100, 200 या 500 KB से छोटा करें', form: 'मार्कशीट · PDF · 200 KB से कम', bName: 'marksheet.pdf', bSize: '3.8 MB', bWhy: 'बहुत बड़ी', aName: 'marksheet.pdf', aSize: '184 KB' } },
  'unlock-aadhaar-pdf': { icon: 'unlock', before: 'locked', after: 'pdf',
    en: { card: 'Remove the e-Aadhaar password, on your device', form: 'Aadhaar · PDF · no password', bName: 'EAadhaar.pdf', bSize: 'Locked', bWhy: 'Form can’t open it', aName: 'aadhaar.pdf', aSize: 'Unlocked · 196 KB' },
    hi: { card: 'e-Aadhaar का पासवर्ड हटाएँ, अपने डिवाइस पर', form: 'आधार · PDF · बिना पासवर्ड', bName: 'EAadhaar.pdf', bSize: 'लॉक', bWhy: 'फ़ॉर्म खोल नहीं पाता', aName: 'aadhaar.pdf', aSize: 'अनलॉक · 196 KB' } },
  'merge-pdf': { icon: 'merge', before: 'stack', after: 'pdf',
    en: { card: 'Marksheets, ID sides and photos into one PDF', form: 'Documents · one PDF · under 500 KB', bName: '3 files', bSize: '10th, 12th, ID', bWhy: 'Form takes one file', aName: 'documents.pdf', aSize: '3 pages · 420 KB' },
    hi: { card: 'मार्कशीट, ID और फ़ोटो एक PDF में', form: 'दस्तावेज़ · एक PDF · 500 KB से कम', bName: '3 फ़ाइलें', bSize: '10वीं, 12वीं, ID', bWhy: 'फ़ॉर्म एक ही फ़ाइल लेता है', aName: 'documents.pdf', aSize: '3 पेज · 420 KB' } },
  'jpg-to-pdf': { icon: 'images', before: 'photos', after: 'pdf',
    en: { card: 'Photos of a certificate → one small PDF', form: 'Certificate · PDF · under 300 KB', bName: '2 photos', bSize: 'JPG · 6.2 MB', bWhy: 'Form wants a PDF', aName: 'certificate.pdf', aSize: '2 pages · 260 KB' },
    hi: { card: 'प्रमाणपत्र की फ़ोटो → एक छोटी PDF', form: 'प्रमाणपत्र · PDF · 300 KB से कम', bName: '2 फ़ोटो', bSize: 'JPG · 6.2 MB', bWhy: 'फ़ॉर्म PDF माँगता है', aName: 'certificate.pdf', aSize: '2 पेज · 260 KB' } },
  'word-to-pdf': { icon: 'word', before: 'docx', after: 'pdf',
    en: { card: 'Word or Excel file → PDF the form accepts', form: 'Resume · PDF only · under 500 KB', bName: 'resume.docx', bSize: '1.2 MB', bWhy: 'Wrong format', aName: 'resume.pdf', aSize: '1 page · 88 KB' },
    hi: { card: 'Word या Excel फ़ाइल → फ़ॉर्म वाली PDF', form: 'रिज़्यूमे · सिर्फ़ PDF · 500 KB से कम', bName: 'resume.docx', bSize: '1.2 MB', bWhy: 'ग़लत फ़ॉर्मेट', aName: 'resume.pdf', aSize: '1 पेज · 88 KB' } },
};
const W = { en: { form: 'The form asks for', no: 'Rejected', yes: 'Accepted', fixed: 'Fixed by Uplozo' }, hi: { form: 'फ़ॉर्म माँगता है', no: 'अस्वीकार', yes: 'स्वीकार', fixed: 'Uplozo ने ठीक किया' } };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// The "rejected → accepted" picture: plain HTML (so Hindi works), hidden from screen readers (the text says the same).
export function fixArt(art, lang) {
  const a = art[lang], w = W[lang];
  return '<figure class="fixart" aria-hidden="true"><div class="fa-form">' + icon('list', 16) + '<span><small>' + esc(w.form) + '</small>' + esc(a.form) + '</span></div>' +
    '<div class="fa-row"><div class="fa-file bad">' + thumb(art.before, 44) + '<div><b>' + esc(a.bName) + '</b><span>' + esc(a.bSize) + '</span><em>' + icon('x', 14) + esc(w.no) + ': ' + esc(a.bWhy) + '</em></div></div>' +
    '<div class="fa-arrow">' + icon('arrow', 20) + '</div>' +
    '<div class="fa-file good">' + thumb(art.after, 44) + '<div><b>' + esc(a.aName) + '</b><span>' + esc(a.aSize) + '</span><em>' + icon('check', 14) + esc(w.yes) + '</em></div></div></div>' +
    '<div class="fa-badge">' + icon('bolt', 14) + esc(w.fixed) + '</div></figure>';
}

// ---- exams: a lettered badge in a colour per field ----
const FIELD = { bank: ['#0B6E63', '#E6F3F0'], medical: ['#B4232F', '#FCE8EA'], engineering: ['#2B5CB8', '#E7EEFB'], civil: ['#6B3FA0', '#F0E9F8'], ssc: ['#9A5B00', '#FFF1DC'] };
const fieldOf = (slug) => (/^(ibps|sbi|rbi|bank)/.test(slug) ? 'bank' : /^(neet|aiims)/.test(slug) ? 'medical' : /^(jee|gate|cuet)/.test(slug) ? 'engineering' : /^(upsc|psc)/.test(slug) ? 'civil' : 'ssc');
export function examBadge(e, size = 56) {
  const [fg, bg] = FIELD[fieldOf(e.slug)];
  const word = e.name.split(/[\s/(]/)[0].slice(0, 4).toUpperCase();
  const fs = word.length >= 4 ? 15 : 18;
  return svg('<rect width="56" height="56" rx="16" fill="' + bg + '"/><rect x="1" y="1" width="54" height="54" rx="15" fill="none" stroke="' + fg + '" stroke-opacity=".25"/><text x="28" y="' + (28 + fs * 0.36) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="' + fs + '" letter-spacing="-.3" fill="' + fg + '">' + esc(word) + '</text>', 56, 56, ' class="exbadge" style="width:' + size + 'px;height:' + size + 'px"');
}

// ---- an upload's picture with its size drawn on: the frame has the upload's real proportions ----
const docKind = (d) => (d.rule && d.rule.types && d.rule.types.includes('application/pdf') ? 'pdf' : d.rule && d.rule.kind === 'signature' ? 'signature' : d.rule && d.rule.kind === 'thumb' ? 'thumb' : d.rule && d.rule.kind === 'document' ? 'decl' : 'portrait');
export const docIcon = (d) => ({ pdf: 'pdf', signature: 'signature', thumb: 'thumb', decl: 'doc', portrait: 'photo' })[docKind(d)];
export function specArt(d) {
  const kind = docKind(d), p = d.rule && d.rule.pixels;
  const exact = p && p.mode === 'exact';
  let w = 70, h = 88; // passport-like when the form fixes no pixels
  if (p) { const s = Math.min(116 / p.width, 100 / p.height); w = Math.max(40, Math.round(p.width * s)); h = Math.max(30, Math.round(p.height * s)); }
  if (kind === 'pdf') { w = 74; h = 96; }
  const W2 = 210, H2 = 140, x = Math.round((W2 - w) / 2) + 8, y = Math.round((H2 - h) / 2) + 6;
  const fill = { portrait: 'portrait', signature: 'signature', thumb: 'thumb', decl: 'decl', pdf: 'pdf' }[kind];
  const inner = '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" viewBox="0 0 48 60" preserveAspectRatio="xMidYMid slice">' + T[fill]() + '</svg>' +
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" fill="none" stroke="#0B6E63" stroke-width="1.5"/>';
  const dims = exact ? '<g stroke="#0B6E63" stroke-width="1" fill="#0B6E63" font-family="system-ui,sans-serif" font-size="11.5" font-weight="700">' +
    '<path d="M' + x + ' ' + (y - 9) + 'h' + w + 'M' + x + ' ' + (y - 13) + 'v8M' + (x + w) + ' ' + (y - 13) + 'v8"/><text x="' + (x + w / 2) + '" y="' + (y - 14) + '" text-anchor="middle" stroke="none">' + p.width + ' px</text>' +
    '<path d="M' + (x + w + 9) + ' ' + y + 'v' + h + 'M' + (x + w + 5) + ' ' + y + 'h8M' + (x + w + 5) + ' ' + (y + h) + 'h8"/><text x="' + (x + w + 14) + '" y="' + (y + h / 2 + 3.5) + '" stroke="none">' + p.height + ' px</text></g>' : '';
  return svg('<rect width="' + (W2 + 16) + '" height="' + (H2 + 12) + '" rx="14" fill="#F1F6F5"/>' + inner + dims, W2 + 16, H2 + 12, ' class="specart"');
}
