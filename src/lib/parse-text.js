// Reads upload limits out of human help text, for example
// "JPG/JPEG only, 20 KB to 50 KB, 200 x 230 pixels" or "PDF, max 2MB, up to 5 pages".
// Pure functions: no DOM, so they run in Node tests and in the content script.

const TYPE_WORDS = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain',
};

const NUM = '(\\d+(?:\\.\\d+)?)';
const UNIT = '(kb|kib|k|mb|mib|m)\\b';

// Hindi help text and error messages ("50 केबी से कम", "20 से 50 KB के बीच", "केवल जेपीजी") become the
// English forms the readers below understand. Word order differs in Hindi, so comparisons are rewritten whole.
const HI_NUM = '(\\d+(?:\\.\\d+)?)';
const HI_WORDS = [
  [/[\u0966-\u096f]/g, (d) => String(d.charCodeAt(0) - 0x966)],
  [/\u095b/g, '\u091c'], [/\u093c/g, ''], // ज़ -> ज, drop nukta: both spellings match
  [/किलो\s*बाइट|केबी|के\.बी\.?/g, ' kb '], [/मेगा\s*बाइट|एमबी|एम\.बी\.?/g, ' mb '],
  [/पिक्से?ल/g, ' pixels '], [/सेमी|से\.मी\.?/g, ' cm '], [/मिमी|मि\.मी\.?/g, ' mm '],
  [/पृष्ठों|पृष्ठ|पेजों|पेज/g, ' pages '],
  [/जेपीई?जी/g, ' jpg '], [/पीडीएफ/g, ' pdf '], [/पीएनजी/g, ' png '],
  [/केवल|सिर्फ/g, ' only '], [/अधिकतम/g, ' max '], [/न्यूनतम/g, ' min '],
  [/फोटो|तस्वीर|छायाचित्र/g, ' photo '], [/हस्ताक्षर/g, ' signature '], [/दस्तावेज/g, ' document '], [/प्रमाण\s*पत्र/g, ' certificate '],
];
function hindiToEnglish(t) {
  if (!/[\u0900-\u097f]/.test(t)) return t;
  t = t.toLowerCase();
  for (const [re, to] of HI_WORDS) t = t.replace(re, to);
  t = t.replace(/\s+/g, ' ');
  const U = '\\s*(kb|mb)';
  // "20 से 50 kb (तक | के बीच)" -> "20 kb to 50 kb"
  t = t.replace(new RegExp(HI_NUM + '\\s*(kb|mb)?\\s*से\\s*' + HI_NUM + U + '(?:\\s*(?:तक|के\\s*बीच|के\\s*मध्य))?', 'g'), (_, a, ua, b, ub) => a + ' ' + (ua || ub) + ' to ' + b + ' ' + ub);
  // "50 kb से कम / से अधिक नहीं / या उससे कम / तक" -> "max 50 kb";  "10 kb से अधिक / से कम नहीं" -> "min 10 kb"
  t = t.replace(new RegExp(HI_NUM + U + '\\s*(?:(?:या\\s*उससे|से)\\s*(?:कम(?!\\s*नहीं)|अधिक\\s*नहीं|ज्यादा\\s*नहीं)|तक)', 'g'), (_, n, u) => 'max ' + n + ' ' + u);
  t = t.replace(new RegExp(HI_NUM + U + '\\s*(?:(?:या\\s*उससे|से)\\s*(?:अधिक|ज्यादा)|से\\s*कम\\s*नहीं)', 'g'), (_, n, u) => 'min ' + n + ' ' + u);
  t = t.replace(new RegExp(HI_NUM + '\\s*pages\\s*(?:तक|से\\s*कम|से\\s*अधिक\\s*नहीं)', 'g'), (_, n) => 'up to ' + n + ' pages');
  return t;
}

