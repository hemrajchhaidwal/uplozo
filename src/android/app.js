// Uplozo for Android: the whole screen. Opened from the file picker ("Choose file" on a form) or the home screen.
// 1. pick the file(s)  2. say what the form asks for (a preset, the form's own words pasted, or custom)
// 3. Uplozo fixes it on the phone  4. hand it back to the form (or save / share).
import { parseText } from '../lib/parse-text.js';
import { setLang, t as libT } from '../lib/i18n.js';
// The converter (engine.js) is a separate, larger bundle loaded after the screen is up. On a phone whose WebView is
// too old to run it, the screen still works and photos are fixed by the app itself (NativeImage.kt).
const isPdf = (f) => f.mime === 'application/pdf' || /\.pdf$/i.test(f.name);
const isImage = (f) => /^image\//.test(f.mime || '') || /\.(jpe?g|png|webp|heic|heif|bmp|gif)$/i.test(f.name);
const isOffice = (f) => /\.(docx|xlsx|pptx|odt|ods|odp)$/i.test(f.name);
const isWordOrExcel = (f) => /\.(docx|xlsx)$/i.test(f.name);
let E = null; // the engine, once loaded
let canConvert = typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function';
const engineReady = new Promise((resolve) => {
  if (!canConvert) return resolve(null);
  const s = document.createElement('script');
  s.src = 'engine.js';
  s.onload = () => { E = window.UplozoEngine || null; if (!E || !E.canConvert) canConvert = false; resolve(E); };
  s.onerror = () => { canConvert = false; resolve(null); };
  document.head.appendChild(s);
});
const readInput = (f) => engineReady.then((e) => e && e.readInput(f));
const photoDate = (f) => engineReady.then((e) => (e ? e.photoDate(f) : null)).catch(() => null);
const pdfPreview = (b) => engineReady.then((e) => (e ? e.pdfPreview(b) : null)).catch(() => null);
const fix = async (files, rule, ask) => { const e = await engineReady; return e.fix(files, rule, ask); };

