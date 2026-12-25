// Runs in every page and frame at document_start, in the extension's isolated world.
// It catches a file pick before the site's own code sees it, works out the field's rules,
// has the file fixed on the device, and puts the fixed file back into the field.
import { detectRule, fieldKey, presetFor, FALLBACK, PRESETS } from './lib/rules.js';
import { activeOn, savedRule, saveRule, addRecent, settings, saveSettings } from './lib/store.js';
import { takenDate } from './lib/exif.js';
import { toB64, fromB64 } from './lib/b64.js';
import { createUI } from './ui/card.js';
import { QUALITY_WARN } from './lib/quality.js';
import { watchForRejection } from './lib/errwatch.js';
import { parseText } from './lib/parse-text.js';
import { t, setLang, resolveLang, getLang } from './lib/i18n.js';
import { createRemoteUI, hostRemoteCards, relayRects } from './ui/remote.js';
import { isDevTestPage } from './lib/devpage.js';
import { openerRule, withOpener, OPENER_MS } from './lib/opener.js';
import { CHUNK, INLINE_MAX, chunkCount, joinChunks } from './lib/chunks.js';

const HOST = location.hostname || 'local-file';
const IMAGE_RE = /\.(jpe?g|png|webp|avif|heic|heif|bmp)$/i;
const BIG = 2 * 1024 * 1024;
const TIMEOUT_MS = 25000;
const MB = 1024 * 1024;
// Time for one job: 50 s, plus 3 s for every MB over 5 MB (a 100 MB scanned PDF gets about 5 minutes), at most 15 min.
const budgetFor = (bytes) => TIMEOUT_MS * 2 + Math.min(14 * 60000, Math.max(0, bytes - 5 * MB) / MB * 3000);

let active = true;           // cached so we can decide synchronously inside the event
let ui = null;
let reinjecting = false;     // true while we dispatch our own events
const handling = new WeakSet();
// Reports go to the background page, which strips them down (lib/telemetry.js) and sends them only if allowed.
const log = (event) => { try { chrome.runtime.sendMessage({ type: 'uplozo:log', event: { host: HOST, ...event } }).catch(() => {}); } catch { /* context gone */ } };
const tally = (name, extra) => { try { chrome.runtime.sendMessage({ type: 'uplozo:count', name, extra }).catch(() => {}); } catch { /* context gone */ } };
const kindOf = (f) => (isImage(f) ? 'image' : isPdf(f) ? 'pdf' : isOffice(f) ? 'office' : isLegacy(f) ? 'legacy' : 'other');
let community = null; // field limits learned from many users, downloaded by the background page
async function loadCommunity() { try { community = (await chrome.storage.local.get('communityRules')).communityRules || null; } catch { community = null; } }
loadCommunity();
try { chrome.storage.onChanged.addListener((c) => { if (c.communityRules) loadCommunity(); }); } catch { /* context gone */ }
const retried = new WeakSet(); // fields we already retried once after a site error (one retry per field per page)
const watchers = new WeakMap(); // field -> stop() for the rejection watcher of its last delivery

function alive() { try { return !!chrome.runtime && !!chrome.runtime.id; } catch { return false; } }

async function refreshActive() {
  try { active = await activeOn(HOST); } catch { active = false; }
  try { setLang(resolveLang((await settings()).language)); } catch { /* keep the last language */ }
}
refreshActive();
try { chrome.storage.onChanged.addListener(refreshActive); } catch { /* context gone */ }

let localUI = null;
async function getLocalUI() {
  if (!localUI) { const s = await settings(); setLang(resolveLang(s.language)); localUI = createUI({ position: s.position, autoHideMs: s.autoHideMs }); }
  return localUI;
}
const inFrame = (() => { try { return window !== window.top; } catch { return true; } })();
// In a frame, cards are drawn by the main page (see ui/remote.js); the frame draws its own only if that fails.
async function getUI() {
  if (!ui) ui = inFrame && !location.protocol.startsWith('chrome-extension') ? createRemoteUI(getLocalUI) : await getLocalUI();
  return ui;
}