export function normalize(text) {
  return hindiToEnglish(String(text || '').normalize('NFC'))
    .toLowerCase()
    .replace(/[‒–—−]/g, '-')
    .replace(/[×✕✖*]/g, ' x ')
    .replace(/(\d),(\d{3})\b/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

function toKB(value, unit) {
  const v = parseFloat(value);
  return /^m/.test(unit) ? Math.round(v * 1024) : Math.round(v);
}

/** @returns {{min?:number,max?:number}|null} */
export function parseSize(t) {
  // "20 kb to 50 kb", "20kb-50kb", "between 10 kb and 20 kb"
  let m = t.match(new RegExp(NUM + '\\s*' + UNIT + '\\s*(?:-|to|and|till|upto|up to)\\s*' + NUM + '\\s*' + UNIT));
  if (m) return order(toKB(m[1], m[2]), toKB(m[3], m[4]));
  // "20-50 kb", "between 10 and 20 kb", "10 to 20kb"
  m = t.match(new RegExp(NUM + '\\s*(?:-|to|and)\\s*' + NUM + '\\s*' + UNIT));
  if (m) return order(toKB(m[1], m[3]), toKB(m[2], m[3]));
  const out = {};
  // maximum
  m = t.match(new RegExp('(?:max(?:imum)?(?:\\s*(?:file\\s*)?size)?|up\\s*to|upto|less\\s*than|lesser\\s*than|not\\s*(?:to\\s*|be\\s*)?(?:exceed(?:ing)?|more\\s*than|greater\\s*than)|should\\s*not\\s*exceed|must\\s*not\\s*exceed|must\\s*be\\s*(?:under|below|less\\s*than)|under|below|within|size\\s*limit|limit|<=?)\\s*(?:is\\s*|of\\s*|:\\s*|-\\s*)?' + NUM + '\\s*' + UNIT));
  if (m) out.max = toKB(m[1], m[2]);
  // minimum
  m = t.match(new RegExp('(?:min(?:imum)?(?:\\s*(?:file\\s*)?size)?|at\\s*least|not\\s*less\\s*than|(?<!not\\s|no\\s|not\\sbe\\s)more\\s*than|(?<!not\\s|no\\s|not\\sbe\\s)greater\\s*than|above)\\s*(?:is\\s*|of\\s*|:\\s*|-\\s*)?' + NUM + '\\s*' + UNIT));
  if (m) out.min = toKB(m[1], m[2]);
  // "size: 2 mb" with nothing else: treat a lone size next to "size" as a maximum
  if (out.max == null && out.min == null) {
    m = t.match(new RegExp('(?:file\\s*)?size\\s*(?:should\\s*be\\s*|must\\s*be\\s*|:|-)?\\s*' + NUM + '\\s*' + UNIT));
    if (m) out.max = toKB(m[1], m[2]);
  }
  // "Photo (100 KB, Only .jpg files)": a lone size in brackets, right after the field name, is a maximum
  if (out.max == null && out.min == null) {
    m = t.match(new RegExp('\\(\\s*' + NUM + '\\s*' + UNIT + '\\s*[,;)]'));
    if (m) out.max = toKB(m[1], m[2]);
  }
  if (out.min != null && out.max != null && out.min > out.max) return order(out.min, out.max);
  return out.max != null || out.min != null ? out : null;
}

function order(a, b) {
  return a <= b ? { min: a, max: b } : { min: b, max: a };
}

const MAX_BEFORE = /(max(imum)?|up\s*to|not\s*(more|greater|exceed)|less\s*than|within|and)\s*(dimension|resolution|size)?\s*(of|:)?\s*$/;
const MIN_BEFORE = /(min(imum)?|at\s*least|not\s*less|between|from)\s*(dimension|resolution|size)?\s*(of|:)?\s*$/;

/**
 * Pixel limits. mode 'exact' | 'max' | 'min'; a 'max' rule may also carry minWidth/minHeight
 * ("minimum 350 x 350 and maximum 1000 x 1000"), and square: true when the text asks for a square image.
 * @returns {{width:number,height:number,mode:'exact'|'max'|'min',minWidth?:number,minHeight?:number,square?:boolean}|null}
 */
export function parsePixels(t) {
  const hasPxWord = /\b(px|pixels?|dimension|resolution)\b/.test(t);
  // "at least 600 pixels wide and 750 pixels tall" (width and height in words, no "x")
  const wide = t.match(/(at least|min(?:imum)?(?:\s+of)?|not less than|no less than)?\s*(\d{2,4})\s*(?:px|pixels?)\s*(?:wide|in width)\s*(?:and|by|,)?\s*(\d{2,4})\s*(?:px|pixels?)\s*(?:tall|high|in height)/);
  if (wide && +wide[2] >= 16 && +wide[3] >= 16) return { width: +wide[2], height: +wide[3], mode: wide[1] ? 'min' : 'exact' };
  const square = /\bsquare\b|\b1\s*:\s*1\b/.test(t) || undefined;
  const pairs = [];
  const re = /(\d{2,4})\s*(?:px|pixels?)?\s*x\s*(\d{2,4})\s*(px|pixels?)?/g;
  let m;
  while ((m = re.exec(t))) {
    if (m[3] || hasPxWord || /\d\s*(px|pixels?)\s*x/.test(m[0])) pairs.push({ w: +m[1], h: +m[2], at: m.index });
  }
  if (!pairs.length) {
    m = t.match(/width\s*(?:of\s*|:|-|=)?\s*(\d{2,4})\s*(?:px|pixels?)?[^\d]{0,40}?height\s*(?:of\s*|:|-|=)?\s*(\d{2,4})/);
    if (m) pairs.push({ w: +m[1], h: +m[2], at: m.index });
    else {
      m = t.match(/height\s*(?:of\s*|:|-|=)?\s*(\d{2,4})\s*(?:px|pixels?)?[^\d]{0,40}?width\s*(?:of\s*|:|-|=)?\s*(\d{2,4})/);
      if (m) pairs.push({ w: +m[2], h: +m[1], at: m.index });
    }
  }
  const ok = (p) => p.w >= 16 && p.h >= 16 && p.w <= 8000 && p.h <= 8000;
  const found = pairs.filter(ok).map((p) => {
    const before = t.slice(Math.max(0, p.at - 30), p.at);
    return { ...p, mode: MIN_BEFORE.test(before) ? 'min' : MAX_BEFORE.test(before) ? 'max' : 'exact' };
  });
  if (!found.length) return null;
  const lo = found.find((p) => p.mode === 'min');
  const hi = found.find((p) => p.mode === 'max' && (!lo || (p.w >= lo.w && p.h >= lo.h)) && p !== lo);
  // A range: two sizes, the first after "min/between/from", the second after "max/and/to".
  if (lo && hi && hi.at > lo.at) return { width: hi.w, height: hi.h, mode: 'max', minWidth: lo.w, minHeight: lo.h, ...(square && { square }) };
  const first = found[0];
  // "350 x 350 to 1000 x 1000"
  const next = found[1];
  if (next && next.at > first.at && /^\s*(?:px|pixels?)?\s*(?:-|to)\s*$/.test(t.slice(first.at, next.at).replace(/^\d{2,4}\s*(?:px|pixels?)?\s*x\s*\d{2,4}/, '')) && next.w >= first.w && next.h >= first.h)
    return { width: next.w, height: next.h, mode: 'max', minWidth: first.w, minHeight: first.h, ...(square && { square }) };
  const mode = first.mode;
  return { width: first.w, height: first.h, mode, ...(square && mode !== 'exact' && { square }) };
}

/** Physical size such as "3.5 cm x 4.5 cm" or "35mm x 45mm", converted to pixels at the stated DPI (default 200). */
export function parsePhysical(t) {
  const m = t.match(/(\d+(?:\.\d+)?)\s*(cm|mm|inch|inches|in)\s*x\s*(\d+(?:\.\d+)?)\s*(cm|mm|inch|inches|in)?\b/);
  if (!m) return null;
  const unit = m[4] || m[2];
  const toIn = (v, u) => (u === 'cm' ? v / 2.54 : u === 'mm' ? v / 25.4 : v);
  const dpiM = t.match(/(\d{2,4})\s*dpi/);
  const dpi = dpiM ? +dpiM[1] : 200;
  const width = Math.round(toIn(+m[1], m[2] || unit) * dpi);
  const height = Math.round(toIn(+m[3], unit) * dpi);
  if (width < 16 || height < 16) return null;
  return { width, height, mode: 'exact', dpi, guessedDpi: !dpiM };
}

export function parseTypes(t) {
  const found = new Set();
  const re = /(?:^|[^a-z0-9])\.?(jpe?g|png|webp|gif|heic|heif|pdf|docx?|txt)(?![a-z0-9])/g;
  let m;
  while ((m = re.exec(t))) found.add(TYPE_WORDS[m[1]]);
  if (/\bimage\s*(?:file|format)?s?\s*only\b/.test(t) && !found.size) {
    found.add('image/jpeg'); found.add('image/png');
  }
  return [...found];
}

/** "scanned at 200 DPI", "(200 dpi)": the resolution a portal wants written in the file. */
export function parseDpi(t) {
  const m = t.match(/(\d{2,4})\s*dpi\b/);
  const d = m ? +m[1] : null;
  return d && d >= 72 && d <= 1200 ? d : null;
}

/**
 * How a photo should look, when the text says so: a white/light background, and how much of the photo the face
 * should fill ("face should cover 75% of the photograph").
 * @returns {{background?:'white', face?:number, nameDate?:boolean}|null}
 */
export function parseLook(t) {
  const out = {};
  if (/\b(white|light|plain\s*white|off[\s-]*white)\b[^.;]{0,20}\bbackground|\bbackground\b[^.;]{0,20}\b(white|light)\b/.test(t)) out.background = 'white';
  const m = t.match(/\bface\b[^.;%]{0,40}?(\d{2})\s*%|(\d{2})\s*%[^.;]{0,30}?\bface\b/);
  const f = m ? +(m[1] || m[2]) : null;
  if (f && f >= 40 && f <= 90) out.face = f / 100;
  // "Name and date of taking the photograph should be written below the photo" (never "date of birth").
  const nd = '\\bname\\s*(?:and|&|with)\\s*(?:the\\s*)?date\\b(?!\\s*of\\s*birth)';
  if (new RegExp(nd + '[^.;]{0,50}\\b(photo|photograph|picture|bottom|below)').test(t) || new RegExp('\\b(photo|photograph)\\b[^.;]{0,60}' + nd).test(t)
    || /\bdate\s*of\s*taking\s*(the\s*)?(photo|photograph)/.test(t)) out.nameDate = true;
  // "All marksheets in a single PDF file", "combine them as one PDF", "merge the documents".
  if (/\b(single|one)\s*(pdf|file)\b|\b(combine|merge)[ds]?\b[^.;]{0,40}\b(pdf|file|documents?|marksheets?|certificates?)\b|\b(pdf|documents?|marksheets?|certificates?)\b[^.;]{0,40}\b(combined|merged)\b/.test(t)) out.onePdf = true;
  return Object.keys(out).length ? out : null;
}

export function parsePages(t) {
  if (/\b(single|one)\s*page\b|\b1\s*page\b/.test(t)) return 1;
  const m = t.match(/(?:max(?:imum)?(?:\s*of)?|up\s*to|upto|not\s*more\s*than|no\s*more\s*than|less\s*than|within)\s*(\d{1,3})\s*pages?/)
    || t.match(/(\d{1,3})\s*pages?\s*(?:max(?:imum)?|only|or\s*less)/);
  return m ? +m[1] : null;
}

export function parseKind(t) {
  if (/\bsignature|\bsign\b/.test(t)) return 'signature';
  if (/\bthumb\s*(impression|print)|left\s*thumb/.test(t)) return 'thumb';
  if (/\bphoto(graph)?\b|\bpassport\s*size|\bselfie|\bpicture\b/.test(t)) return 'photo';
  if (/\bcertificate|declaration|marksheet|mark\s*sheet|\bdocument|\bproof\b|\bresume\b|\bcv\b|\bid\s*card|aadha?ar|\bpan\s*card/.test(t)) return 'document';
  return null;
}

/**
 * Parse everything we can from one piece of help text.
 * @returns {{types:string[], sizeKB:{min?:number,max?:number}|null, pixels:object|null, pages:number|null, kind:string|null, dpi:number|null}}
 */
export function parseText(text) {
  const t = normalize(text);
  return {
    types: parseTypes(t),
    sizeKB: parseSize(t),
    pixels: parsePixels(t) || parsePhysical(t),
    pages: parsePages(t),
    kind: parseKind(t),
    dpi: parseDpi(t),
    look: parseLook(t),
  };
}

export { TYPE_WORDS };