const A = window.UplozoAndroid || null; // the app's bridge (absent when this page is opened in a desktop browser for tests)
const info = (() => { try { return JSON.parse(A ? A.launchInfo() : (window.__launchInfo || '{}')); } catch { return {}; } })();
const store = { get(k, d) { try { const v = localStorage.getItem('uz.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('uz.' + k, JSON.stringify(v)); } catch { /* private */ } } };

// ---- language ------------------------------------------------------------------------------------------------
const langSetting = store.get('lang', 'auto');
const lang = langSetting === 'auto' ? (/^hi/.test(info.lang || navigator.language || '') ? 'hi' : 'en') : langSetting;
setLang(lang);
document.documentElement.lang = lang;
const S = {
  en: {
    titlePicker: 'Fix a file for this form', titleApp: 'Fix any file for an online form',
    subPicker: 'Choose your file, say what the form asks for, and it goes back to the form fixed.',
    subApp: 'Fixed on your phone. Nothing is uploaded anywhere.',
    step1: 'Your file', choose: 'Choose file', chooseMore: 'Add more files', change: 'Change', remove: 'Remove',
    step2: 'What does the form ask for?', paste: 'Or paste the form’s instructions', pasteHint: 'For example: JPG, 20 KB to 50 KB, 200 × 230 pixels',
    understood: 'Understood', nothingFound: 'No limits found in this text yet.',
    p_photo: 'Photo', p_photo_s: 'JPG · 20–50 KB · 200 × 230', p_sig: 'Signature', p_sig_s: 'JPG · 10–20 KB · 140 × 60',
    p_pdf: 'PDF', p_pdf_s: 'under 500 KB', p_jpg: 'Picture', p_jpg_s: 'JPG under 200 KB', p_small: 'Just smaller', p_small_s: 'same type, under 500 KB', p_custom: 'Custom', p_custom_s: 'type your own',
    fmt: 'File type', any: 'Same as now', minKB: 'Smallest (KB)', maxKB: 'Largest (KB)', width: 'Width (px)', height: 'Height (px)', pages: 'Max pages',
    fixIt: 'Fix it', working: 'Fixing your file…', onPhone: 'On your phone. Nothing is uploaded.',
    done: 'Ready for the form', useThis: 'Use this file', useOriginal: 'Use my original', save: 'Save', share: 'Share', again: 'Fix another file',
    failed: 'Couldn’t fit this file', tryOther: 'Try different limits', originalKept: 'Your original file is unchanged.',
    pwTitle: 'Enter the PDF password', pwLabel: 'Password', pwHint: 'e-Aadhaar: the first 4 letters of your name in CAPITALS and your birth year, e.g. ASHA1999.', pwWrong: 'That password didn’t work. Check capitals and try again.', pwOk: 'Unlock', cancel: 'Cancel', pwSafe: 'Used only on this phone, never saved or sent.',
    pageTitle: 'Which page should be the picture?', keepTitle: 'Keep up to {n} pages', keepBtn: 'Keep these pages', useBtn: 'Use this page', pageN: 'Page {i}',
    stampTitle: 'Add your name and the photo date?', stampWhy: 'The instructions ask for the name and the date the photo was taken, below the photo.', stampName: 'Name (as on the form)', stampDate: 'Date the photo was taken', stampDateFound: 'Read from the photo. Change it if it is wrong.', stampDateMissing: 'This photo doesn’t say when it was taken. Enter the date.', stampAdd: 'Add and fix', stampSkip: 'Without name and date',
    settings: 'Settings', language: 'Language', auto: 'Phone’s language', cleanup: 'Clean up photos and signatures', cleanupWhy: 'Signatures become dark ink on white; photos are centred on the face.', privacy: 'Privacy policy', close: 'Close',
    already: 'This file already fits. Nothing needed changing.', saved: 'Saved',
    keeping: 'Saving a copy…', keptPic: 'Saved in Pictures › Uplozo.', keptDoc: 'Saved in Download › Uplozo.',
    nextPic: 'Now open your form and tap Choose file: this is the newest photo, at the top.', nextDoc: 'Now open your form and tap Choose file: it is first under Recent.',
    keepFail: 'Couldn’t save a copy. Use Save or Share instead.', keepDenied: 'Without storage access the copy can’t be saved. Use Save or Share instead.',
    saveElse: 'Save somewhere else', howForm: 'How to use Uplozo in a form',
    keepSet: 'Keep a copy of files fixed for a form', keepSetWhy: 'Also saves them in Pictures or Download › Uplozo. Off: the file only goes to the form.',
    g_title: 'Two ways to use Uplozo', g_a: 'From the form', g_a1: 'In the form, tap Choose file (or Upload).', g_a2: 'In the list that opens, tap Uplozo – fix file.',
    g_a3: 'Seeing your photos instead? Tap Browse (or ⋮ › Browse), then ☰ and Uplozo.', g_a4: 'Fix it, tap Use this file, and it goes into the form.',
    g_b: 'Fix first, then pick', g_b1: 'Open Uplozo (or Gallery › Share › Uplozo) and fix your file.', g_b2: 'It’s saved in Pictures or Download › Uplozo.',
    g_b3: 'In the form, tap Choose file: your fixed file is the newest, at the top.', practice: 'Practice on a test form', gotIt: 'Got it',
    i_form: 'Application form', i_choose: 'Choose file', i_camera: 'Camera', i_files: 'Files', i_browse: 'Browse', i_recent: 'Recent', i_photos: 'Photos', oldWebview: 'This phone’s Android System WebView is old, so only photos and signatures can be fixed. Update it from the Play Store for PDFs and documents.',
    noPdfHere: 'Update Android System WebView from the Play Store to fix PDFs and documents on this phone.',
    from: 'From', to: 'to', pagesN: '{n} pages',
  },
  hi: {
    titlePicker: 'इस फ़ॉर्म के लिए फ़ाइल ठीक करें', titleApp: 'ऑनलाइन फ़ॉर्म के लिए कोई भी फ़ाइल ठीक करें',
    subPicker: 'फ़ाइल चुनें, बताएँ फ़ॉर्म क्या माँगता है, और ठीक फ़ाइल फ़ॉर्म में चली जाएगी।',
    subApp: 'आपके फ़ोन पर ही ठीक होती है। कहीं अपलोड नहीं होती।',
    step1: 'आपकी फ़ाइल', choose: 'फ़ाइल चुनें', chooseMore: 'और फ़ाइलें जोड़ें', change: 'बदलें', remove: 'हटाएँ',
    step2: 'फ़ॉर्म क्या माँगता है?', paste: 'या फ़ॉर्म के निर्देश यहाँ चिपकाएँ', pasteHint: 'जैसे: JPG, 20 KB से 50 KB, 200 × 230 पिक्सेल',
    understood: 'समझा गया', nothingFound: 'इस टेक्स्ट में अभी कोई सीमा नहीं मिली।',
    p_photo: 'फ़ोटो', p_photo_s: 'JPG · 20–50 KB · 200 × 230', p_sig: 'हस्ताक्षर', p_sig_s: 'JPG · 10–20 KB · 140 × 60',
    p_pdf: 'PDF', p_pdf_s: '500 KB से कम', p_jpg: 'तस्वीर', p_jpg_s: 'JPG, 200 KB से कम', p_small: 'बस छोटी', p_small_s: 'वही टाइप, 500 KB से कम', p_custom: 'अपनी सीमा', p_custom_s: 'ख़ुद भरें',
    fmt: 'फ़ाइल टाइप', any: 'जैसी अभी है', minKB: 'कम से कम (KB)', maxKB: 'ज़्यादा से ज़्यादा (KB)', width: 'चौड़ाई (px)', height: 'ऊँचाई (px)', pages: 'ज़्यादा से ज़्यादा पेज',
    fixIt: 'ठीक करें', working: 'फ़ाइल ठीक हो रही है…', onPhone: 'आपके फ़ोन पर। कुछ अपलोड नहीं होता।',
    done: 'फ़ॉर्म के लिए तैयार', useThis: 'यह फ़ाइल इस्तेमाल करें', useOriginal: 'मूल फ़ाइल इस्तेमाल करें', save: 'सेव करें', share: 'शेयर करें', again: 'दूसरी फ़ाइल ठीक करें',
    failed: 'यह फ़ाइल सीमा में नहीं आ सकी', tryOther: 'दूसरी सीमा आज़माएँ', originalKept: 'आपकी मूल फ़ाइल नहीं बदली।',
    pwTitle: 'PDF का पासवर्ड भरें', pwLabel: 'पासवर्ड', pwHint: 'ई-आधार: आपके नाम के पहले 4 अक्षर CAPITAL में और जन्म का साल, जैसे ASHA1999।', pwWrong: 'यह पासवर्ड नहीं चला। CAPITAL अक्षर देखकर फिर कोशिश करें।', pwOk: 'खोलें', cancel: 'रद्द करें', pwSafe: 'सिर्फ़ इसी फ़ोन पर इस्तेमाल, कभी सेव या भेजा नहीं जाता।',
    pageTitle: 'कौन-सा पेज फ़ोटो बने?', keepTitle: 'ज़्यादा से ज़्यादा {n} पेज रखें', keepBtn: 'ये पेज रखें', useBtn: 'यह पेज इस्तेमाल करें', pageN: 'पेज {i}',
    stampTitle: 'अपना नाम और फ़ोटो की तारीख़ जोड़ें?', stampWhy: 'निर्देशों में फ़ोटो के नीचे नाम और फ़ोटो खिंचने की तारीख़ माँगी गई है।', stampName: 'नाम (जैसा फ़ॉर्म में है)', stampDate: 'फ़ोटो खिंचने की तारीख़', stampDateFound: 'फ़ोटो से ली गई। ग़लत हो तो बदलें।', stampDateMissing: 'इस फ़ोटो में तारीख़ नहीं है। तारीख़ भरें।', stampAdd: 'जोड़ें और ठीक करें', stampSkip: 'नाम और तारीख़ के बिना',
    settings: 'सेटिंग्स', language: 'भाषा', auto: 'फ़ोन की भाषा', cleanup: 'फ़ोटो और हस्ताक्षर साफ़ करें', cleanupWhy: 'हस्ताक्षर सफ़ेद पर गहरी स्याही; फ़ोटो चेहरे पर केंद्रित।', privacy: 'प्राइवेसी पॉलिसी', close: 'बंद करें',
    already: 'यह फ़ाइल पहले से सीमा में है। कुछ बदलना नहीं पड़ा।', saved: 'सेव हो गई',
    keeping: 'कॉपी सेव हो रही है…', keptPic: 'Pictures › Uplozo में सेव हो गई।', keptDoc: 'Download › Uplozo में सेव हो गई।',
    nextPic: 'अब अपना फ़ॉर्म खोलें और Choose file दबाएँ: यह सबसे नई फ़ोटो है, सबसे ऊपर।', nextDoc: 'अब अपना फ़ॉर्म खोलें और Choose file दबाएँ: यह Recent में सबसे पहले है।',
    keepFail: 'कॉपी सेव नहीं हो सकी। सेव करें या शेयर करें इस्तेमाल करें।', keepDenied: 'स्टोरेज की अनुमति के बिना कॉपी सेव नहीं हो सकती। सेव करें या शेयर करें इस्तेमाल करें।',
    saveElse: 'कहीं और सेव करें', howForm: 'फ़ॉर्म में Uplozo कैसे इस्तेमाल करें',
    keepSet: 'फ़ॉर्म के लिए ठीक की गई फ़ाइलों की कॉपी रखें', keepSetWhy: 'उन्हें Pictures या Download › Uplozo में भी सेव करता है। बंद: फ़ाइल सिर्फ़ फ़ॉर्म में जाती है।',
    g_title: 'Uplozo इस्तेमाल करने के दो तरीके', g_a: 'फ़ॉर्म से', g_a1: 'फ़ॉर्म में Choose file (या Upload) दबाएँ।', g_a2: 'जो सूची खुले, उसमें Uplozo – फ़ाइल ठीक करें दबाएँ।',
    g_a3: 'सूची की जगह फ़ोटो दिख रही हैं? Browse (या ⋮ › Browse) दबाएँ, फिर ☰ और Uplozo।', g_a4: 'फ़ाइल ठीक करें, यह फ़ाइल इस्तेमाल करें दबाएँ, और वह फ़ॉर्म में चली जाएगी।',
    g_b: 'पहले ठीक करें, फिर चुनें', g_b1: 'Uplozo खोलें (या Gallery › Share › Uplozo) और फ़ाइल ठीक करें।', g_b2: 'वह Pictures या Download › Uplozo में सेव हो जाती है।',
    g_b3: 'फ़ॉर्म में Choose file दबाएँ: ठीक की गई फ़ाइल सबसे नई है, सबसे ऊपर।', practice: 'टेस्ट फ़ॉर्म पर आज़माएँ', gotIt: 'समझ गया',
    i_form: 'आवेदन फ़ॉर्म', i_choose: 'Choose file', i_camera: 'कैमरा', i_files: 'फ़ाइलें', i_browse: 'Browse', i_recent: 'Recent', i_photos: 'फ़ोटो', oldWebview: 'इस फ़ोन का Android System WebView पुराना है, इसलिए सिर्फ़ फ़ोटो और हस्ताक्षर ठीक हो सकते हैं। PDF और दस्तावेज़ों के लिए Play Store से अपडेट करें।',
    noPdfHere: 'PDF और दस्तावेज़ ठीक करने के लिए Play Store से Android System WebView अपडेट करें।',
    from: '', to: 'से', pagesN: '{n} पेज',
  },
}[lang];
const T = (k, v = {}) => (S[k] || libT(k, v) || k).replace(/\{(\w+)\}/g, (_, x) => (v[x] ?? ''));

// ---- presets ---------------------------------------------------------------------------------------------------
const JPG = ['image/jpeg'], PDF = ['application/pdf'];
const PRESETS = {
  photo: { types: JPG, sizeKB: { min: 20, max: 50 }, pixels: { width: 200, height: 230, mode: 'exact' }, kind: 'photo' },
  sig: { types: JPG, sizeKB: { min: 10, max: 20 }, pixels: { width: 140, height: 60, mode: 'exact' }, kind: 'signature' },
  pdf: { types: PDF, sizeKB: { max: 500 }, kind: 'document' },
  jpg: { types: JPG, sizeKB: { max: 200 }, pixels: { width: 1600, height: 1600, mode: 'max' }, kind: 'document' },
  small: { sizeKB: { max: 500 }, pixels: { width: 2000, height: 2000, mode: 'max' } },
};
const accept = (info.accept || []).filter(Boolean);
const formWantsImages = accept.length > 0 && accept.every((m) => m.startsWith('image/'));
const formWantsPdf = accept.length > 0 && accept.every((m) => m === 'application/pdf');

// ---- state and rendering -----------------------------------------------------------------------------------------
const state = { files: [], preset: store.get('preset', formWantsPdf ? 'pdf' : 'photo'), pasted: '', custom: store.get('custom', { fmt: '', min: '', max: '', w: '', h: '', pages: '' }), result: null, busy: false, error: null };
if (formWantsImages && state.preset === 'pdf') state.preset = 'photo';
if (formWantsPdf && !['pdf', 'custom'].includes(state.preset)) state.preset = 'pdf';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const kb = (n) => (n >= 1024 * 1024 ? (n / 1048576).toFixed(1).replace(/\.0$/, '') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
const fileType = (f) => (isPdf(f) ? 'PDF' : isOffice(f) ? (f.name.split('.').pop() || '').toUpperCase() : (f.name.split('.').pop() || 'IMG').toUpperCase().slice(0, 4));

/** The rule from what the person chose; pasted instructions win over the preset when they say something. */
function currentRule() {
  let rule;
  const p = state.pasted.trim() ? parseText(state.pasted) : null;
  if (p && (p.sizeKB || p.pixels || p.types.length)) {
    rule = { types: p.types, sizeKB: p.sizeKB, pixels: p.pixels, pages: p.pages, kind: p.kind, dpi: p.dpi, look: p.look };
  } else if (state.preset === 'custom') {
    const c = state.custom, n = (v) => (v === '' || v == null ? null : Number(v));
    rule = { types: c.fmt ? [c.fmt] : [], sizeKB: n(c.min) != null || n(c.max) != null ? { ...(n(c.min) != null && { min: n(c.min) }), ...(n(c.max) != null && { max: n(c.max) }) } : null };
    if (n(c.w) && n(c.h)) rule.pixels = { width: n(c.w), height: n(c.h), mode: 'exact' };
    if (n(c.pages)) rule.pages = n(c.pages);
  } else rule = JSON.parse(JSON.stringify(PRESETS[state.preset] || PRESETS.small));
  // The form's own accepted types (from the picker request) narrow the result type when the rule says nothing.
  if ((!rule.types || !rule.types.length) && accept.length && !accept.includes('*/*')) rule.types = accept.filter((m) => m !== 'image/*').length ? accept.filter((m) => !m.endsWith('/*')) : [];
  if ((!rule.types || !rule.types.length) && formWantsImages) rule.types = JPG;
  rule.clean = store.get('cleanup', true);
  return rule;
}

function describeRule(r) {
  const bits = [];
  if (r.types && r.types.length) bits.push([...new Set(r.types.map((m) => ({ 'image/jpeg': 'JPG', 'image/png': 'PNG', 'application/pdf': 'PDF', 'image/webp': 'WebP' }[m] || m.split('/')[1].toUpperCase())))].join('/'));
  if (r.sizeKB) bits.push(r.sizeKB.min != null && r.sizeKB.max != null ? r.sizeKB.min + '–' + r.sizeKB.max + ' KB' : r.sizeKB.max != null ? '≤ ' + r.sizeKB.max + ' KB' : '≥ ' + r.sizeKB.min + ' KB');
  if (r.pixels) bits.push((r.pixels.mode === 'max' ? '≤ ' : r.pixels.mode === 'min' ? '≥ ' : '') + r.pixels.width + ' × ' + r.pixels.height + (r.pixels.square ? ' □' : ''));
  if (r.pages) bits.push(T('pagesN', { n: r.pages }));
  if (r.dpi) bits.push(r.dpi + ' DPI');
  return bits.join(' · ');
}

const LOGO = '<svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#0B6E63"/><path d="M11.5 22v6.5h17V22" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="#F2A93B"/></svg>';

function render() {
  const root = $('#app');
  if (state.busy) { root.innerHTML = head() + '<section class="card center" aria-live="polite"><div class="spin" aria-hidden="true"></div><h2>' + esc(T('working')) + '</h2><p class="muted">' + esc(T('onPhone')) + '</p></section>'; return; }
  if (state.result) return renderResult();
  const r = currentRule();
  const presets = ['photo', 'sig', 'pdf', 'jpg', 'small', 'custom'].filter((k) => !(formWantsImages && k === 'pdf') && !(formWantsPdf && ['photo', 'sig', 'jpg'].includes(k)));
  const parsed = state.pasted.trim() ? parseText(state.pasted) : null;
  const pastedRule = parsed && (parsed.sizeKB || parsed.pixels || parsed.types.length);
  root.innerHTML = head() +
    (!canConvert ? '<p class="note warn" role="note">' + esc(T('oldWebview')) + '</p>' : '') +
    '<section class="card"><h2><span class="n">1</span>' + esc(T('step1')) + '</h2>' +
    (state.files.length ? '<ul class="files">' + state.files.map((f, i) => '<li><span class="tile">' + esc(fileType(f)) + '</span><span class="fn"><b>' + esc(f.name) + '</b><small>' + (f.size >= 0 ? kb(f.size) : '') + '</small></span><button class="link" data-rm="' + i + '" aria-label="' + esc(T('remove') + ' ' + f.name) + '">' + esc(T('remove')) + '</button></li>').join('') + '</ul>' : '') +
    '<div class="row"><button class="btn ' + (state.files.length ? 'sec' : 'pri') + '" id="pick">' + esc(state.files.length ? (wantsPdf(r) ? T('chooseMore') : T('change')) : T('choose')) + '</button></div></section>' +
    '<section class="card"><h2><span class="n">2</span>' + esc(T('step2')) + '</h2>' +
    '<div class="chips" role="radiogroup" aria-label="' + esc(T('step2')) + '">' + presets.map((k) => '<button role="radio" aria-checked="' + (!pastedRule && state.preset === k) + '" class="chip" data-p="' + k + '"><b>' + esc(T('p_' + k)) + '</b><small>' + esc(T('p_' + k + '_s')) + '</small></button>').join('') + '</div>' +
    (!pastedRule && state.preset === 'custom' ? customForm() : '') +
    '<label class="fld" for="paste">' + esc(T('paste')) + '</label><textarea id="paste" rows="2" placeholder="' + esc(T('pasteHint')) + '">' + esc(state.pasted) + '</textarea>' +
    (state.pasted.trim() ? '<p class="parsed" aria-live="polite">' + (pastedRule ? '<b>' + esc(T('understood')) + ':</b> ' + esc(describeRule(r)) : esc(T('nothingFound'))) + '</p>' : '') +
    '</section>' +
    (info.mode === 'app' && !state.files.length ? '<button class="link how" id="how">' + esc(T('howForm')) + '</button>' : '') +
    (state.error ? '<section class="card err" role="alert"><h2>' + esc(T('failed')) + '</h2><p>' + esc(state.error.reason || '') + '</p>' + (state.error.steps ? '<ol>' + state.error.steps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ol>' : '') + '<p class="muted">' + esc(T('originalKept')) + '</p></section>' : '') +
    '<div class="bottom"><p class="sum">' + esc(describeRule(r)) + '</p><button class="btn pri big" id="go"' + (state.files.length ? '' : ' disabled') + '>' + esc(T('fixIt')) + '</button>' +
    (info.mode === 'picker' && state.files.length ? '<button class="btn ghost" id="orig">' + esc(T('useOriginal')) + '</button>' : '') + '</div>';
  bind();
}

const wantsPdf = (r) => (r.types || []).length > 0 && r.types.every((m) => m === 'application/pdf');

function customForm() {
  const c = state.custom;
  const opt = (v, l) => '<option value="' + v + '"' + (c.fmt === v ? ' selected' : '') + '>' + esc(l) + '</option>';
  const num = (k, l) => '<label class="fld sm">' + esc(T(l)) + '<input inputmode="numeric" pattern="[0-9]*" data-c="' + k + '" value="' + esc(c[k]) + '"></label>';
  return '<div class="grid2"><label class="fld sm">' + esc(T('fmt')) + '<select data-c="fmt">' + opt('', T('any')) + opt('image/jpeg', 'JPG') + opt('image/png', 'PNG') + opt('application/pdf', 'PDF') + '</select></label>' +
    num('min', 'minKB') + num('max', 'maxKB') + num('w', 'width') + num('h', 'height') + num('pages', 'pages') + '</div>';
}

function head() {
  return '<header><span class="logo">' + LOGO + 'Uplozo</span><button class="icon" id="gear" aria-label="' + esc(T('settings')) + '"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button></header>' +
    '<h1>' + esc(info.mode === 'picker' ? T('titlePicker') : T('titleApp')) + '</h1><p class="muted lead">' + esc(info.mode === 'picker' ? T('subPicker') : T('subApp')) + '</p>';
}

function bind() {
  $('#gear').onclick = openSettings;
  const pick = $('#pick'); if (pick) pick.onclick = () => choose(wantsPdf(currentRule()) && state.files.length > 0);
  document.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { state.files.splice(+b.dataset.rm, 1); state.error = null; render(); }));
  document.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { state.preset = b.dataset.p; state.pasted = ''; state.error = null; store.set('preset', state.preset); render(); }));
  document.querySelectorAll('[data-c]').forEach((el) => (el.oninput = el.onchange = () => { state.custom[el.dataset.c] = el.value.trim(); store.set('custom', state.custom); updateSum(); }));
  const paste = $('#paste'); if (paste) { paste.oninput = () => { state.pasted = paste.value; clearTimeout(paste._t); paste._t = setTimeout(() => { const pos = paste.selectionStart; render(); const p2 = $('#paste'); p2.focus(); p2.setSelectionRange(pos, pos); }, 450); }; }
  const go = $('#go'); if (go) go.onclick = run;
  const how = $('#how'); if (how) how.onclick = openGuide;
  const orig = $('#orig'); if (orig) orig.onclick = () => A && A.deliverOriginals(JSON.stringify(state.files.map((f) => f.id)));
}
const updateSum = () => { const s = $('.sum'); if (s) s.textContent = describeRule(currentRule()); };

// ---- talking to Android -----------------------------------------------------------------------------------------
const waiting = new Map();
window.uz = {
  native(event, data) { const w = waiting.get(event + ':' + (data.requestId || '')); if (w) { waiting.delete(event + ':' + (data.requestId || '')); w(data); } else if (event === 'saved' && data.ok && A) A.toast(T('saved')); else if (event === 'kept') onKept(data); },
  back() { if ($('.sheet')) { closeSheet(); return true; } if (state.result) { state.result = null; render(); return true; } return false; },
};
const call = (event, requestId) => new Promise((r) => waiting.set(event + ':' + requestId, r));
let reqSeq = 0;

async function choose(addMore) {
  if (!A) return;
  const id = 'p' + (++reqSeq);
  const types = wantsPdf(currentRule()) ? ['application/pdf', 'image/*'] : accept.length ? accept : ['image/*', 'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
  const done = call('picked', id);
  A.pick(id, JSON.stringify(types), wantsPdf(currentRule()) || !!info.multiple);
  const res = await done;
  if (!res.files || !res.files.length) return;
  state.files = addMore ? [...state.files, ...res.files] : res.files;
  state.error = null; state.result = null;
  // A Word/Excel file can only become a PDF; a PDF into a photo preset most likely means "make it smaller".
  const f = state.files[0];
  if (!state.pasted && f && isWordOrExcel(f) && !['pdf', 'custom'].includes(state.preset)) state.preset = 'pdf';
  render();
}

// ---- questions during a fix (bottom sheets) ------------------------------------------------------------------------
function sheet(html, focusSel) {
  closeSheet();
  const d = document.createElement('div');
  d.className = 'sheet'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
  d.innerHTML = '<div class="panel">' + html + '</div>';
  document.body.appendChild(d);
  const f = focusSel && d.querySelector(focusSel); if (f) f.focus();
  return d;
}
function closeSheet() { const s = $('.sheet'); if (s) { s.dispatchEvent(new Event('cancel')); s.remove(); } }

const ask = {
  password: ({ name, wrong }) => new Promise((resolve) => {
    const d = sheet('<h2 id="sh">' + esc(T('pwTitle')) + '</h2><p class="muted">' + esc(name) + '</p><label class="fld" for="pw">' + esc(T('pwLabel')) + '</label><input id="pw" type="password" autocomplete="off" autocapitalize="characters" spellcheck="false"' + (wrong ? ' aria-invalid="true" aria-describedby="pwe"' : '') + '>' +
      (wrong ? '<p class="errtxt" id="pwe" role="alert">' + esc(T('pwWrong')) + '</p>' : '') + '<p class="muted sm">' + esc(T('pwHint')) + '</p><div class="row"><button class="btn pri" id="ok">' + esc(T('pwOk')) + '</button><button class="btn ghost" id="no">' + esc(T('cancel')) + '</button></div><p class="muted sm">' + esc(T('pwSafe')) + '</p>', '#pw');
    d.setAttribute('aria-labelledby', 'sh');
    const done = (v) => { d.removeEventListener('cancel', onCancel); d.remove(); resolve(v); };
    const onCancel = () => resolve(null); d.addEventListener('cancel', onCancel);
    const go = () => { const v = $('#pw', d).value; if (v) done(v); };
    $('#ok', d).onclick = go; $('#pw', d).onkeydown = (e) => { if (e.key === 'Enter') go(); };
    $('#no', d).onclick = () => done(null);
  }),
  page: ({ thumbs, pages }) => pagesSheet({ thumbs, pages, max: 1, pick: true }).then((k) => (k ? k[0] : null)),
  keep: ({ thumbs, pages, maxPages }) => pagesSheet({ thumbs, pages, max: maxPages, pick: false }),
  stamp: ({ name, date }) => new Promise((resolve) => {
    const today = new Date().toISOString().slice(0, 10);
    const d = sheet('<h2>' + esc(T('stampTitle')) + '</h2><p class="muted">' + esc(T('stampWhy')) + '</p><label class="fld" for="sn">' + esc(T('stampName')) + '</label><input id="sn" autocomplete="name" maxlength="40" value="' + esc(name || '') + '">' +
      '<label class="fld" for="sd">' + esc(T('stampDate')) + '</label><input id="sd" type="date" max="' + today + '" value="' + esc(date || '') + '"><p class="muted sm">' + esc(date ? T('stampDateFound') : T('stampDateMissing')) + '</p>' +
      '<div class="row"><button class="btn pri" id="ok">' + esc(T('stampAdd')) + '</button><button class="btn ghost" id="no">' + esc(T('stampSkip')) + '</button></div>', name ? '#sd' : '#sn');
    const done = (v) => { d.remove(); resolve(v); };
    d.addEventListener('cancel', () => resolve(null));
    $('#ok', d).onclick = () => { const n = $('#sn', d).value.trim(), dt = $('#sd', d).value; if (!n) return $('#sn', d).focus(); if (!/^\d{4}-\d{2}-\d{2}$/.test(dt) || dt > today) return $('#sd', d).focus(); store.set('photoName', n); done({ name: n, date: dt }); };
    $('#no', d).onclick = () => done(null);
  }),
};

function pagesSheet({ thumbs, pages, max, pick }) {
  return new Promise((resolve) => {
    const kind = pick ? 'radio' : 'checkbox';
    const d = sheet('<h2>' + esc(pick ? T('pageTitle') : T('keepTitle', { n: max })) + '</h2><div class="pages">' + thumbs.map((_, i) => '<label class="pg"><canvas data-i="' + i + '" aria-hidden="true"></canvas><span><input type="' + kind + '" name="pg" value="' + i + '"' + (i < max ? ' checked' : '') + '> ' + esc(T('pageN', { i: i + 1 })) + '</span></label>').join('') + '</div>' +
      '<div class="row"><button class="btn pri" id="ok">' + esc(pick ? T('useBtn') : T('keepBtn')) + '</button><button class="btn ghost" id="no">' + esc(T('cancel')) + '</button></div>', '#ok');
    thumbs.forEach(async (b, i) => { try { const bm = await createImageBitmap(new Blob([b], { type: 'image/jpeg' })); const c = d.querySelector('canvas[data-i="' + i + '"]'); c.width = bm.width; c.height = bm.height; c.getContext('2d').drawImage(bm, 0, 0); } catch { /* thumbnail only */ } });
    d.addEventListener('cancel', () => resolve(null));
    $('#ok', d).onclick = () => { const k = [...d.querySelectorAll('input:checked')].map((x) => +x.value); if (!k.length || k.length > max) return; d.remove(); resolve(k); };
    $('#no', d).onclick = () => { d.remove(); resolve(null); };
  });
}

// ---- fixing ----------------------------------------------------------------------------------------------------
const toB64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function run() {
  if (!state.files.length) return;
  let rule = currentRule();
  state.error = null;
  // "Name and date below the photo", from the pasted instructions: ask first.
  if (rule.look && rule.look.nameDate && isImage(state.files[0]) && rule.clean !== false) {
    const st = await ask.stamp({ name: store.get('photoName', ''), date: await photoDate(state.files[0]) });
    if (st) rule = { ...rule, stamp: st };
  }
  state.busy = true; render();
  let res;
  try {
    await engineReady;
    if (!canConvert) res = await nativeFix(state.files[0], rule);
    else res = await fix(state.files, rule, ask);
  } catch (e) { res = { ok: false, reason: String((e && e.message) || e) }; }
  state.busy = false;
  if (res && res.cancelled) return render();
  if (!res || !res.ok || !res.bytes) { state.error = res || { reason: '' }; return render(); }
  const r = res.report || {};
  const out = { bytes: res.bytes, mime: res.mime || 'application/octet-stream', name: res.name || state.files[0].name, report: r, before: res.before || null, unchanged: !!res.unchanged };
  out.preview = /^image\//.test(out.mime) ? out.bytes : out.mime === 'application/pdf' ? await pdfPreview(out.bytes) : res.thumb || null;
  state.result = out;
  render();
}

async function nativeFix(f, rule) {
  if (!isImage(f)) return { ok: false, reason: T('noPdfHere') };
  const id = 'n' + (++reqSeq);
  const done = call('nativeDone', id);
  A.nativeFix(id, f.id, JSON.stringify(rule));
  const r = await done;
  if (!r.ok) return { ok: false, reason: libT(r.code === 'tooBig' ? 'couldntFit' : 'convFailed') };
  const bytes = fromB64(r.b64);
  return { ok: true, bytes, mime: r.mime, name: f.name.replace(/\.[^.]+$/, '') + (r.mime === 'image/png' ? '.png' : '.jpg'), report: { fromType: fileType(f), toType: r.mime === 'image/png' ? 'PNG' : 'JPG', fromBytes: f.size, toBytes: bytes.length, toW: r.w, toH: r.h } };
}

function renderResult() {
  const o = state.result, r = o.report || {};
  const lines = [];
  const typeName = (m) => ({ 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP', 'application/pdf': 'PDF' }[m] || (m.split('/')[1] || '').toUpperCase());
  if (o.unchanged) lines.push(esc(T('already')), '<b>' + esc(typeName(o.mime)) + ' ' + kb(o.bytes.length) + '</b>');
  else lines.push(esc(r.fromType || '') + ' ' + (r.fromBytes ? kb(r.fromBytes) : '') + ' → <b>' + esc(typeName(o.mime)) + ' ' + kb(o.bytes.length) + '</b>');
  if (r.toW && r.toH) lines.push(r.toW + ' × ' + r.toH + ' px');
  if (r.toPages) lines.push(esc(T('pagesN', { n: r.toPages })));
  const cleaned = (r.cleaned || []).map((k) => libT(k === 'thumb' ? 'cleanedThumb' : k === 'ink' ? 'cleanedInk' : 'cleaned_' + k, { n: r.merged || 0 }));
  $('#app').innerHTML = head() + '<section class="card done" aria-live="polite"><h2><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1E7F4F" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' + esc(T('done')) + '</h2>' +
    (info.mode === 'app' && !o.unchanged ? '<div class="kept" id="kept" role="status" aria-live="polite">' + keptHtml() + '</div>' : '') +
    (o.preview ? '<div class="pv"><canvas id="pv" role="img" aria-label="' + esc(o.name) + '"></canvas></div>' : '') +
    '<p class="facts">' + lines.join('<br>') + '</p>' + (cleaned.length ? '<p class="cl">' + cleaned.map(esc).join('<br>') + '</p>' : '') + '<p class="muted sm">' + esc(o.name) + '</p></section>' +
    '<div class="bottom">' + (info.mode === 'picker'
      ? '<button class="btn pri big" id="use">' + esc(T('useThis')) + '</button><button class="btn ghost" id="orig">' + esc(T('useOriginal')) + '</button>'
      : '<button class="btn pri big" id="share">' + esc(T('share')) + '</button><button class="btn sec" id="save">' + esc(o.unchanged ? T('save') : T('saveElse')) + '</button>') +
    '<button class="btn ghost" id="again">' + esc(T('again')) + '</button></div>';
  if (o.preview) createImageBitmap(new Blob([o.preview], { type: 'image/jpeg' })).then((bm) => { const c = $('#pv'); if (!c) return; const s = Math.min(1, 640 / bm.width); c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); }).catch(() => {});
  $('#gear').onclick = openSettings;
  const use = $('#use'); if (use) use.onclick = async () => {
    if (!A) return;
    use.disabled = true;
    // "Keep a copy" (Settings, off by default for forms): save it first, then hand it to the form.
    if (store.get('keepPicker', false) && !o.unchanged) { const k = call('kept', ''); A.keep(o.name, o.mime, toB64(o.bytes)); await Promise.race([k, new Promise((r) => setTimeout(r, 8000))]); }
    A.deliver(JSON.stringify([o.name]), JSON.stringify([o.mime]), JSON.stringify([toB64(o.bytes)]));
  };
  const orig = $('#orig'); if (orig) orig.onclick = () => A && A.deliverOriginals(JSON.stringify(state.files.map((f) => f.id)));
  const save = $('#save'); if (save) save.onclick = () => A && A.save(o.name, o.mime, toB64(o.bytes));
  const share = $('#share'); if (share) share.onclick = () => A && A.share(o.name, o.mime, toB64(o.bytes));
  $('#again').onclick = () => { state.result = null; state.files = []; state.pasted = ''; render(); };
  const first = $('#use') || $('#share'); if (first) first.focus();
  // Opened from the home screen: keep a copy where every file picker looks first, so the form finds it.
  if (info.mode === 'app' && !o.unchanged && !o.kept && A) { o.kept = 'pending'; A.keep(o.name, o.mime, toB64(o.bytes)); }
  const how = $('#how2'); if (how) how.onclick = openGuide;
}

function keptHtml() {
  const o = state.result, k = o.kept;
  if (!k || k === 'pending') return '<p>' + esc(T('keeping')) + '</p>';
  if (!k.ok) return '<p class="errtxt">' + esc(k.why === 'denied' ? T('keepDenied') : T('keepFail')) + '</p>';
  const pic = k.where === 'pictures';
  return '<p><b>' + esc(pic ? T('keptPic') : T('keptDoc')) + '</b><br>' + esc(pic ? T('nextPic') : T('nextDoc')) + '</p><button class="link" id="how2">' + esc(T('howForm')) + '</button>';
}
function onKept(data) {
  if (!state.result || state.result.kept === undefined) return;
  state.result.kept = data;
  const box = $('#kept');
  if (box) { box.innerHTML = keptHtml(); const how = $('#how2'); if (how) how.onclick = openGuide; }
}

// ---- the guide: where Uplozo is in a form's file picker ---------------------------------------------------------
const phone = (body) => '<svg viewBox="0 0 120 200" width="104" height="173" aria-hidden="true" class="ph"><rect x="2" y="2" width="116" height="196" rx="16" class="ph-b"/><rect x="8" y="14" width="104" height="172" rx="6" class="ph-s"/>' + body + '</svg>';
const hand = (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="9" class="ph-tap"/><circle cx="' + x + '" cy="' + y + '" r="3.5" class="ph-dot"/>';
const row = (y, label, hi, icon) => '<rect x="14" y="' + y + '" width="92" height="20" rx="5" class="' + (hi ? 'ph-hi' : 'ph-row') + '"/>' + (icon || '<rect x="18" y="' + (y + 5) + '" width="10" height="10" rx="2" class="ph-ic"/>') + '<text x="32" y="' + (y + 13.5) + '" class="ph-t' + (hi ? ' ph-tb' : '') + '">' + esc(label) + '</text>';
const miniLogo = (y) => '<rect x="18" y="' + (y + 5) + '" width="10" height="10" rx="2.5" fill="#0B6E63"/><circle cx="26.5" cy="' + (y + 6.5) + '" r="1.6" fill="#F2A93B"/>';
function guideArt() {
  const a1 = phone('<text x="16" y="32" class="ph-t ph-tb">' + esc(T('i_form')) + '</text><rect x="16" y="40" width="70" height="5" rx="2" class="ph-l"/><rect x="16" y="50" width="56" height="5" rx="2" class="ph-l"/><rect x="16" y="66" width="56" height="18" rx="4" class="ph-btn"/><text x="22" y="78" class="ph-t">' + esc(T('i_choose')) + '</text><rect x="16" y="96" width="76" height="5" rx="2" class="ph-l"/><rect x="16" y="106" width="60" height="5" rx="2" class="ph-l"/>' + hand(68, 82));
  const a2 = phone('<rect x="8" y="96" width="104" height="90" rx="8" class="ph-sheet"/>' + row(108, T('i_camera')) + row(132, T('i_files')) + row(156, 'Uplozo – fix file', true, miniLogo(156)) + hand(99, 172));
  const a3 = phone('<text x="16" y="32" class="ph-t ph-tb">' + esc(T('i_photos')) + '</text><rect x="74" y="22" width="32" height="14" rx="7" class="ph-hi"/><text x="78" y="32" class="ph-t ph-tb">' + esc(T('i_browse')) + '</text>' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => '<rect x="' + (16 + (i % 3) * 30) + '" y="' + (44 + Math.floor(i / 3) * 30) + '" width="27" height="27" rx="3" class="ph-pic"/>').join('') + hand(104, 40));
  const a4 = phone('<rect x="8" y="14" width="74" height="172" class="ph-sheet"/><text x="14" y="32" class="ph-t ph-tb">☰</text>' + row(44, T('i_recent')).replace(/width="92"/, 'width="62"') + row(68, 'Downloads').replace(/width="92"/, 'width="62"') + row(92, 'Uplozo', true, miniLogo(92)).replace(/width="92"/, 'width="62"') + hand(71, 108));
  return { a1, a2, a3, a4 };
}
function openGuide() {
  const g = guideArt();
  const step = (n, text, art) => '<li><span class="n">' + n + '</span><div><p>' + esc(text) + '</p>' + (art ? '<div class="arts">' + art + '</div>' : '') + '</div></li>';
  const d = sheet('<h2 id="gt" tabindex="-1">' + esc(T('g_title')) + '</h2>' +
    '<h3>' + esc(T('g_a')) + '</h3><ol class="steps">' + step(1, T('g_a1'), g.a1) + step(2, T('g_a2'), g.a2) + step(3, T('g_a3'), g.a3 + g.a4) + step(4, T('g_a4')) + '</ol>' +
    '<h3>' + esc(T('g_b')) + '</h3><ol class="steps">' + step(1, T('g_b1')) + step(2, T('g_b2')) + step(3, T('g_b3')) + '</ol>' +
    '<div class="row"><a class="btn pri" href="https://uplozo.globlly.com/try">' + esc(T('practice')) + '</a><button class="btn sec" id="gx">' + esc(T('gotIt')) + '</button></div>', '#gt');
  d.setAttribute('aria-labelledby', 'gt');
  store.set('guideSeen', true);
  $('#gx', d).onclick = () => d.remove();
}

function openSettings() {
  const cur = store.get('lang', 'auto'), clean = store.get('cleanup', true);
  const d = sheet('<h2>' + esc(T('settings')) + '</h2><label class="fld" for="lg">' + esc(T('language')) + '</label><select id="lg"><option value="auto"' + (cur === 'auto' ? ' selected' : '') + '>' + esc(T('auto')) + '</option><option value="en" lang="en"' + (cur === 'en' ? ' selected' : '') + '>English</option><option value="hi" lang="hi"' + (cur === 'hi' ? ' selected' : '') + '>हिन्दी</option></select>' +
    '<label class="sw"><input type="checkbox" id="cl"' + (clean ? ' checked' : '') + '><span><b>' + esc(T('cleanup')) + '</b><small>' + esc(T('cleanupWhy')) + '</small></span></label>' +
    '<label class="sw"><input type="checkbox" id="kp"' + (store.get('keepPicker', false) ? ' checked' : '') + '><span><b>' + esc(T('keepSet')) + '</b><small>' + esc(T('keepSetWhy')) + '</small></span></label>' +
    '<p><button class="link" id="sg">' + esc(T('howForm')) + '</button></p>' +
    '<p><a href="https://uplozo.globlly.com/privacy">' + esc(T('privacy')) + '</a> · v' + esc(info.app || '') + '</p><div class="row"><button class="btn sec" id="cx">' + esc(T('close')) + '</button></div>', '#lg');
  $('#lg', d).onchange = (e) => { store.set('lang', e.target.value); location.reload(); };
  $('#cl', d).onchange = (e) => store.set('cleanup', e.target.checked);
  $('#kp', d).onchange = (e) => store.set('keepPicker', e.target.checked);
  $('#sg', d).onclick = openGuide;
  $('#cx', d).onclick = () => d.remove();
}

// Opened by "Share → Uplozo": start with that file.
if (info.shared) state.files = [info.shared];
render();
// First time opened from the home screen: show where Uplozo is in a form's file picker.
if (info.mode === 'app' && !info.shared && !store.get('guideSeen', false)) openGuide();
// Warm up reading the first file in the background so "Fix it" starts faster.
window.addEventListener('load', () => { if (state.files[0]) readInput(state.files[0]).catch(() => {}); });
// If the engine turns out not to run on this WebView, show the note about it.
engineReady.then(() => { if (!canConvert && !state.busy && !state.result) render(); });
