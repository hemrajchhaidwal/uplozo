// PDF and Office work. Runs in the offscreen document (extension page): pdf.js renders pages in a real
// worker, pdf-lib builds PDFs, JSZip opens Office files. Image encoding is delegated to the sandboxed
// image converter (passed in as `img`), so HEIC and JPEG handling stay in one place.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFDocument, PDFName } from 'pdf-lib';
import JSZip from 'jszip';
import { t } from './i18n.js';

let workerReady = false;
function initPdfjs() {
  if (workerReady) return;
  // The website's tool pages say where their files are (globalThis.__uplozoAsset); the extension uses its own URL.
  const where = globalThis.__uplozoAsset ? globalThis.__uplozoAsset('vendor/pdf.worker.mjs') : chrome.runtime.getURL('vendor/pdf.worker.mjs');
  pdfjs.GlobalWorkerOptions.workerPort = new Worker(where, { type: 'module' });
  workerReady = true;
}

const A4 = { w: 595.28, h: 841.89 }; // points

export const OFFICE_RE = /\.(docx|xlsx|pptx|odt|ods|odp)$/i;
export const LEGACY_RE = /\.(doc|xls|ppt)$/i;

async function openPdf(bytes, password) {
  initPdfjs();
  return pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, disableFontFace: false, useSystemFonts: true, ...(password ? { password } : {}) }).promise;
}

/**
 * Is the PDF locked, and can we open it? 'none' (not encrypted), 'owner' (encrypted but opens without a
 * password: printing/editing limits only), 'user' (needs the password to open, like every e-Aadhaar).
 * With a password: {lock:'user', ok:true} when it opens, wrong:true when it doesn't.
 */
export async function pdfLock(bytes, password) {
  // pdf-lib reads it: not encrypted. It refuses (encrypted, or encrypted parts it can't parse): ask pdf.js.
  try { await PDFDocument.load(bytes, { updateMetadata: false }); return { lock: 'none', ok: true }; }
  catch { /* encrypted or unusual: pdf.js decides below */ }
  try { const d = await openPdf(bytes); const n = d.numPages; await d.destroy(); return { lock: 'owner', ok: true, pages: n }; }
  catch (e) { if (!e || e.name !== 'PasswordException') throw e; }
  if (!password) return { lock: 'user', ok: false };
  try { const d = await openPdf(bytes, password); const n = d.numPages; await d.destroy(); return { lock: 'user', ok: true, pages: n }; }
  catch (e) { if (e && e.name === 'PasswordException') return { lock: 'user', ok: false, wrong: true }; throw e; }
}
const askPassword = (st) => ({ ok: false, needPassword: true, wrong: !!st.wrong, code: st.wrong ? 'pdfWrongPassword' : 'pdfNeedsPassword', reason: t(st.wrong ? 'pdfWrongPassword' : 'pdfNeedsPassword') });

