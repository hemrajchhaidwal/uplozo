// The converter for the Android app: the same code as the Chrome extension (image.js, docs.js, office-pdf.js),
// run inside the app's WebView. No network: inputs are read from /input/<id>, served by the app from the files
// the person picked.
import { convertImage } from '../lib/image.js';
import { fitPdf, imagesToPdf, mergeToPdf, pdfPageToPng, pdfThumbs, pdfLock, shrinkOffice } from '../lib/docs.js';
import { officeToPdf } from '../lib/office-pdf.js';
import { takenDate } from '../lib/exif.js';
import { t, setLang } from '../lib/i18n.js';
import './phone-words.js';

// docs.js finds the pdf.js worker through the extension API; here it sits next to the page.
if (!globalThis.chrome || !globalThis.chrome.runtime) globalThis.chrome = { runtime: { getURL: (p) => new URL(p, location.href).href } };

/** Can this WebView run the converter? (Android System WebView 69+ has everything for photos; PDFs need 80+.) */
export const canConvert = typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function';

export const isPdf = (f) => f.mime === 'application/pdf' || /\.pdf$/i.test(f.name);
export const isImage = (f) => /^image\//.test(f.mime) || /\.(jpe?g|png|webp|heic|heif|bmp)$/i.test(f.name);
export const isOffice = (f) => /\.(docx|xlsx|pptx|odt|ods|odp)$/i.test(f.name);
export const isWordOrExcel = (f) => /\.(docx|xlsx)$/i.test(f.name);

export async function readInput(f) {
  if (f.bytes) return f.bytes;
  const r = await fetch('/input/' + f.id);
  if (!r.ok) throw new Error(t('noAnswer'));
  f.bytes = new Uint8Array(await r.arrayBuffer());
  return f.bytes;
}

// HEIC photos (iPhone, some Samsung) need libheif: a large file, so it is loaded only when one is picked.
let heif = null;
function ensureHeif() {
  if (self.libheif) return Promise.resolve();
  if (!heif) heif = new Promise((res, rej) => { const s = document.createElement('script'); s.src = globalThis.__uplozoAsset ? globalThis.__uplozoAsset('vendor/libheif-bundle.js') : 'vendor/libheif-bundle.js'; s.onload = res; s.onerror = () => { heif = null; rej(new Error('libheif')); }; document.head.appendChild(s); });
  return heif;
}
const HEIC = /\.(heic|heif)$/i;
async function img(f, rule) {
  if (HEIC.test(f.name || '') || /hei[cf]/.test(f.mime || '')) await ensureHeif();
  return convertImage({ bytes: f.bytes, mime: f.mime, name: f.name, rule });
}

/** Photo date for the name-and-date strip (never today's date for an older photo). */
export async function photoDate(f) { try { return takenDate((await readInput(f)).subarray(0, 1024 * 1024)); } catch { return null; } }

/** Page-1 picture of a PDF (for the preview), or null. */
export async function pdfPreview(bytes, password) {
  try { const th = await pdfThumbs(bytes, password); return th.thumbs[0] || null; } catch { return null; }
}

/**
 * Fix the picked files for a rule. `ask` gets questions the person must answer:
 *   ask.password({name, wrong}) -> string|null, ask.page({thumbs, pages}) -> index|null, ask.keep({thumbs, pages, maxPages}) -> [index]|null
 * Returns {ok, bytes, mime, name, report, before?} | {ok:false, reason, steps?, code} | {cancelled:true}.
 */
export async function fix(files, rule, ask) {
  const types = rule.types || [];
  const pdfOnly = types.length > 0 && types.every((x) => x === 'application/pdf');
  const imagesOnly = types.length > 0 && types.every((x) => x.startsWith('image/'));
  for (const f of files) await readInput(f);
  if (files.some((f) => HEIC.test(f.name || '') || /hei[cf]/.test(f.mime || ''))) await ensureHeif();

  // Several files for a PDF: one PDF.
  if (pdfOnly && files.length > 1) {
    const passwords = {};
    for (;;) {
      const res = await mergeToPdf({ files, rule, passwords, img });
      if (!res.needPassword) return res;
      const pw = await ask.password({ name: files[res.file].name, wrong: !!res.wrong });
      if (!pw) return { cancelled: true };
      passwords[res.file] = pw;
    }
  }
  const f = files[0];

  if (isOffice(f)) {
    if (pdfOnly) {
      const steps = [t('openFileInOffice'), t('saveAsPdf'), t('pickNewPdf')];
      if (!isWordOrExcel(f)) return { ok: false, code: 'officeNeedsPdf', reason: t('officeNoPdf'), steps };
      const res = await officeToPdf({ bytes: f.bytes, name: f.name, rule });
      return res.ok ? res : { ...res, reason: t(res.code, { max: res.max, p: res.pages, n: res.maxPages }), steps };
    }
    const res = await shrinkOffice({ bytes: f.bytes, name: f.name, rule, img });
    return res.ok && res.bytes ? { ...res, mime: f.mime, name: f.name } : res;
  }

  if (isPdf(f)) {
    // Unlock first if it needs a password (every e-Aadhaar does).
    let password;
    for (let tries = 0; ; tries++) {
      const st = await pdfLock(f.bytes, password);
      if (!(st.lock === 'user' && !st.ok)) break;
      if (tries >= 3) return { ok: false, code: 'pdfWrongPassword', reason: t('pdfWrongPassword') };
      password = await ask.password({ name: f.name, wrong: !!st.wrong });
      if (!password) return { cancelled: true };
    }
    if (imagesOnly) {
      const th = await pdfThumbs(f.bytes, password);
      let page = 0;
      if (th.pages > 1) { page = await ask.page({ thumbs: th.thumbs, pages: th.pages }); if (page == null) return { cancelled: true }; }
      const { png, pages } = await pdfPageToPng({ bytes: f.bytes, page, password });
      const res = await convertImage({ bytes: png, mime: 'image/png', name: 'page.png', rule: { ...rule, fallback: true } });
      if (res.report) { res.report.fromType = 'PDF'; res.report.fromBytes = f.bytes.length; res.report.fromPages = pages; }
      return res;
    }
    let res = await fitPdf({ bytes: f.bytes, rule, password });
    if (res.ok && res.needPages) {
      const keep = await ask.keep({ thumbs: res.thumbs, pages: res.pages, maxPages: res.maxPages });
      if (!keep) return { cancelled: true };
      res = await fitPdf({ bytes: f.bytes, rule, keep, password });
    }
    if (res.ok && !res.unchanged) res = { ...res, mime: 'application/pdf', name: f.name.replace(/\.pdf$/i, '') + '.pdf', password };
    return res.ok && res.unchanged ? { ...res, bytes: f.bytes, mime: 'application/pdf', name: f.name } : res;
  }

  if (isImage(f)) {
    if (pdfOnly) return imagesToPdf({ files, rule, img });
    const res = await img(f, rule);
    return res.ok && res.unchanged ? { ...res, bytes: f.bytes, mime: f.mime, name: f.name } : res;
  }
  return { ok: false, code: 'unknownType', reason: t('noImages') };
}

// The screen (app.js) finds the engine here.
globalThis.UplozoEngine = { canConvert, fix, readInput, photoDate, pdfPreview, setLang };
