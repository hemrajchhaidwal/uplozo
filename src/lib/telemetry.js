// What Uplozo may send, and the filter every report goes through first.
// Never sent: file contents, file names, page addresses, anything typed into the page, or any ID for the user.
// Site names (hostnames) only when the user turned on "Include site names" (settings.shareSites).

/** Error codes, grouped by what the server should do with them. */
export const CODE_CLASS = {
  // Bugs: something broke. The server opens an issue and labels it for an automatic fix attempt.
  heicUnreadable: 'failure', pdfDamaged: 'failure', officeDamaged: 'failure', exception: 'failure', crash: 'failure',
  timeout: 'failure', noAnswer: 'failure', convNoStart: 'failure', unknownJob: 'failure', convFailed: 'failure',
  // Uplozo couldn't reach the limits. Worth improving, not urgent.
  imgTooBig: 'cannot_fit', imgTooSmall: 'cannot_fit', imgOutside: 'cannot_fit', imgPixels: 'cannot_fit',
  pdfTooBig: 'cannot_fit', imagesPdfTooBig: 'cannot_fit', officeNoPics: 'cannot_fit', officeStillBig: 'cannot_fit',
  // Expected situations with a clear message to the user. Counted only.
  oldOffice: 'unsupported', officeNeedsPdf: 'unsupported', noImages: 'unsupported', imgType: 'unsupported', pdfLocked: 'unsupported',
  siteVague: 'site', siteRejectedAfterRetry: 'site',
};
export const classify = (code) => CODE_CLASS[code] || 'failure';