const isImage = (f) => /^image\/(jpeg|png|webp|avif|heic|heif|bmp)$/i.test(f.type) || IMAGE_RE.test(f.name);
const isHeicFile = (f) => /hei[cf]/i.test(f.type) || /\.(heic|heif)$/i.test(f.name);

function fieldLabel(input, rule) {
  const l = input.labels && input.labels[0] ? (input.labels[0].innerText || '').trim().split('\n')[0] : '';
  if (l && l.length < 40) return l.replace(/[*:]+\s*$/, '').trim();
  const k = rule && rule.kind;
  return k ? t('kind_' + k) : t('upload');
}

// ---- Putting files back --------------------------------------------------

function filesToList(files) {
  const dt = new DataTransfer();
  files.forEach((f) => dt.items.add(f));
  return dt;
}

function deliverToInput(input, files) {
  const dt = filesToList(files);
  reinjecting = true;
  try {
    input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  } finally {
    reinjecting = false;
  }
}

function deliverDrop(target, files, at) {
  const dt = filesToList(files);
  reinjecting = true;
  try {
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, composed: true, dataTransfer: dt, clientX: at.x, clientY: at.y }));
  } finally {
    reinjecting = false;
  }
}

// ---- Kinds of file -------------------------------------------------------------

const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
async function isLockedPdf(f) {
  try {
    const head = new Uint8Array(await f.slice(0, 65536).arrayBuffer());
    const tail = f.size > 65536 ? new Uint8Array(await f.slice(Math.max(65536, f.size - 65536)).arrayBuffer()) : new Uint8Array(0);
    const txt = (b) => { let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return s; };
    return /\/Encrypt\b/.test(txt(head)) || /\/Encrypt\b/.test(txt(tail));
  } catch { return false; }
}
// Runs a PDF job, asking for the password when the file needs one (up to 3 tries). The password goes only to
// the converter on this computer; it is never saved, logged or sent.
async function withPassword(run, ask, name) {
  let password = null, res = await run(null);
  for (let tries = 0; res && res.needPassword && tries < 3; tries++) {
    password = await ask.password({ name, wrong: !!res.wrong });
    if (!password) return { cancelled: true };
    res = await run(password);
  }
  return { res, password };
}
const OFFICE_RE = /\.(docx|xlsx|pptx|odt|ods|odp)$/i;
const LEGACY_RE = /\.(doc|xls|ppt)$/i;
const isOffice = (f) => OFFICE_RE.test(f.name);
const isLegacy = (f) => LEGACY_RE.test(f.name);
const handled = (f) => isImage(f) || isPdf(f) || isOffice(f) || isLegacy(f);

// ---- Converting -------------------------------------------------------------

// A file over INLINE_MAX goes to the converter in parts (Chrome refuses one message over 64 MiB).
async function sendParts(f) {
  const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const total = chunkCount(f.size);
  for (let i = 0; i < total; i++) {
    const b64 = toB64(new Uint8Array(await f.slice(i * CHUNK, (i + 1) * CHUNK).arrayBuffer()));
    const r = await chrome.runtime.sendMessage({ type: 'uplozo:put', id, index: i, total, b64 });
    if (!r || !r.ok) { chrome.runtime.sendMessage({ type: 'uplozo:drop', id }).catch(() => {}); throw new Error(t('noAnswer')); }
  }
  return { ref: id, size: f.size, mime: f.type, name: f.name };
}
// A big result comes back the same way.
async function getParts(ref, size, total) {
  const parts = [];
  for (let i = 0; i < total; i++) {
    const r = await chrome.runtime.sendMessage({ type: 'uplozo:get', ref, index: i });
    if (!r || !r.ok) throw new Error(t('noAnswer'));
    parts.push(fromB64(r.b64));
  }
  return joinChunks(parts, size);
}

