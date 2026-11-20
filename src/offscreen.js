// The offscreen document: a hidden extension page. Images go to the sandboxed converter frame (HEIC needs it);
// PDF and Office work runs here, using that same image converter for the pictures inside.
import { fromB64, toB64 } from './lib/b64.js';
import { fitPdf, imagesToPdf, pdfPageToPng, shrinkOffice, mergeToPdf, pdfLock, pdfThumbs } from './lib/docs.js';
import { officeToPdf } from './lib/office-pdf.js';
import { partStore, INLINE_MAX } from './lib/chunks.js';
import { t, setLang } from './lib/i18n.js';

// Exposed for debugging in the converter page only.
self.__uplozoDocs = { fitPdf, pdfPageToPng };
const frame = document.getElementById('converter');
// The converter frame says when it is listening. (Waiting for its load event is not enough: this script is
// large, and the frame can finish loading before the listener exists, which would leave every job waiting.)
const ready = new Promise((resolve) => {
  const onMsg = (e) => { if (e.source === frame.contentWindow && e.data && e.data.kind === 'uplozo-ready') { window.removeEventListener('message', onMsg); clearInterval(ping); resolve(); } };
  window.addEventListener('message', onMsg);
  const ping = setInterval(() => { try { frame.contentWindow.postMessage({ kind: 'uplozo-ping' }, '*'); } catch { /* not there yet */ } }, 50);
});
const waiting = new Map();
// Big files arrive, and big results leave, in parts (see lib/chunks.js).
const parts = partStore();
let seq = 0;
let currentLang = 'en'; // the language of the page that sent the job, for messages written here

// Crashes in this page or the converter frame are reported (scrubbed by the background page).
const logCrash = (where, err) => { try { chrome.runtime.sendMessage({ type: 'uplozo:log', event: { type: 'crash', code: 'crash', stage: where, msg: String((err && err.message) || err), stack: err && err.stack } }); } catch { /* closing */ } };
self.addEventListener('error', (e) => logCrash('offscreen', e.error || e.message));
self.addEventListener('unhandledrejection', (e) => logCrash('offscreen', e.reason));

window.addEventListener('message', (e) => {
  if (e.source === frame.contentWindow && e.data && e.data.kind === 'uplozo-crash') { logCrash('sandbox', { message: e.data.msg, stack: e.data.stack }); return; }
  if (e.source !== frame.contentWindow || !e.data || e.data.kind !== 'uplozo-result') return;
  const done = waiting.get(e.data.id);
  if (done) { waiting.delete(e.data.id); done(e.data); }
});

/** Convert one image in the sandbox. Returns bytes (Uint8Array) rather than base64. */
async function sandboxImage({ bytes, mime, name }, rule) {
  await ready;
  const id = ++seq;
  const copy = bytes.slice();
  const res = await new Promise((resolve) => {
    waiting.set(id, resolve);
    frame.contentWindow.postMessage({ kind: 'uplozo-job', id, buffer: copy.buffer, mime, name, rule, lang: currentLang }, '*', [copy.buffer]);
  });
  return { ...res, bytes: res.buffer ? new Uint8Array(res.buffer) : null, before: res.beforeBuffer ? new Uint8Array(res.beforeBuffer) : null };
}

function pack(res) {
  const big = res.bytes && res.bytes.length > INLINE_MAX ? parts.keep(res.bytes) : null;
  return {
    ...(big ? { ref: big.ref, size: big.size, parts: big.parts } : {}),
    ok: res.ok, unchanged: res.unchanged, reason: res.reason, code: res.code, stack: res.stack, report: res.report,
    b64: res.bytes && !big ? toB64(res.bytes) : null, beforeB64: res.before ? toB64(res.before) : null, thumbB64: res.thumb ? toB64(res.thumb) : null,
    mime: res.mime, name: res.name,
    needPages: res.needPages, pages: res.pages, maxPages: res.maxPages, thumbs: res.thumbs ? res.thumbs.map(toB64) : null,
    needPassword: res.needPassword, wrong: res.wrong, file: res.file,
  };
}