/** Render one page (0-based) to a canvas at `dpi`. */
async function renderPage(doc, index, dpi) {
  const page = await doc.getPage(index + 1);
  const vp = page.getViewport({ scale: dpi / 72 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(vp.width));
  canvas.height = Math.max(1, Math.floor(vp.height));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // intent 'print' renders without requestAnimationFrame, which never fires in a hidden (offscreen) page.
  await page.render({ canvasContext: ctx, viewport: vp, intent: 'print' }).promise;
  const size = page.getViewport({ scale: 1 });
  page.cleanup();
  return { canvas, wPt: size.width, hPt: size.height };
}

function canvasJpeg(canvas, q) {
  const url = canvas.toDataURL('image/jpeg', q);
  const bin = atob(url.slice(url.indexOf(',') + 1));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Small thumbnails of every page (up to 40), for the page picker. */
export async function pdfThumbs(bytes, password) {
  const doc = await openPdf(bytes, password);
  const n = doc.numPages, thumbs = [];
  for (let i = 0; i < Math.min(n, 40); i++) {
    const { canvas } = await renderPage(doc, i, 18);
    thumbs.push(canvasJpeg(canvas, 0.7));
  }
  await doc.destroy();
  return { pages: n, thumbs };
}

/** Keep only some pages (0-based indices), losslessly. */
async function keepPages(bytes, keep) {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, keep);
  pages.forEach((p) => out.addPage(p));
  return new Uint8Array(await out.save({ useObjectStreams: true }));
}

/** Rebuild a PDF from page images, each page JPEG-encoded to fit a byte budget. */
async function rasterize(bytes, maxBytes, keep, password) {
  const doc = await openPdf(bytes, password);
  const idx = keep || [...Array(doc.numPages).keys()];
  const overhead = 2000 + idx.length * 600;
  const perPage = (maxBytes * 0.95 - overhead) / idx.length;
  for (const dpi of [150, 120, 100, 85, 72]) {
    const out = await PDFDocument.create();
    let ok = true, minQ = 1;
    for (const i of idx) {
      const { canvas, wPt, hPt } = await renderPage(doc, i, dpi);
      let lo = 0.3, hi = 0.92, best = null;
      const top = canvasJpeg(canvas, hi);
      if (top.length <= perPage) best = { b: top, q: hi };
      else {
        for (let k = 0; k < 6; k++) { const q = (lo + hi) / 2, b = canvasJpeg(canvas, q); if (b.length <= perPage) { best = { b, q }; lo = q; } else hi = q; }
      }
      canvas.width = 0;
      if (!best) { ok = false; break; }
      minQ = Math.min(minQ, best.q);
      const img = await out.embedJpg(best.b);
      out.addPage([wPt, hPt]).drawImage(img, { x: 0, y: 0, width: wPt, height: hPt });
    }
    if (!ok) continue;
    const saved = new Uint8Array(await out.save({ useObjectStreams: true }));
    if (saved.length <= maxBytes) { await doc.destroy(); return { bytes: saved, dpi, quality: minQ }; }
  }
  await doc.destroy();
  return null;
}

/**
 * Some portals also want a MINIMUM size ("PDF, 50 KB to 300 KB"), which a small digital PDF misses.
 * Pad with an XMP metadata packet: XMP allows trailing whitespace for exactly this kind of growth, so the pages
 * and every reader's view stay the same. When the file already has metadata, the padding goes in its own stream.
 */
export async function padPdf(bytes, targetBytes) {
  if (bytes.length >= targetBytes) return bytes;
  let extra = targetBytes - bytes.length;
  for (let attempt = 0; attempt < 3; attempt++) {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
    const ws = ' '.repeat(99) + '\n';
    const fill = ws.repeat(Math.ceil(Math.max(0, extra) / 100));
    const xmp = '<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"/></x:xmpmeta>\n' + fill + '<?xpacket end="w"?>';
    const hasMeta = !!doc.catalog.get(PDFName.of('Metadata'));
    const stream = doc.context.stream(new TextEncoder().encode(xmp), hasMeta ? {} : { Type: 'Metadata', Subtype: 'XML' });
    doc.catalog.set(PDFName.of(hasMeta ? 'UplozoPadding' : 'Metadata'), doc.context.register(stream));
    const out = new Uint8Array(await doc.save({ useObjectStreams: false }));
    if (out.length >= targetBytes) return out;
    extra += targetBytes - out.length + 200;
  }
  return bytes;
}

/** Pads a result up to the rule's minimum (a little above it), never past the maximum. */
async function atLeastMin(bytes, rule) {
  const kb = rule.sizeKB;
  if (!kb || kb.min == null || bytes.length >= kb.min * 1024) return bytes;
  const max = kb.max != null ? kb.max * 1024 : Infinity;
  const target = Math.min(Math.ceil(kb.min * 1024 * 1.03), max - 512);
  const out = await padPdf(bytes, target);
  return out.length <= max ? out : bytes;
}

/**
 * Fit a PDF to a rule: page limit and size limit.
 * @returns {{ok, unchanged?, bytes?, report?, needPages?, pages?, thumbs?, reason?}}
 */
export async function fitPdf({ bytes, rule, keep, password }) {
  let lock;
  try { lock = await pdfLock(bytes, password); } catch { return { ok: false, code: 'pdfDamaged', reason: t('pdfDamaged') }; }
  if (lock.lock === 'user' && !lock.ok) return askPassword(lock);
  let pageCount = lock.pages;
  if (!pageCount) {
    try { pageCount = (await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })).getPageCount(); }
    catch { return { ok: false, code: 'pdfDamaged', reason: t('pdfDamaged') }; }
  }

  const maxPages = rule.pages || null;
  if (maxPages && pageCount > maxPages && !keep) {
    const t = await pdfThumbs(bytes, password);
    return { ok: true, needPages: true, pages: pageCount, maxPages, thumbs: t.thumbs };
  }
  const report = { fromType: 'PDF', toType: 'PDF', fromBytes: bytes.length, fromPages: pageCount };
  const maxB = rule.sizeKB && rule.sizeKB.max != null ? rule.sizeKB.max * 1024 : Infinity;
  const minB = rule.sizeKB && rule.sizeKB.min != null ? rule.sizeKB.min * 1024 : 0;
  // Encrypted PDFs can't be edited page by page here, so they are redrawn as an unlocked copy. One that needs a
  // password to open is always unlocked (forms and the people checking them can't open it); one with only
  // editing limits is left alone when it already fits.
  if (lock.lock === 'user' || (lock.lock === 'owner' && (keep || bytes.length > maxB || bytes.length < minB))) {
    const r = await rasterize(bytes, maxB === Infinity ? 50 * 1024 * 1024 : maxB, keep, password);
    if (!r) return { ok: false, code: 'pdfTooBig', reason: t('pdfTooBig', { max: rule.sizeKB.max }) };
    const rb = await atLeastMin(r.bytes, rule);
    return { ok: true, bytes: rb, report: { ...report, toBytes: rb.length, toPages: keep ? keep.length : pageCount, how: 'unlocked', dpi: r.dpi, quality: r.quality, cleaned: lock.lock === 'user' ? ['unlocked'] : [] } };
  }
  if (!keep && bytes.length <= maxB && bytes.length >= minB) return { ok: true, unchanged: true, report };
  if (!keep && bytes.length < minB) {
    const padded = await atLeastMin(bytes, rule);
    if (padded.length < minB) return { ok: false, code: 'pdfTooSmall', reason: t('pdfTooSmall', { min: rule.sizeKB.min }) };
    return { ok: true, bytes: padded, report: { ...report, toBytes: padded.length, toPages: pageCount, how: 'padded', padded: true } };
  }

  let cur = bytes;
  if (keep) cur = await keepPages(bytes, keep);
  const pagesNow = keep ? keep.length : pageCount;
  if (cur.length <= maxB) { cur = await atLeastMin(cur, rule); return { ok: true, bytes: cur, report: { ...report, toBytes: cur.length, toPages: pagesNow, how: 'pages' } }; }

  // Lossless re-save first (drops unused objects, packs object streams).
  try {
    const resaved = new Uint8Array(await (await PDFDocument.load(cur)).save({ useObjectStreams: true }));
    if (resaved.length <= maxB) { const b = await atLeastMin(resaved, rule); return { ok: true, bytes: b, report: { ...report, toBytes: b.length, toPages: pagesNow, how: 'lossless' } }; }
  } catch { /* fall through to rasterizing */ }

  const r = await rasterize(cur, maxB, null);
  if (!r) return { ok: false, code: 'pdfTooBig', reason: t('pdfTooBig', { max: rule.sizeKB.max }) };
  const rb = await atLeastMin(r.bytes, rule);
  return { ok: true, bytes: rb, report: { ...report, toBytes: rb.length, toPages: pagesNow, how: 'pages-as-images', dpi: r.dpi, quality: r.quality } };
}