/** Send one job to the converter. ops: image | pdf | images2pdf | pdf2img | office */
async function runJob(op, files, rule, extra = {}) {
  const t0 = performance.now();
  const payload = await Promise.all(files.map(async (f) => (f.size > INLINE_MAX ? sendParts(f) : { b64: toB64(new Uint8Array(await f.arrayBuffer())), mime: f.type, name: f.name })));
  let clean = true;
  try { clean = (await settings()).cleanup !== false; } catch { /* storage unavailable: default on */ }
  const res = await chrome.runtime.sendMessage({ type: 'uplozo:job', op, files: payload, rule: { ...rule, clean }, lang: getLang(), ...extra });
  if (!res) return { ok: false, code: 'noAnswer', reason: t('noAnswer') };
  if (!res.ok && !res.reason) { res.reason = t('noAnswer'); res.code = res.code || 'noAnswer'; }
  if (res.report) res.report.totalMs = Math.round(performance.now() - t0);
  const out = { ...res, before: res.beforeB64 ? fromB64(res.beforeB64) : null, thumb: res.thumbB64 ? fromB64(res.thumbB64) : null, thumbs: res.thumbs ? res.thumbs.map(fromB64) : null };
  if (res.ok && (res.b64 || res.ref)) {
    const bytes = res.ref ? await getParts(res.ref, res.size, res.parts) : fromB64(res.b64);
    out.file = new File([bytes], res.name || files[0].name, { type: res.mime || files[0].type, lastModified: Date.now() });
  }
  return out;
}

// Like withTimeout, but the clock stops while a card waits for the person (choosing pages, typing a name).
function withBudget(run, ms) {
  let left = ms, started = 0, timer = null, paused = false;
  return new Promise((resolve, reject) => {
    const arm = () => { started = Date.now(); timer = setTimeout(() => reject(new Error(t('tooLong'))), Math.max(0, left)); };
    const ctl = {
      pause() { if (paused) return; paused = true; clearTimeout(timer); left -= Date.now() - started; },
      resume() { if (!paused) return; paused = false; arm(); },
    };
    arm();
    run(ctl).then((v) => { clearTimeout(timer); resolve(v); }, (e) => { clearTimeout(timer); reject(e); });
  });
}
function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(t('tooLong'))), ms))]);
}

function plainRule(r) {
  return { types: r.types || [], sizeKB: r.sizeKB || null, pixels: r.pixels || null, pages: r.pages || null, kind: r.kind || null, dpi: r.dpi || null, look: r.look || null, fallback: !!r.fallback };
}

const overMax = (f, rule) => rule.sizeKB && rule.sizeKB.max != null && f.size > rule.sizeKB.max * 1024;
const underMin = (f, rule) => rule.sizeKB && rule.sizeKB.min != null && f.size < rule.sizeKB.min * 1024;

/**
 * Decide what to do with one file and do it.
 * @returns {Promise<{ok:boolean, unchanged?:boolean, file?:File, report?:object, before?:Uint8Array, reason?:string, title?:string, steps?:string[]}>}
 */