async function job(msg) {
  currentLang = msg.lang === 'hi' ? 'hi' : 'en';
  setLang(currentLang);
  const files = (msg.files || []).map((f) => ({ bytes: f.ref ? parts.take(f.ref, f.size) : fromB64(f.b64), mime: f.mime, name: f.name }));
  const rule = msg.rule || {};
  switch (msg.op) {
    case 'image':
      return pack(await sandboxImage(files[0], rule));
    case 'pdf': {
      const res = await fitPdf({ bytes: files[0].bytes, rule, keep: msg.keep || null, password: msg.password || undefined });
      return pack({ ...res, mime: 'application/pdf', name: res.bytes ? (files[0].name.replace(/\.pdf$/i, '') || 'document') + '.pdf' : undefined });
    }
    case 'images2pdf':
      return pack(await imagesToPdf({ files, rule, img: sandboxImage }));
    case 'merge':
      return pack(await mergeToPdf({ files, rule, passwords: msg.passwords || {}, img: sandboxImage }));
    case 'pdf2img': {
      // Locked (e-Aadhaar): ask for the password. Several pages: ask which one becomes the picture.
      let st;
      try { st = await pdfLock(files[0].bytes, msg.password || undefined); } catch { return pack({ ok: false, code: 'pdfDamaged', reason: t('pdfDamaged') }); }
      if (st.lock === 'user' && !st.ok) return pack({ ok: false, needPassword: true, wrong: !!st.wrong, code: st.wrong ? 'pdfWrongPassword' : 'pdfNeedsPassword', reason: t(st.wrong ? 'pdfWrongPassword' : 'pdfNeedsPassword') });
      if (msg.page == null) {
        const th = await pdfThumbs(files[0].bytes, msg.password || undefined);
        if (th.pages > 1) return pack({ ok: true, needPages: true, pages: th.pages, maxPages: 1, thumbs: th.thumbs });
      }
      const { png, pages } = await pdfPageToPng({ bytes: files[0].bytes, page: msg.page || 0, password: msg.password || undefined });
      const res = await sandboxImage({ bytes: png, mime: 'image/png', name: 'page.png' }, rule);
      if (res.report) { res.report.fromType = 'PDF'; res.report.fromBytes = files[0].bytes.length; res.report.fromPages = pages; }
      // A rendered page is never "already fine": the field needs an image, so always hand over the image.
      if (res.ok && res.unchanged) return pack(await sandboxImage({ bytes: png, mime: 'image/png', name: 'page.png' }, { ...rule, fallback: true }));
      return pack(res);
    }
    case 'office2pdf': {
      const res = await officeToPdf({ bytes: files[0].bytes, name: files[0].name, rule });
      if (!res.ok) res.reason = t(res.code, { max: res.max, p: res.pages, n: res.maxPages });
      return pack(res);
    }
    case 'office': {
      const res = await shrinkOffice({ bytes: files[0].bytes, name: files[0].name, rule, img: sandboxImage });
      return pack({ ...res, mime: res.bytes ? files[0].mime : undefined });
    }
    default:
      return { ok: false, code: 'unknownJob', reason: t('unknownJob') };
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (!msg || msg.target !== 'offscreen') return false;
  if (msg.type === 'convert') {
    // Older single-image path kept for compatibility.
    sandboxImage({ bytes: fromB64(msg.b64), mime: msg.mime, name: msg.name }, msg.rule || {})
      .then((r) => reply(pack(r)), (e) => reply({ ok: false, code: 'convNoStart', reason: (e && e.message) || t('convNoStart'), stack: e && e.stack }));
    return true;
  }
  if (msg.type === 'put') {
    try { parts.put(msg.id, msg.index, msg.total, fromB64(msg.b64)); reply({ ok: true }); } catch (e) { reply({ ok: false, reason: e.message }); }
    return false;
  }
  if (msg.type === 'get') {
    try { reply({ ok: true, b64: toB64(parts.part(msg.ref, msg.index)) }); } catch (e) { reply({ ok: false, reason: e.message }); }
    return false;
  }
  if (msg.type === 'drop') { parts.drop(msg.id); reply({ ok: true }); return false; }
  if (msg.type === 'job') {
    job(msg).then(reply, (e) => reply({ ok: false, code: (e && e.code) || 'exception', reason: (e && e.message) || t('convFailed'), stack: e && e.stack }));
    return true;
  }
  return false;
});