/**
 * Put one or more images on A4 pages as a single PDF under the size limit.
 * `img(file, rule)` converts an image with the sandboxed converter and returns JPEG bytes.
 */
export async function imagesToPdf({ files, rule, img }) {
  const maxB = rule.sizeKB && rule.sizeKB.max != null ? rule.sizeKB.max * 1024 : 1024 * 1024;
  let budget = (maxB * 0.95 - 3000) / files.length;
  for (let attempt = 0; attempt < 4; attempt++) {
    const out = await PDFDocument.create();
    const kb = Math.max(8, Math.floor(budget / 1024));
    for (const f of files) {
      const res = await img(f, { types: ['image/jpeg'], sizeKB: { max: kb }, pixels: { width: 1654, height: 2339, mode: 'max' }, kind: 'document', fallback: true }); // fallback: always hand back JPEG bytes, even for a file that already fits
      if (!res.ok || !res.bytes) return { ok: false, reason: res.reason || t('pdfImageFail'), code: res.code || 'pdfImageFail' };
      const jpg = await out.embedJpg(res.bytes);
      const page = out.addPage([A4.w, A4.h]);
      const m = 28, s = Math.min((A4.w - 2 * m) / jpg.width, (A4.h - 2 * m) / jpg.height);
      const w = jpg.width * s, h = jpg.height * s;
      page.drawImage(jpg, { x: (A4.w - w) / 2, y: (A4.h - h) / 2, width: w, height: h });
    }
    let bytes = new Uint8Array(await out.save({ useObjectStreams: true }));
    if (bytes.length <= maxB) {
      bytes = await atLeastMin(bytes, rule);
      return { ok: true, bytes, mime: 'application/pdf', name: 'document.pdf', report: { fromType: files.length > 1 ? files.length + ' images' : (files[0].name.split('.').pop() || 'IMG').toUpperCase(), toType: 'PDF', fromBytes: files.reduce((a, f) => a + f.bytes.length, 0), toBytes: bytes.length, toPages: files.length, how: 'images-to-pdf' } };
    }
    budget *= 0.75;
  }
  return { ok: false, code: 'imagesPdfTooBig', reason: t('imagesPdfTooBig', { kb: Math.round(maxB / 1024) }) };
}