async function processFile(f, rule, ask) {
  const types = rule.types || [];
  const pdfOnly = types.length > 0 && types.every((t) => t === 'application/pdf');
  const imagesOnly = types.length > 0 && types.every((t) => t.startsWith('image/'));

  if (isLegacy(f)) {
    if (pdfOnly || overMax(f, rule)) return { ok: false, code: 'oldOffice', title: t('oldOfficeTitle'), reason: t('oldFormat', { name: f.name }), steps: [t('openInOffice'), pdfOnly ? t('saveAsPdf') : t('saveAsNew'), t('pickNewFile')] };
    return { ok: true, unchanged: true, file: f };
  }
  if (isOffice(f)) {
    if (pdfOnly) {
      // Word and Excel files are turned into a PDF on this computer; other formats (and failures) get the steps.
      const steps = [t('openFileInOffice'), t('saveAsPdf'), t('pickNewPdf')];
      if (!/\.(docx|xlsx)$/i.test(f.name)) return { ok: false, code: 'officeNeedsPdf', title: t('needsPdfTitle'), reason: t('officeNoPdf'), steps };
      const res = await runJob('office2pdf', [f], rule);
      return res.ok ? res : { ...res, title: t('needsPdfTitle'), steps };
    }
    if (!overMax(f, rule)) return { ok: true, unchanged: true, file: f };
    return runJob('office', [f], rule);
  }
  if (isPdf(f)) {
    const keepOriginal = { ok: true, unchanged: true, file: f, cancelled: true };
    if (imagesOnly) {
      // PDF into a picture field: unlock if needed, and let the person choose the page when there are several.
      const got = await withPassword((pw) => runJob('pdf2img', [f], rule, { password: pw }), ask, f.name);
      if (got.cancelled) return keepOriginal;
      let res = got.res;
      if (res.ok && res.needPages) {
        const keep = await ask.pages({ ...res, pick: true });
        if (!keep || !keep.length) return keepOriginal;
        res = await runJob('pdf2img', [f], rule, { password: got.password, page: keep[0] });
      }
      return res;
    }
    const locked = await isLockedPdf(f);
    if (!locked && !rule.pages && !overMax(f, rule) && !underMin(f, rule)) return { ok: true, unchanged: true, file: f };
    const got = await withPassword((pw) => runJob('pdf', [f], rule, { password: pw }), ask, f.name);
    if (got.cancelled) return keepOriginal;
    let res = got.res;
    if (res.ok && res.needPages) {
      const keep = await ask.pages(res);
      if (!keep) return keepOriginal;
      res = await runJob('pdf', [f], rule, { keep, password: got.password });
    }
    return res;
  }
  if (isImage(f)) {
    if (pdfOnly) return runJob('images2pdf', [f], rule);
    let jobRule = rule;
    // "Name and date of taking the photograph below the photo": ask once, with the date read from the photo.
    if (rule.look && rule.look.nameDate && rule.kind !== 'signature' && ask.stamp) {
      let s = {};
      try { s = await settings(); } catch { /* defaults */ }
      if (s.cleanup !== false) {
        let date = null;
        try { date = takenDate(new Uint8Array(await f.slice(0, 1024 * 1024).arrayBuffer())); } catch { /* no date */ }
        const st = await ask.stamp({ name: s.photoName || '', date, found: !!date });
        if (st) {
          jobRule = { ...rule, stamp: { name: st.name, date: st.date } };
          saveSettings({ photoName: st.remember ? st.name : '' }).catch(() => {});
        }
      }
    }
    const res = await runJob('image', [f], jobRule);
    if (res.ok && res.unchanged) res.file = f;
    return res;
  }
  return { ok: true, unchanged: true, file: f };
}

/**
 * The whole job for one pick.
 * @param {HTMLInputElement|null} input the field (null for a drop zone with no input we can find)
 * @param {File[]} files what the user picked
 * @param {(files: File[]) => void} deliver hands files to the site
 * @param {Element} anchor what the card must not cover
 * @param {object} [forced] a rule the user chose with Change, used instead of detection
 */
