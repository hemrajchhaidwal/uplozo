// Sandboxed page (no extension APIs, null origin). The HEIC decoder needs dynamic code generation,
// which Chrome only allows in a sandboxed extension page. All conversion runs here.
import { convertImage } from './lib/image.js';
import { t, setLang } from './lib/i18n.js';

// No extension APIs here: crashes go to the offscreen page, which reports them.
const crash = (err) => { try { parent.postMessage({ kind: 'uplozo-crash', msg: String((err && err.message) || err), stack: err && err.stack }, '*'); } catch { /* gone */ } };
window.addEventListener('error', (e) => crash(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => crash(e.reason));

// Tell the offscreen page we're listening (now, and whenever it asks).
try { parent.postMessage({ kind: 'uplozo-ready' }, '*'); } catch { /* no parent */ }
window.addEventListener('message', async (e) => {
  if (e.data && e.data.kind === 'uplozo-ping') { e.source.postMessage({ kind: 'uplozo-ready' }, '*'); return; }
  const job = e.data;
  if (!job || job.kind !== 'uplozo-job') return;
  let out;
  setLang(job.lang);
  try {
    const res = await convertImage({ bytes: new Uint8Array(job.buffer), mime: job.mime, name: job.name, rule: job.rule || {} });
    out = { kind: 'uplozo-result', id: job.id, ...res, buffer: res.bytes ? res.bytes.buffer : null, beforeBuffer: res.before ? res.before.buffer : null, bytes: undefined, before: undefined };
  } catch (err) {
    out = { kind: 'uplozo-result', id: job.id, ok: false, code: (err && err.code) || 'exception', reason: (err && err.message) || t('convFailed'), stack: err && err.stack };
  }
  e.source.postMessage(out, '*', [out.buffer, out.beforeBuffer].filter(Boolean));
});