/**
 * Several files for one PDF field ("all marksheets in a single PDF"): PDFs keep their pages (locked ones are
 * opened with the password given for them), pictures go on A4 pages; then the result is fitted to the limit.
 * @param {{files:Array<{bytes,mime,name}>, rule:object, passwords?:Object<number,string>, img:Function}} job
 */
export async function mergeToPdf({ files, rule, passwords = {}, img }) {
  const out = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const isPdf = f.mime === 'application/pdf' || /\.pdf$/i.test(f.name);
    if (isPdf) {
      let st;
      try { st = await pdfLock(f.bytes, passwords[i]); } catch { return { ok: false, code: 'pdfDamaged', reason: t('pdfDamagedNamed', { name: f.name }) }; }
      if (st.lock === 'user' && !st.ok) return { ...askPassword(st), file: i };
      if (st.lock === 'none') {
        const src = await PDFDocument.load(f.bytes, { updateMetadata: false });
        (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p));
      } else {
        const doc = await openPdf(f.bytes, passwords[i]);
        for (let k = 0; k < doc.numPages; k++) {
          const { canvas, wPt, hPt } = await renderPage(doc, k, 150);
          out.addPage([wPt, hPt]).drawImage(await out.embedJpg(canvasJpeg(canvas, 0.85)), { x: 0, y: 0, width: wPt, height: hPt });
          canvas.width = 0;
        }
        await doc.destroy();
      }
    } else {
      const res = await img(f, { types: ['image/jpeg'], sizeKB: { max: 1500 }, pixels: { width: 1654, height: 2339, mode: 'max' }, kind: 'document', fallback: true }); // fallback: always hand back JPEG bytes, even for a file that already fits
      if (!res.ok || !res.bytes) return { ok: false, reason: res.reason || t('pdfImageFail'), code: res.code || 'pdfImageFail' };
      const jpg = await out.embedJpg(res.bytes);
      const page = out.addPage([A4.w, A4.h]);
      const m = 28, s = Math.min((A4.w - 2 * m) / jpg.width, (A4.h - 2 * m) / jpg.height);
      page.drawImage(jpg, { x: (A4.w - jpg.width * s) / 2, y: (A4.h - jpg.height * s) / 2, width: jpg.width * s, height: jpg.height * s });
    }
  }
  const pages = out.getPageCount();
  if (rule.pages && pages > rule.pages) return { ok: false, code: 'mergeTooManyPages', reason: t('mergeTooManyPages', { p: pages, n: rule.pages }) };
  let bytes = new Uint8Array(await out.save({ useObjectStreams: true }));
  const maxB = rule.sizeKB && rule.sizeKB.max != null ? rule.sizeKB.max * 1024 : Infinity;
  const report = { fromType: files.length + ' files', toType: 'PDF', fromBytes: files.reduce((a, f) => a + f.bytes.length, 0), toPages: pages, how: 'merged', cleaned: ['merged'], merged: files.length };
  if (bytes.length > maxB) {
    const r = await rasterize(bytes, maxB, null);
    if (!r) return { ok: false, code: 'pdfTooBig', reason: t('pdfTooBig', { max: rule.sizeKB.max }) };
    bytes = r.bytes; report.dpi = r.dpi; report.quality = r.quality;
  }
  bytes = await atLeastMin(bytes, rule);
  return { ok: true, bytes, mime: 'application/pdf', name: 'documents.pdf', report: { ...report, toBytes: bytes.length } };
}