async function handle(input, files, deliver, anchor, forced) {
  const key = input ? fieldKey(input) : 'drop';
  let saved = null;
  try { saved = await savedRule(HOST, key); } catch { /* storage unavailable */ }
  const det = forced ? { rule: forced.rule, confidence: 1, source: forced.source }
    : input ? detectRule(input, saved, community) : { rule: saved || {}, confidence: saved ? 0.95 : 0, source: saved ? 'saved' : 'none' };
  let rule = det.rule, source = det.source;
  // No limits near the field (a popup "File Upload" box): use the ones written next to the link that opened it.
  if (!forced && input && !rule.sizeKB && !rule.pixels && !rule.pages) {
    const fromOpener = withOpener(rule, await lastOpener());
    if (fromOpener) { rule = fromOpener; source = 'opener'; det.confidence = Math.max(det.confidence, 0.55); }
  }
  const card = await getUI();
  const label = input ? fieldLabel(input, rule) : t('upload');

  // After we hand a file over, watch briefly for the site rejecting it, and retry once with the limits it states.
  const onRejected = (text) => {
    if (!input || retried.has(input)) return;
    retried.add(input);
    if (source === 'community') log({ type: 'rule_outcome', code: 'rejected', ruleId: det.ruleId, field: key, good: false });
    // File names in the message ("resume.docx is too big") say nothing about the field's rules: drop them.
    const p = parseText(String(text).replace(/\S+\.(jpe?g|png|webp|heic|heif|gif|bmp|pdf|docx?|xlsx?|pptx?|odt|txt)\b/gi, ' '));
    const learned = {};
    if (p.types.length) learned.types = p.types;
    if (p.sizeKB) learned.sizeKB = p.sizeKB;
    if (p.pixels) learned.pixels = p.pixels;
    if (p.pages) learned.pages = p.pages;
    if (!Object.keys(learned).length) { log({ type: 'error', code: 'siteVague', stage: 'site', siteText: text, field: key, rule: plainRule(rule), source }); card.siteSaid(text, anchor); return; }
    const merged = plainRule({ ...plainRule(rule), ...learned, kind: rule.kind || p.kind });
    saveRule(HOST, key, merged, 'error').catch(() => {});
    tally('retry', { source });
    // With "include site names" on, this teaches the server the field's real limits (see backend: community rules).
    log({ type: 'rule', code: 'learned', stage: 'site', field: key, rule: merged, siteText: text });
    card.retry(text, anchor);
    handle(input, files, deliver, anchor, { rule: merged, source: 'error' }).catch(() => {});
  };
  // The user chose their original on purpose (Undo / Upload original): stop watching, never re-fix it.
  const sendOriginal = (why) => {
    if (why === 'undo') { tally('undo', { source }); if (source === 'community') log({ type: 'rule_outcome', code: 'undo', ruleId: det.ruleId, field: key, good: false }); }
    if (input) { const prev = watchers.get(input); if (prev) { prev(); watchers.delete(input); } }
    deliver(files);
  };
  const send = (fs) => {
    // Start watching before handing over, so an error the site shows instantly still counts as new.
    if (input && !retried.has(input) && !(forced && forced.source === 'error')) {
      const prev = watchers.get(input); if (prev) prev();
      watchers.set(input, watchForRejection(input, onRejected));
    }
    deliver(fs);
  };

  const askPreset = () => new Promise((resolve) => card.confirm({ guess: rule.kind, canPdf: true, onPick: (k, remember) => resolve({ k, remember }), onOriginal: () => resolve(null) }, anchor));
  const applyPreset = (choice) => {
    const base = choice.k === 'light' ? FALLBACK : PRESETS[choice.k] || presetFor(choice.k);
    const r = plainRule({ ...base, kind: base.kind || rule.kind });
    if (choice.remember && choice.k !== 'light' && input) saveRule(HOST, key, r, 'preset').catch(() => {});
    return { rule: r, source: choice.k === 'light' ? 'fallback' : 'preset' };
  };

  const hasLimits = !!(rule.sizeKB || rule.pixels || rule.pages);
  if (!forced && (!hasLimits || det.confidence < 0.5)) {
    // No usable limits. Images that are clearly a problem get the question; everything else goes through.
    const needsHelp = files.some((f) => isImage(f) && (isHeicFile(f) || f.size > BIG || (rule.types && rule.types.length && !rule.types.includes(f.type))));
    const pdfField = rule.types && rule.types.length && rule.types.every((t) => t === 'application/pdf');
    const wrongKind = files.some((f) => (pdfField && (isImage(f) || isOffice(f))) || isLegacy(f));
    if (!needsHelp && !wrongKind) return send(files);
    if (needsHelp && !pdfField) {
      const choice = await askPreset();
      if (!choice) return sendOriginal();
      ({ rule, source } = applyPreset(choice));
    }
  }
  rule = plainRule(rule);

  const ask = {
    pages: (res) => new Promise((resolve) => card.pages({ thumbs: res.thumbs, pages: res.pages, maxPages: res.maxPages, pick: !!res.pick, onKeep: resolve, onCancel: () => resolve(null) }, anchor)),
    password: (o) => new Promise((resolve) => card.password({ ...o, onUnlock: resolve, onCancel: () => resolve(null) }, anchor)),
    addFiles: () => new Promise((resolve) => card.addFiles({ onFiles: resolve, onSkip: () => resolve(null) }, anchor)),
    stamp: (o) => new Promise((resolve) => card.stamp({ ...o, onAdd: (name, date, remember) => resolve({ name, date, remember }), onSkip: () => resolve(null) }, anchor)),
  };

  const workingTimer = setTimeout(() => card.working(rule, anchor), 500);
  let results;
  try {
    const pdfOnly = rule.types.length > 0 && rule.types.every((t) => t === 'application/pdf');
    let all = files;
    // "All marksheets in a single PDF" on a field that takes one file: offer to add the others here.
    // (Only on the main page: files can't be handed over from a card drawn for a frame.)
    const joinable = (f) => isPdf(f) || isImage(f);
    if (pdfOnly && files.length === 1 && joinable(files[0]) && rule.look && rule.look.onePdf && !inFrame) {
      clearTimeout(workingTimer);
      const more = await ask.addFiles();
      if (more && more.length) all = [files[0], ...more.filter(joinable).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))];
    }
    if (pdfOnly && all.length > 1 && all.every(joinable)) {
      // Several files for one PDF field: one PDF, in the order picked (PDF pages kept, pictures on A4 pages).
      results = [await withBudget(async (ctl) => {
        const passwords = {};
        for (;;) {
          const res = await runJob('merge', all, rule, { passwords });
          if (!res.needPassword) return res;
          clearTimeout(workingTimer); ctl.pause();
          const pw = await ask.password({ name: all[res.file].name, wrong: !!res.wrong });
          ctl.resume();
          if (!pw) return { ok: false, code: 'cancelled', reason: t('pdfNeedsPassword') };
          passwords[res.file] = pw;
        }
      }, TIMEOUT_MS + budgetFor(all.reduce((n, f) => n + f.size, 0)))];
    } else {
      results = [];
      for (const f of files) {
        results.push(await withBudget((ctl) => {
          const waitFor = (q) => async (o) => { clearTimeout(workingTimer); ctl.pause(); try { return await q(o); } finally { ctl.resume(); } };
          return processFile(f, rule, { pages: waitFor(ask.pages), stamp: waitFor(ask.stamp), password: waitFor(ask.password) });
        }, budgetFor(f.size)));
      }
    }
  } catch (e) {
    clearTimeout(workingTimer);
    deliver(files);
    card.error({ title: t('couldntFix'), reason: e.message }, anchor);
    log({ type: 'error', code: e.message === t('tooLong') ? 'timeout' : (e.code || 'exception'), stage: 'content', msg: e.message, stack: e.stack, kind: kindOf(files[0]), fromType: (files[0].name.split('.').pop() || ''), bytes: files[0].size, rule, source, field: key });
    tally('failed');
    return;
  }
  clearTimeout(workingTimer);

  const failed = results.find((r) => !r.ok);
  if (failed) {
    deliver(files);
    card.error({ title: failed.title || t('couldntFit'), reason: failed.reason, steps: failed.steps }, anchor);
    const ff = files[results.indexOf(failed)] || files[0];
    log({ type: 'error', code: failed.code || 'exception', stage: 'convert', msg: failed.code ? '' : failed.reason, stack: failed.stack, kind: kindOf(ff), fromType: (ff.name.split('.').pop() || ''), bytes: ff.size, rule, source, field: key });
    tally('failed');
    return;
  }
  const changed = results.filter((r) => !r.unchanged);
  if (!changed.length) { card.hide(); return send(files); }

  const fixedFiles = results.map((r) => r.file);
  const finish = () => {
    send(fixedFiles);
    const r = changed[0].report || {};
    const isImg = changed[0].file && /^image\//.test(changed[0].file.type);
    card.fixed({
      field: label,
      report: r,
      source,
      many: changed.length > 1 ? t('manyFixed', { n: changed.length }) : null,
      preview: isImg ? { before: changed[0].before, after: changed[0].file }
        : changed[0].thumb ? { after: new Blob([changed[0].thumb], { type: 'image/jpeg' }), save: changed[0].file } : null,
      onUndo: () => sendOriginal('undo'),
      site: HOST.replace(/^www\./, ''),
      onFeedback: (fb) => {
        try { chrome.runtime.sendMessage({ type: 'uplozo:feedback', data: { ...fb, host: HOST, field: key, fix: { ...r, source, rule } } }).catch(() => {}); } catch { /* context gone */ }
      },
      onChange: async () => {
        const choice = await askPreset();
        if (!choice) { card.hide(); sendOriginal(); return; }
        const pick = applyPreset(choice);
        handle(input, files, deliver, anchor, pick);
      },
    }, anchor);
    tally('fixed', { source });
    addRecent(HOST, { field: label, from: r.fromType + ' ' + Math.round((r.fromBytes || 0) / 1024) + ' KB', to: r.toType + ' ' + Math.round((r.toBytes || 0) / 1024) + ' KB' }).catch(() => {});
  };

  // Quality guard for images: warn when the file lost visible detail, or got too small to read.
  const risky = changed.find((r) => r.report && r.file && /^image\//.test(r.file.type) && ((r.report.ssim != null && r.report.ssim < QUALITY_WARN) || r.report.quality < 0.35 || (r.report.shrunk && Math.min(r.report.toW, r.report.toH) < 200)));
  if (risky) {
    card.readability({ report: risky.report, preview: { before: risky.before, after: risky.file }, onUse: finish, onOriginal: sendOriginal }, anchor);
    return;
  }
  finish();
}