const FILE_RE = /[^\s/\\"'<>]+\.(jpe?g|png|webp|heic|heif|gif|bmp|tiff?|pdf|docx?|xlsx?|pptx?|odt|ods|odp|txt|zip)\b/gi;
const URL_RE = /\b(?:https?|file|blob|data|chrome-extension):\/*[^\s"'<>)]*/gi;
const EMAIL_RE = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const LONG_NUM_RE = /\d[\d\s-]{7,}\d/g; // roll numbers, phone, ID numbers
const PATH_RE = /(?:[A-Za-z]:\\|\/(?:Users|home|private|var|tmp)\/)[^\s"'<>]*/g;

/** Strips anything that could identify a person, a file or a page from a piece of text. */
export function scrub(text, max = 300) {
  return String(text == null ? '' : text)
    .replace(URL_RE, '[link]')
    .replace(EMAIL_RE, '[email]')
    .replace(PATH_RE, '[path]')
    .replace(FILE_RE, (m, ext) => '[file.' + ext.toLowerCase() + ']')
    .replace(LONG_NUM_RE, '[number]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Only the parts of a stack trace that point into Uplozo's own files. */
export function scrubStack(stack) {
  return String(stack || '').split('\n').slice(0, 8)
    .map((l) => l.replace(/chrome-extension:\/\/[a-p]{32}\//g, 'ext/').replace(/https?:\/\/[^\s)]+/g, '[page]'))
    .map((l) => scrub(l, 160).replace(/\[link\]/g, '[page]'))
    .join('\n');
}

const SIZES = [50, 200, 500, 1024, 2048, 5120, 10240, 25600];
/** File size as a range ("200-500 KB"), never the exact number. */
export function sizeBucket(bytes) {
  const kb = (bytes || 0) / 1024;
  let lo = 0;
  for (const s of SIZES) { if (kb < s) return lo + '-' + s + ' KB'; lo = s; }
  return '>' + lo + ' KB';
}

const TYPE_OK = /^(image\/(jpeg|png|webp|heic|heif|gif|bmp)|application\/pdf|application\/msword|application\/vnd\.[\w.+-]+|text\/plain)$/;
/** A field's limits, as plain numbers and types only. */
export function ruleSummary(r) {
  if (!r) return null;
  const num = (v) => (typeof v === 'number' && isFinite(v) ? Math.round(v) : undefined);
  const out = {};
  if (Array.isArray(r.types)) out.types = r.types.filter((t) => TYPE_OK.test(t)).slice(0, 6);
  if (r.sizeKB) out.sizeKB = { min: num(r.sizeKB.min), max: num(r.sizeKB.max) };
  if (r.pixels) out.pixels = { width: num(r.pixels.width), height: num(r.pixels.height), mode: ['exact', 'max', 'min'].includes(r.pixels.mode) ? r.pixels.mode : undefined };
  if (r.pages) out.pages = num(r.pages);
  if (['photo', 'signature', 'document', 'certificate'].includes(r.kind)) out.kind = r.kind;
  return out;
}

/** A hostname, reduced to its registrable part plus one label ("ssc.gov.in", "apply.example.com"). */
export function cleanHost(h) {
  h = String(h || '').toLowerCase().replace(/^www\./, '');
  if (!/^[a-z0-9.-]{1,253}$/.test(h) || !h.includes('.')) return h === 'local-file' ? 'local-file' : null;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return '[ip]';
  return h;
}

/** A field's key for rules: name, id or label words, trimmed. Never its value. */
export const cleanField = (k) => scrub(k, 60).toLowerCase();

/**
 * Turns a raw event into what may leave the device.
 * @param {object} e raw event
 * @param {{shareSites:boolean}} s settings
 */
export function prepare(e, s) {
  const out = { type: e.type, code: e.code || 'exception', stage: e.stage || null };
  // Rule reports, rule outcomes and daily counts are signals, not problems.
  out.class = e.type === 'error' || e.type === 'crash' ? classify(out.code) : 'signal';
  if (e.msg) out.msg = scrub(e.msg, 240);
  if (e.stack) out.stack = scrubStack(e.stack);
  if (e.kind) out.kind = ['image', 'pdf', 'office', 'legacy'].includes(e.kind) ? e.kind : 'other';
  if (e.fromType) out.fromType = String(e.fromType).slice(0, 12).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (e.bytes != null) out.size = sizeBucket(e.bytes);
  if (e.rule) out.rule = ruleSummary(e.rule);
  if (e.source) out.source = String(e.source).replace(/[^a-z]/g, '').slice(0, 12);
  if (e.siteText) out.siteText = s.shareSites ? scrub(e.siteText, 200) : undefined;
  if (s.shareSites && e.host) { out.host = cleanHost(e.host); if (e.field) out.field = cleanField(e.field); }
  if (e.ruleId) out.ruleId = s.shareSites ? String(e.ruleId).slice(0, 40) : undefined;
  if (e.good != null) out.good = !!e.good;
  if (/^\d{4}-\d{2}-\d{2}$/.test(e.day || '')) out.forDay = e.day;
  if (e.counts && typeof e.counts === 'object') {
    out.counts = {};
    for (const [k, v] of Object.entries(e.counts).slice(0, 40)) if (/^[a-z_:]{1,40}$/.test(k) && Number.isInteger(v) && v >= 0) out.counts[k] = Math.min(v, 100000);
  }
  // A short signature so the server can group the same problem from many people.
  out.sig = [out.type, out.code, out.stage || '', (out.msg || '').replace(/\d+/g, '#').slice(0, 80)].join('|');
  Object.keys(out).forEach((k) => out[k] === undefined && delete out[k]);
  return out;
}

/** Checks a community rules download before Uplozo uses it: plain data, sane numbers, known types. */
export function validRules(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.rules)) return null;
  const rules = [];
  for (const r of data.rules.slice(0, 5000)) {
    if (!r || typeof r.host !== 'string' || typeof r.field !== 'string') continue;
    const host = cleanHost(r.host);
    if (!host || host === '[ip]') continue;
    const rule = ruleSummary(r.rule);
    if (!rule) continue;
    const s = rule.sizeKB;
    if (s && ((s.min != null && (s.min < 1 || s.min > 102400)) || (s.max != null && (s.max < 1 || s.max > 102400)) || (s.min != null && s.max != null && s.min > s.max))) continue;
    const p = rule.pixels;
    if (p && ((p.width != null && (p.width < 16 || p.width > 10000)) || (p.height != null && (p.height < 16 || p.height > 10000)))) continue;
    if (!rule.types?.length && !s && !p && !rule.pages) continue;
    rules.push({ id: String(r.id || host + '#' + r.field).slice(0, 40), host, field: r.field.toLowerCase().slice(0, 60), rule });
  }
  return { version: String(data.version || '').slice(0, 40), rules };
}