/** Render a PDF page to PNG bytes so the image converter can fit it to an image field. */
export async function pdfPageToPng({ bytes, page = 0, dpi = 200, password }) {
  const doc = await openPdf(bytes, password);
  const { canvas } = await renderPage(doc, Math.min(page, doc.numPages - 1), dpi);
  const url = canvas.toDataURL('image/png');
  canvas.width = 0;
  const n = doc.numPages;
  await doc.destroy();
  const bin = atob(url.slice(url.indexOf(',') + 1));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return { png: out, pages: n };
}

const MEDIA_RE = /^(word\/media|xl\/media|ppt\/media|Pictures)\/[^/]+\.(jpe?g|png)$/i;

/** Shrink an Office file by recompressing the pictures inside it. Text and layout are untouched. */
export async function shrinkOffice({ bytes, name, rule, img }) {
  const maxB = rule.sizeKB && rule.sizeKB.max != null ? rule.sizeKB.max * 1024 : Infinity;
  const report = { fromType: (name.split('.').pop() || '').toUpperCase(), fromBytes: bytes.length };
  report.toType = report.fromType;
  if (bytes.length <= maxB) return { ok: true, unchanged: true, report };
  let zip;
  try { zip = await JSZip.loadAsync(bytes); } catch { return { ok: false, code: 'officeDamaged', reason: t('officeDamaged') }; }
  const media = Object.keys(zip.files).filter((p) => MEDIA_RE.test(p));
  const repack = async () => new Uint8Array(await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 9 } }));
  let out = await repack();
  if (out.length <= maxB) return { ok: true, bytes: out, mime: undefined, name, report: { ...report, toBytes: out.length, how: 'repacked' } };
  if (!media.length) return { ok: false, code: 'officeNoPics', reason: t('officeNoPics', { kb: Math.round(out.length / 1024) }) };

  const sizes = await Promise.all(media.map(async (p) => (await zip.file(p).async('uint8array')).length));
  const mediaTotal = sizes.reduce((a, b) => a + b, 0);
  const rest = out.length - mediaTotal;
  for (const [scale, maxSide] of [[1, 1600], [0.7, 1200], [0.5, 900], [0.35, 700]]) {
    const room = Math.max(0, maxB * 0.95 - rest);
    for (let k = 0; k < media.length; k++) {
      const p = media[k];
      const orig = await zip.file(p).async('uint8array');
      const isPng = /\.png$/i.test(p);
      const share = Math.max(6, Math.floor(((room * (sizes[k] / mediaTotal)) * scale) / 1024));
      const res = await img({ bytes: orig, mime: isPng ? 'image/png' : 'image/jpeg', name: p }, { types: [isPng ? 'image/png' : 'image/jpeg'], sizeKB: { max: share }, pixels: { width: maxSide, height: maxSide, mode: 'max' } });
      if (res.ok && res.bytes && res.bytes.length < orig.length) zip.file(p, res.bytes);
    }
    out = await repack();
    if (out.length <= maxB) return { ok: true, bytes: out, name, report: { ...report, toBytes: out.length, how: 'pictures-shrunk', pictures: media.length } };
  }
  return { ok: false, code: 'officeStillBig', reason: t('officeStillBig', { kb: Math.round(out.length / 1024), max: Math.round(maxB / 1024) }) };
}