// ---- Catching picks -----------------------------------------------------------

// The limits written next to the last link or button clicked, for a field that shows none (lib/opener.js).
// Only the numbers and file types are kept, and they go only to this extension's background page, so a field in
// another frame of the same tab can use them. Nothing is sent anywhere else.
let opener = null;
function onClick(e) {
  if (!active || reinjecting) return;
  const el = realTarget(e);
  if (!(el instanceof Element)) return;
  // Clicks on Uplozo's own cards are not the page's links.
  if (e.composedPath && e.composedPath().some((n) => n && n.tagName === 'UPLOZO-CARD')) return;
  let rule = null;
  try { rule = openerRule(el); } catch { return; }
  if (!rule) return;
  opener = { rule, at: Date.now() };
  try { chrome.runtime.sendMessage({ type: 'uplozo:opener', rule }).catch(() => {}); } catch { /* context gone */ }
}
// A new page in the tab starts with no remembered click.
if (!inFrame) { try { chrome.runtime.sendMessage({ type: 'uplozo:opener', clear: true }).catch(() => {}); } catch { /* context gone */ } }
async function lastOpener() {
  try {
    const r = await chrome.runtime.sendMessage({ type: 'uplozo:opener-get' });
    if (r && r.rule) return r.rule;
  } catch { /* background asleep or gone: use this frame's own */ }
  return opener && Date.now() - opener.at < OPENER_MS ? opener.rule : null;
}

