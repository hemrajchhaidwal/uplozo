// The free tools on uplozo.globlly.com (/tools/..., /exams/...): choose a file, pick the form's limits, download
// the fixed file. The converter is Uplozo's own (the same code as the extension and the Android app), loaded only
// when a file is chosen, and it runs in this browser: nothing is uploaded.
import { QUALITY_WARN } from '../lib/quality.js';

const cfgEl = document.getElementById('uz-config');
const box = document.getElementById('uz-tool');
if (cfgEl && box) start(JSON.parse(cfgEl.textContent), box);

function start(cfg, root) {
  const hi = cfg.lang === 'hi';
  const S = hi ? {
    drop: 'फ़ाइल चुनें या यहाँ छोड़ें', dropMany: 'फ़ाइलें चुनें या यहाँ छोड़ें', choose: 'फ़ाइल चुनें', add: 'और जोड़ें', remove: 'हटाएँ',
    limits: 'फ़ॉर्म क्या माँगता है?', own: 'अपनी सीमा', minKB: 'कम से कम KB', maxKB: 'ज़्यादा से ज़्यादा KB', w: 'चौड़ाई px', h: 'ऊँचाई px', fmt: 'फ़ॉर्मेट', pages: 'ज़्यादा से ज़्यादा पेज',
    fix: 'ठीक करें', working: 'आपके डिवाइस पर ठीक हो रही है…', done: 'तैयार', download: 'डाउनलोड करें', again: 'दूसरी फ़ाइल', failed: 'यह फ़ाइल सीमा में नहीं आ सकी',
    already: 'यह फ़ाइल पहले से सीमा में है।', local: 'फ़ाइल इसी डिवाइस पर रहती है। कुछ अपलोड नहीं होता।',
    pwTitle: 'PDF का पासवर्ड', pwHint: 'ई-आधार: नाम के पहले 4 अक्षर CAPITAL में + जन्म का साल, जैसे ASHA1999', pwWrong: 'पासवर्ड नहीं चला। फिर कोशिश करें।', ok: 'ठीक है', cancel: 'रद्द करें',
    pageTitle: 'कौन-सा पेज?', keepTitle: 'ज़्यादा से ज़्यादा {n} पेज चुनें', pageN: 'पेज {i}', pickFirst: 'पहले फ़ाइल चुनें।', old: 'यह ब्राउज़र पुराना है। Chrome का नया वर्ज़न इस्तेमाल करें।',
    worse: 'सीमा में लाने के लिए बारीकी कम हुई। डाउनलोड से पहले देख लें।', small: 'फ़ाइल बहुत छोटी है; चेहरा या लिखावट मुश्किल से पढ़ी जा सकती है।',
  } : {
    drop: 'Choose a file or drop it here', dropMany: 'Choose files or drop them here', choose: 'Choose file', add: 'Add more', remove: 'Remove',
    limits: 'What does the form ask for?', own: 'Your own limits', minKB: 'Min KB', maxKB: 'Max KB', w: 'Width px', h: 'Height px', fmt: 'Format', pages: 'Max pages',
    fix: 'Fix file', working: 'Fixing on your device…', done: 'Ready', download: 'Download', again: 'Fix another file', failed: 'Couldn’t fit this file',
    already: 'This file already fits.', local: 'Your file stays on this device. Nothing is uploaded.',
    pwTitle: 'PDF password', pwHint: 'e-Aadhaar: first 4 letters of your name in CAPITALS + birth year, e.g. ASHA1999', pwWrong: 'That password didn’t work. Try again.', ok: 'OK', cancel: 'Cancel',
    pageTitle: 'Which page?', keepTitle: 'Choose up to {n} pages', pageN: 'Page {i}', pickFirst: 'Choose a file first.', old: 'This browser is too old for the converter. Please use a recent Chrome.',
    worse: 'It lost some detail to fit the limit. Check it before uploading.', small: 'The file is very small; a face or text may be hard to read.',
  };
  const T = (k, v = {}) => S[k].replace(/\{(\w+)\}/g, (_, x) => v[x]);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1).replace(/\.0$/, '') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
  const state = { files: [], preset: cfg.presets[0].id, own: {}, result: null, busy: false, error: null };

  // ---- the converter, loaded on first use ----
  let engine = null;
  window.__uplozoAsset = (p) => '/' + p;
  function loadEngine() {
    if (!engine) engine = new Promise((resolve, reject) => {
      if (typeof OffscreenCanvas === 'undefined') return reject(new Error(S.old));
      const s = document.createElement('script');
      s.src = '/vendor/engine.js';
      s.onload = () => { if (window.UplozoEngine) { window.UplozoEngine.setLang(cfg.lang); resolve(window.UplozoEngine); } else reject(new Error(S.old)); };
      s.onerror = () => { engine = null; reject(new Error(S.old)); };
      document.head.appendChild(s);
    });
    return engine;
  }

  function rule() {
    const p = cfg.presets.find((x) => x.id === state.preset);
    if (state.preset !== 'own' && p) return JSON.parse(JSON.stringify(p.rule));
    const o = state.own, n = (v) => (v === '' || v == null ? null : Number(v));
    const base = JSON.parse(JSON.stringify(cfg.presets[0].rule));
    const r = { types: o.fmt ? [o.fmt] : base.types, kind: base.kind };
    if (n(o.min) != null || n(o.max) != null) r.sizeKB = { ...(n(o.min) != null && { min: n(o.min) }), ...(n(o.max) != null && { max: n(o.max) }) };
    if (n(o.w) && n(o.h)) r.pixels = { width: n(o.w), height: n(o.h), mode: 'exact' };
    if (n(o.pages)) r.pages = n(o.pages);
    return r;
  }

  function render() {
    if (state.busy) { root.innerHTML = '<div class="uz-busy" role="status"><span class="uz-spin" aria-hidden="true"></span>' + esc(S.working) + '</div>'; return; }
    if (state.result) return renderResult();
    const c = cfg.controls || [];
    const ownForm = state.preset === 'own' ? '<div class="uz-own">' +
      (c.includes('kb') ? field('min', S.minKB) : '') + (c.includes('kb') || c.includes('maxkb') ? field('max', S.maxKB) : '') +
      (c.includes('px') ? field('w', S.w) + field('h', S.h) : '') + (c.includes('pages') ? field('pages', S.pages) : '') +
      (c.includes('format') ? '<label>' + esc(S.fmt) + '<select data-o="fmt"><option value="">JPG</option><option value="image/png"' + (state.own.fmt === 'image/png' ? ' selected' : '') + '>PNG</option></select></label>' : '') + '</div>' : '';
    root.innerHTML =
      '<label class="uz-drop" tabindex="-1"><input type="file" id="uz-file" accept="' + esc(cfg.accept) + '"' + (cfg.multiple ? ' multiple' : '') + '>' +
      '<span class="uz-drop-t"><b>' + esc(state.files.length ? (cfg.multiple ? S.add : S.choose) : (cfg.multiple ? S.dropMany : S.drop)) + '</b><small>' + esc(S.local) + '</small></span></label>' +
      (state.files.length ? '<ul class="uz-files">' + state.files.map((f, i) => '<li><span>' + esc(f.name) + ' · ' + kb(f.size) + '</span><button type="button" class="uz-link" data-rm="' + i + '">' + esc(S.remove) + '</button></li>').join('') + '</ul>' : '') +
      '<fieldset class="uz-presets"><legend>' + esc(S.limits) + '</legend>' + cfg.presets.map((p) => chip(p.id, p.label, p.note)).join('') + (c.length ? chip('own', S.own) : '') + '</fieldset>' + ownForm +
      (state.error ? '<p class="uz-err" role="alert"><b>' + esc(S.failed) + '</b><br>' + esc(state.error) + '</p>' : '') +
      '<button type="button" class="uz-btn" id="uz-go"' + (state.files.length ? '' : ' aria-disabled="true"') + '>' + esc(S.fix) + '</button>';
    const inp = root.querySelector('#uz-file');
    inp.onchange = () => { addFiles(inp.files); };
    root.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { state.files.splice(+b.dataset.rm, 1); render(); }));
    root.querySelectorAll('input[name="uz-p"]').forEach((r) => (r.onchange = () => { state.preset = r.value; state.error = null; render(); }));
    root.querySelectorAll('[data-o]').forEach((el) => (el.oninput = el.onchange = () => { state.own[el.dataset.o] = el.value.trim(); }));
    root.querySelector('#uz-go').onclick = () => (state.files.length ? run() : (state.error = S.pickFirst, render()));
  }
  const chip = (id, label, note) => '<label class="uz-chip"><input type="radio" name="uz-p" value="' + esc(id) + '"' + (state.preset === id ? ' checked' : '') + '><span>' + esc(label) + (note ? '<small>' + esc(note) + '</small>' : '') + '</span></label>';
  const field = (k, l) => '<label>' + esc(l) + '<input inputmode="numeric" pattern="[0-9]*" data-o="' + k + '" value="' + esc(state.own[k] || '') + '"></label>';

  async function addFiles(list) {
    const add = [];
    for (const file of list) add.push({ name: file.name, size: file.size, mime: file.type || guess(file.name), file });
    state.files = cfg.multiple ? state.files.concat(add) : add.slice(0, 1);
    state.error = null; render();
    loadEngine().catch(() => {}); // start loading the converter while the person picks the limits
  }
  const guess = (n) => (/\.pdf$/i.test(n) ? 'application/pdf' : /\.(heic|heif)$/i.test(n) ? 'image/heic' : /\.png$/i.test(n) ? 'image/png' : /\.docx$/i.test(n) ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : /\.xlsx$/i.test(n) ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : /\.jpe?g$/i.test(n) ? 'image/jpeg' : '');
  root.addEventListener('dragover', (e) => { e.preventDefault(); root.classList.add('uz-over'); });
  root.addEventListener('dragleave', () => root.classList.remove('uz-over'));
  root.addEventListener('drop', (e) => { e.preventDefault(); root.classList.remove('uz-over'); if (e.dataTransfer.files.length && !state.busy && !state.result) addFiles(e.dataTransfer.files); });

  // ---- questions during a fix ----
  function dialog(html) {
    const d = document.createElement('dialog');
    d.className = 'uz-dialog';
    d.innerHTML = '<form method="dialog">' + html + '</form>';
    document.body.appendChild(d);
    d.showModal();
    return d;
  }
  const ask = {
    password: ({ name, wrong }) => new Promise((resolve) => {
      const d = dialog('<h3>' + esc(S.pwTitle) + '</h3><p>' + esc(name) + '</p><input type="password" id="uz-pw" autocomplete="off" autocapitalize="characters" aria-label="' + esc(S.pwTitle) + '">' + (wrong ? '<p class="uz-err" role="alert">' + esc(S.pwWrong) + '</p>' : '') + '<p class="uz-small">' + esc(S.pwHint) + '</p><div class="uz-row"><button value="ok" class="uz-btn">' + esc(S.ok) + '</button><button value="no" class="uz-link">' + esc(S.cancel) + '</button></div>');
      d.addEventListener('close', () => { const v = d.returnValue === 'ok' ? d.querySelector('#uz-pw').value : ''; d.remove(); resolve(v || null); });
    }),
    page: ({ thumbs }) => pages(thumbs, 1, true).then((k) => (k ? k[0] : null)),
    keep: ({ thumbs, maxPages }) => pages(thumbs, maxPages, false),
  };
  function pages(thumbs, max, one) {
    return new Promise((resolve) => {
      const urls = thumbs.map((b) => URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })));
      const d = dialog('<h3>' + esc(one ? S.pageTitle : T('keepTitle', { n: max })) + '</h3><div class="uz-pages">' + urls.map((u, i) => '<label><img src="' + u + '" alt=""><span><input type="' + (one ? 'radio' : 'checkbox') + '" name="pg" value="' + i + '"' + (i < max ? ' checked' : '') + '> ' + esc(T('pageN', { i: i + 1 })) + '</span></label>').join('') + '</div><div class="uz-row"><button value="ok" class="uz-btn">' + esc(S.ok) + '</button><button value="no" class="uz-link">' + esc(S.cancel) + '</button></div>');
      d.addEventListener('close', () => {
        const k = [...d.querySelectorAll('input:checked')].map((x) => +x.value);
        urls.forEach(URL.revokeObjectURL); d.remove();
        resolve(d.returnValue === 'ok' && k.length && k.length <= max ? k : null);
      });
    });
  }

  async function run() {
    state.busy = true; state.error = null; render();
    let res;
    try {
      const E = await loadEngine();
      const files = await Promise.all(state.files.map(async (f) => ({ name: f.name, mime: f.mime, size: f.size, bytes: new Uint8Array(await f.file.arrayBuffer()) })));
      res = await E.fix(files, { ...rule(), clean: cfg.clean !== false }, ask);
      if (res && res.ok && res.bytes) res.preview = /^image\//.test(res.mime) ? res.bytes : res.mime === 'application/pdf' ? await E.pdfPreview(res.bytes) : null;
    } catch (e) { res = { ok: false, reason: String((e && e.message) || e) }; }
    state.busy = false;
    if (res && res.cancelled) return render();
    if (!res || !res.ok || !res.bytes) { state.error = (res && res.reason) || ''; return render(); }
    const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'application/pdf': '.pdf' }[res.mime] || '';
    const base = state.files.length === 1 ? state.files[0].name.replace(/\.[^.]+$/, '') : 'uplozo';
    state.result = { ...res, name: ext ? base + (res.unchanged ? '' : '-fixed') + ext : res.name };
    render();
  }

  function renderResult() {
    const r = state.result, rep = r.report || {};
    const url = URL.createObjectURL(new Blob([r.bytes], { type: r.mime }));
    const prev = r.preview ? URL.createObjectURL(new Blob([r.preview], { type: 'image/jpeg' })) : null;
    const facts = [(r.unchanged ? S.already + ' ' : '') + (rep.fromBytes && !r.unchanged ? kb(rep.fromBytes) + ' → ' : '') + '<b>' + kb(r.bytes.length) + '</b>'];
    if (rep.toW && rep.toH) facts.push(rep.toW + ' × ' + rep.toH + ' px');
    if (rep.toPages) facts.push(rep.toPages + (hi ? ' पेज' : rep.toPages === 1 ? ' page' : ' pages'));
    const softer = rep.ssim != null && rep.ssim < QUALITY_WARN;
    const tiny = /^image\//.test(r.mime) && rep.shrunk && Math.min(rep.toW || 999, rep.toH || 999) < 200;
    root.innerHTML = '<div class="uz-done" role="status"><h3>✓ ' + esc(S.done) + '</h3>' + (prev ? '<img class="uz-prev" src="' + prev + '" alt="">' : '') +
      '<p>' + facts.join(' · ') + '</p>' + (softer || tiny ? '<p class="uz-warn">' + esc(softer ? S.worse : S.small) + '</p>' : '') +
      '<a class="uz-btn" id="uz-dl" href="' + url + '" download="' + esc(r.name) + '">' + esc(S.download) + ' ' + esc(r.name) + '</a><button type="button" class="uz-link" id="uz-again">' + esc(S.again) + '</button></div>';
    root.querySelector('#uz-again').onclick = () => { URL.revokeObjectURL(url); if (prev) URL.revokeObjectURL(prev); state.result = null; state.files = []; render(); };
    root.querySelector('#uz-dl').focus();
  }

  render();
}