function shouldCatch(input) {
  return input instanceof HTMLInputElement && input.type === 'file' && !reinjecting && active && alive() && input.files && input.files.length && [...input.files].some(handled);
}

const shadowHooked = new WeakSet();
function realTarget(e) {
  const path = e.composedPath ? e.composedPath() : null;
  return (path && path[0]) || e.target;
}

function onPick(e) {
  const input = realTarget(e);
  // A field inside a shadow root: its `change` event doesn't reach the window, so listen on that root too.
  const root = input && input.getRootNode && input.getRootNode();
  if (root instanceof ShadowRoot && !shadowHooked.has(root)) {
    shadowHooked.add(root);
    root.addEventListener('input', onPick, true);
    root.addEventListener('change', onPick, true);
  }
  if (reinjecting) return;
  if (handling.has(input)) { e.stopImmediatePropagation(); return; } // the change that follows an input event we already took
  if (!shouldCatch(input)) return;
  e.stopImmediatePropagation();
  // A new pick from the user replaces whatever we were watching for on this field, and gets its own retry.
  const prev = watchers.get(input); if (prev) { prev(); watchers.delete(input); }
  retried.delete(input);
  handling.add(input);
  const files = [...input.files];
  handle(input, files, (fs) => deliverToInput(input, fs), input)
    .catch(() => deliverToInput(input, files))
    .finally(() => setTimeout(() => handling.delete(input), 0));
}

// Drop zones: catch dropped files we can fix and re-drop the fixed ones on the same spot.
function onDrop(e) {
  if (reinjecting || !active || !alive()) return;
  const files = e.dataTransfer && e.dataTransfer.files ? [...e.dataTransfer.files] : [];
  if (!files.length || !files.some(handled)) return;
  const t0 = realTarget(e);
  const target = t0 instanceof Element ? t0 : document.body;
  if (target instanceof HTMLInputElement && target.type === 'file') return; // native input drops raise change
  e.preventDefault();
  e.stopImmediatePropagation();
  let input = null;
  for (let el = target, i = 0; el && i < 6 && !input; el = el.parentElement, i++) input = el.querySelector && el.querySelector('input[type=file]');
  const at = { x: e.clientX, y: e.clientY };
  handle(input, files, (fs) => deliverDrop(target, fs, at), input || target).catch(() => deliverDrop(target, files, at));
}

// The `input` event fires before `change` for file pickers; catch whichever comes first.
function attach() {
  window.addEventListener('input', onPick, true);
  window.addEventListener('change', onPick, true);
  window.addEventListener('drop', onDrop, true);
  window.addEventListener('click', onClick, true);
}
attach();
relayRects();
hostRemoteCards(getLocalUI);
// DEV test copy only (never in the published build): lets the live tester check the version, switch settings,
// back up and restore the owner's data, and reload the extension, since it can't open chrome://extensions.
// Only on the W3Schools Try-it page's main frame (src/lib/devpage.js); other sites see a normal Uplozo.
/* global UPLOZO_DEV */
if (UPLOZO_DEV && window.top === window && isDevTestPage(location.href)) { // UPLOZO_DEV is false in the published build, so this block is dropped
  try { document.documentElement.dataset.uplozoDev = chrome.runtime.getManifest().version; } catch { /* no root yet */ }
  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || typeof e.data.__uplozoDev !== 'string') return;
    const cmd = e.data.__uplozoDev;
    chrome.runtime.sendMessage({ type: 'uplozo:dev', cmd, patch: e.data.patch })
      .then((r) => window.postMessage({ __uplozoDevReply: cmd, ...(r || {}) }, '*'))
      .catch(() => window.postMessage({ __uplozoDevReply: cmd, ok: false }, '*'));
  });
}
// Alt+Shift+U (from the background page): the frame showing a card takes keyboard focus into it.
try {
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'uplozo:focus-card' && localUI) localUI.focusCard();
    return false;
  });
} catch { /* context gone */ }
// Pages that rebuild a frame with document.open()/document.write() (editors, previews, some portals)
// erase every listener on the window. Re-attach when the document is replaced; adding the same
// listener twice is a no-op, so this is safe to run often.
try { new MutationObserver(attach).observe(document, { childList: true }); } catch { /* very old engines */ }
