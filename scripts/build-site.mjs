// Builds uplozo.globlly.com into dist-site/: the hand-made pages in site/ plus generated pages, each with its
// title, description, canonical and Hindi/English links, structured data, and a sitemap of everything.
//   /tools/<slug>/ and /hi/tools/<slug>/  free tools (site/content/tools.mjs), fixed in the browser
//   /exams/<slug>/                         exam upload guides (site/content/exams.mjs), each with the tool built in
//   /tools/, /hi/tools/, /exams/, /hi/     index pages
// Run: node scripts/build-site.mjs   (the Deploy site workflow runs it before deploying)
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, copyFileSync, writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { TOOLS } from '../site/content/tools.mjs';
import { EXAMS } from '../site/content/exams.mjs';

const ORIGIN = 'https://uplozo.globlly.com';
const OUT = 'dist-site';
const TODAY = new Date().toISOString().slice(0, 10);
rmSync(OUT, { recursive: true, force: true });
cpSync('site', OUT, { recursive: true, filter: (p) => !/site[\\/]content|wrangler\.toml$/.test(p) });

// ---- the converter and the tool widget ----------------------------------------------------------------------------
mkdirSync(OUT + '/vendor', { recursive: true });
const common = { bundle: true, format: 'iife', minify: true, legalComments: 'inline', logLevel: 'warning', define: { UPLOZO_API: '""', UPLOZO_DEV: 'false' } };
await build({ ...common, entryPoints: { engine: 'src/android/engine.js' }, outdir: OUT + '/vendor', target: 'chrome80' });
await build({ ...common, entryPoints: { tool: 'src/web/tool.js' }, outdir: OUT + '/assets', target: 'chrome80' });
cpSync('src/static/models', OUT + '/models', { recursive: true });
for (const [from, to] of [
  ['node_modules/libheif-js/libheif-wasm/libheif-bundle.js', 'libheif-bundle.js'], ['node_modules/libheif-js/libheif-wasm/LICENSE', 'LICENSE-libheif.txt'],
  ['node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'pdf.worker.mjs'], ['node_modules/pdfjs-dist/LICENSE', 'LICENSE-pdfjs.txt'],
  ['node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js', 'vision_wasm_internal.js'], ['node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm', 'vision_wasm_internal.wasm'],
]) copyFileSync(from, OUT + '/vendor/' + to);

// ---- page parts ------------------------------------------------------------------------------------------------------
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const LOGO = '<svg width="30" height="30" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#0B6E63"/><path d="M11.5 22v6.5h17V22" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="#F4A93B"/></svg>';
const L = {
  en: { tools: 'Free tools', exams: 'Exam guides', get: 'Get Uplozo', home: 'Home', lang: 'हिन्दी', how: 'How it works', faq: 'Questions', related: 'More free tools', guides: 'Upload guides for exams',
    steps: [['Choose your file', 'A photo, scan, PDF or Word file, from your phone or computer.'], ['Pick the form’s limits', 'Tap the size the form asks for, or type your own.'], ['Download and upload', 'The fixed file is ready in a second, on your device.']],
    autoT: 'Let Uplozo do this by itself', autoP: 'On a computer, the free Uplozo Chrome extension fixes the file the moment you choose it on any form, reading the form’s limits for you. On Android, the Uplozo app does the same inside its built-in browser, or straight from any form’s Choose file.',
    chrome: 'Chrome extension', android: 'Android app', privacy: 'Privacy policy', checked: 'Checked on', official: 'Official website', docs: 'Uploads and limits', fixHere: 'Fix your files here', notes: 'Good to know',
    caution: 'Limits can change between years. These are from the latest published notice; always confirm in the official notification before you apply.', doc: 'Document', limits: 'Limits', toolsIndexT: 'Free tools for online form uploads', toolsIndexD: 'Free tools to resize photos in KB, resize signatures, compress, unlock and merge PDFs, and convert Word to PDF for online forms. Nothing is uploaded.',
    examsIndexT: 'Exam form upload guides: photo, signature and document sizes', examsIndexD: 'Photo, signature, thumb impression and document upload sizes for IBPS, SBI, NEET, JEE Main, UPSC and SSC forms, with a free tool to fix each file.' },
  hi: { tools: 'मुफ़्त टूल', exams: 'परीक्षा गाइड', get: 'Uplozo पाएँ', home: 'होम', lang: 'English', how: 'कैसे काम करता है', faq: 'सवाल', related: 'और मुफ़्त टूल', guides: 'परीक्षाओं के लिए अपलोड गाइड',
    steps: [['फ़ाइल चुनें', 'फ़ोन या कंप्यूटर से फ़ोटो, स्कैन, PDF या Word फ़ाइल।'], ['फ़ॉर्म की सीमा चुनें', 'फ़ॉर्म जो साइज़ माँगता है वह दबाएँ, या अपना लिखें।'], ['डाउनलोड करें और अपलोड करें', 'ठीक की गई फ़ाइल एक सेकंड में आपके डिवाइस पर तैयार।']],
    autoT: 'Uplozo को यह अपने-आप करने दें', autoP: 'कंप्यूटर पर मुफ़्त Uplozo Chrome एक्सटेंशन किसी भी फ़ॉर्म में फ़ाइल चुनते ही उसे ठीक कर देता है और फ़ॉर्म की सीमाएँ ख़ुद पढ़ता है। Android पर Uplozo ऐप अपने ब्राउज़र में या फ़ॉर्म के Choose file से यही करता है।',
    chrome: 'Chrome एक्सटेंशन', android: 'Android ऐप', privacy: 'प्राइवेसी पॉलिसी', checked: 'जाँचा गया', official: 'आधिकारिक वेबसाइट', docs: 'अपलोड और सीमाएँ', fixHere: 'अपनी फ़ाइलें यहाँ ठीक करें', notes: 'ध्यान दें',
    caution: 'सीमाएँ हर साल बदल सकती हैं। ये ताज़ा नोटिस से हैं; आवेदन से पहले आधिकारिक नोटिफ़िकेशन ज़रूर देखें।', doc: 'दस्तावेज़', limits: 'सीमा', toolsIndexT: 'ऑनलाइन फ़ॉर्म अपलोड के लिए मुफ़्त टूल', toolsIndexD: 'ऑनलाइन फ़ॉर्म के लिए फ़ोटो का साइज़ KB में, हस्ताक्षर, PDF छोटी करना, अनलॉक करना, जोड़ना और Word से PDF — मुफ़्त टूल। कुछ अपलोड नहीं होता।',
    examsIndexT: '', examsIndexD: '' },
};
const toolUrl = (lang, slug) => (lang === 'hi' ? '/hi' : '') + '/tools/' + slug + '/';
const fmtDate = (d, lang) => new Date(d + 'T00:00:00Z').toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function page({ lang, path, title, description, alt, body, ld = [], crumbs = [] }) {
  const t = L[lang];
  const url = ORIGIN + path;
  const alts = alt ? Object.entries(alt).map(([l, p]) => '<link rel="alternate" hreflang="' + l + '" href="' + ORIGIN + p + '">').join('') + '<link rel="alternate" hreflang="x-default" href="' + ORIGIN + (alt.en || path) + '">' : '';
  const bc = crumbs.length ? { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: ORIGIN + p })) } : null;
  const otherLang = alt && alt[lang === 'hi' ? 'en' : 'hi'];
  return '<!doctype html>\n<html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + esc(title) + '</title><meta name="description" content="' + esc(description) + '"><link rel="canonical" href="' + url + '">' + alts +
    '<meta property="og:type" content="website"><meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(description) + '"><meta property="og:url" content="' + url + '"><meta property="og:image" content="' + ORIGIN + '/media/og.png"><meta name="twitter:card" content="summary_large_image">' +
    '<meta name="theme-color" content="#FBFCFC"><link rel="icon" href="/icon.png"><link rel="stylesheet" href="/assets/site.css">' +
    [...ld, bc].filter(Boolean).map((o) => '<script type="application/ld+json">' + json(o) + '</script>').join('') + '</head><body>' +
    '<a class="skip" href="#main">' + (lang === 'hi' ? 'मुख्य भाग पर जाएँ' : 'Skip to content') + '</a>' +
    '<header class="top"><div class="wrap"><a class="logo" href="' + (lang === 'hi' ? '/hi/' : '/') + '">' + LOGO + 'Uplozo</a><nav aria-label="' + esc(t.home) + '"><a href="' + (lang === 'hi' ? '/hi/tools/' : '/tools/') + '">' + esc(t.tools) + '</a><a href="/exams/">' + esc(t.exams) + '</a>' +
    (otherLang ? '<a href="' + otherLang + '" lang="' + (lang === 'hi' ? 'en' : 'hi') + '" hreflang="' + (lang === 'hi' ? 'en' : 'hi') + '">' + esc(t.lang) + '</a>' : '') + '</nav><a class="btn" href="/#get">' + esc(t.get) + '</a></div></header>' +
    '<main id="main" class="wrap">' + (crumbs.length > 1 ? '<nav class="crumbs" aria-label="Breadcrumb">' + crumbs.map(([n, p], i) => (i < crumbs.length - 1 ? '<a href="' + p + '">' + esc(n) + '</a> › ' : '<span aria-current="page">' + esc(n) + '</span>')).join('') + '</nav>' : '') + body + '</main>' +
    '<footer><div class="wrap"><a class="logo" href="' + (lang === 'hi' ? '/hi/' : '/') + '">' + LOGO + 'Uplozo</a><span>© 2026 Globlly</span>' +
    '<a href="' + (lang === 'hi' ? '/hi/tools/' : '/tools/') + '">' + esc(t.tools) + '</a><a href="/exams/">' + esc(t.exams) + '</a><a href="/about/">' + (lang === 'hi' ? 'हमारे बारे में' : 'About') + '</a><a href="/privacy/">' + esc(t.privacy) + '</a><a href="mailto:uplozo@globlly.com">uplozo@globlly.com</a></div></footer>' +
    '<script src="/assets/tool.js" defer></script></body></html>\n';
}

const toolBox = (lang, cfg) => '<section class="tool" aria-label="' + esc(L[lang].fixHere) + '"><div id="uz-tool"><noscript>' + (lang === 'hi' ? 'इस टूल के लिए JavaScript चालू करें।' : 'Turn on JavaScript to use this tool.') + '</noscript></div><script type="application/json" id="uz-config">' + json({ lang, ...cfg }) + '</script></section>';
const stepsHtml = (lang) => '<section><h2>' + esc(L[lang].how) + '</h2><ol class="steps">' + L[lang].steps.map(([h, p]) => '<li><h3>' + esc(h) + '</h3><p>' + esc(p) + '</p></li>').join('') + '</ol></section>';
const faqHtml = (lang, faq) => '<section><h2>' + esc(L[lang].faq) + '</h2><div class="faq">' + faq.map(([q, a], i) => '<details' + (i === 0 ? ' open' : '') + '><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>').join('') + '</div></section>';
const autoHtml = (lang) => '<section class="auto"><h2>' + esc(L[lang].autoT) + '</h2><p>' + esc(L[lang].autoP) + '</p><p class="row"><a class="btn" href="/#get">' + esc(L[lang].chrome) + '</a><a class="btn light" href="/#android">' + esc(L[lang].android) + '</a></p></section>';
const toolCards = (lang, except) => '<ul class="cards">' + TOOLS.filter((x) => x.slug !== except).map((x) => '<li><a href="' + toolUrl(lang, x.slug) + '"><b>' + esc(x[lang].h1) + '</b><span>' + esc(x[lang].description.split(':')[0].split('।')[0]) + '</span></a></li>').join('') + '</ul>';
const examCards = () => '<ul class="cards">' + EXAMS.map((e) => '<li><a href="/exams/' + e.slug + '/"><b>' + esc(e.name) + '</b><span>' + esc(e.docs.map((d) => d.name).join(', ')) + '</span></a></li>').join('') + '</ul>';
const app = (lang, name, url, description) => ({ '@context': 'https://schema.org', '@type': 'WebApplication', name, url, description, inLanguage: lang, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' }, publisher: { '@type': 'Organization', name: 'Globlly', url: ORIGIN } });

const pages = []; // [path, html, lastmod, alternates]
const write = (path, html, alt) => { const f = join(OUT, path, 'index.html'); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, html); pages.push({ path, alt }); };

// ---- tool pages ------------------------------------------------------------------------------------------------------
for (const tool of TOOLS) {
  const alt = { en: toolUrl('en', tool.slug), hi: toolUrl('hi', tool.slug) };
  for (const lang of ['en', 'hi']) {
    const c = tool[lang], path = toolUrl(lang, tool.slug), t = L[lang];
    const cfg = { accept: tool.accept, multiple: !!tool.multiple, controls: tool.controls, clean: tool.clean !== false, presets: tool.presets.map((p) => ({ id: p.id, label: p.label[lang], rule: p.rule })) };
    const body = '<h1>' + esc(c.h1) + '</h1><p class="lead">' + esc(c.intro) + '</p>' + toolBox(lang, cfg) + stepsHtml(lang) + faqHtml(lang, c.faq) + autoHtml(lang) +
      '<section><h2>' + esc(t.related) + '</h2>' + toolCards(lang, tool.slug) + '</section>' + (lang === 'en' ? '<section><h2>' + esc(t.guides) + '</h2>' + examCards() + '</section>' : '');
    write(path, page({ lang, path, title: c.title + ' | Uplozo', description: c.description, alt, body, ld: [app(lang, c.h1, ORIGIN + path, c.description)], crumbs: [[t.home, lang === 'hi' ? '/hi/' : '/'], [t.tools, lang === 'hi' ? '/hi/tools/' : '/tools/'], [c.h1, path]] }), alt);
  }
}
for (const lang of ['en', 'hi']) {
  const t = L[lang], path = lang === 'hi' ? '/hi/tools/' : '/tools/', alt = { en: '/tools/', hi: '/hi/tools/' };
  write(path, page({ lang, path, title: t.toolsIndexT + ' | Uplozo', description: t.toolsIndexD, alt, body: '<h1>' + esc(t.toolsIndexT) + '</h1><p class="lead">' + esc(t.toolsIndexD) + '</p>' + toolCards(lang) + autoHtml(lang), crumbs: [[t.home, lang === 'hi' ? '/hi/' : '/'], [t.tools, path]] }), alt);
}

// ---- exam guides (English) --------------------------------------------------------------------------------------------
for (const e of EXAMS) {
  const path = '/exams/' + e.slug + '/', t = L.en;
  const cfg = { accept: 'image/*,.heic,.heif,.pdf,application/pdf', multiple: false, controls: ['kb', 'px'], clean: true, presets: e.docs.map((d) => ({ id: d.id, label: d.name, note: describe(d.rule), rule: d.rule })) };
  const body = '<h1>' + esc(e.title.replace(/ \(.*\)$/, '')) + '</h1><p class="meta">' + esc(e.name + ' ' + e.edition) + ' · ' + esc(t.checked) + ' <time datetime="' + e.checked + '">' + fmtDate(e.checked, 'en') + '</time> · <a href="' + e.official + '" rel="nofollow noopener">' + esc(t.official) + '</a></p><p class="lead">' + esc(e.intro) + '</p>' +
    '<section><h2>' + esc(t.docs) + '</h2><div class="tbl"><table><thead><tr><th>' + esc(t.doc) + '</th><th>' + esc(t.limits) + '</th></tr></thead><tbody>' + e.docs.map((d) => '<tr><th scope="row">' + esc(d.name) + '</th><td>' + esc(d.spec) + '</td></tr>').join('') + '</tbody></table></div><p class="caution">' + esc(t.caution) + '</p></section>' +
    '<section><h2>' + esc(t.fixHere) + '</h2>' + toolBox('en', cfg) + '</section>' +
    (e.notes.length ? '<section><h2>' + esc(t.notes) + '</h2><ul class="notes">' + e.notes.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul></section>' : '') + autoHtml('en') +
    '<section><h2>Other exams</h2><ul class="cards">' + EXAMS.filter((x) => x.slug !== e.slug).map((x) => '<li><a href="/exams/' + x.slug + '/"><b>' + esc(x.name) + '</b><span>' + esc(x.docs.map((d) => d.name).join(', ')) + '</span></a></li>').join('') + '</ul></section>' +
    '<section><h2>' + esc(t.related) + '</h2>' + toolCards('en') + '</section>';
  const ld = [{ '@context': 'https://schema.org', '@type': 'Article', headline: e.title, description: e.description, dateModified: e.checked, inLanguage: 'en', author: { '@type': 'Organization', name: 'Uplozo by Globlly', url: ORIGIN }, publisher: { '@type': 'Organization', name: 'Globlly', url: ORIGIN, logo: { '@type': 'ImageObject', url: ORIGIN + '/icon.png' } }, mainEntityOfPage: ORIGIN + path }];
  write(path, page({ lang: 'en', path, title: e.title + ' | Uplozo', description: e.description, body, ld, crumbs: [[t.home, '/'], [t.exams, '/exams/'], [e.name, path]] }), null);
}
write('/exams/', page({ lang: 'en', path: '/exams/', title: L.en.examsIndexT + ' | Uplozo', description: L.en.examsIndexD, body: '<h1>' + esc(L.en.examsIndexT) + '</h1><p class="lead">' + esc(L.en.examsIndexD) + '</p>' + examCards() + '<p class="caution">' + esc(L.en.caution) + '</p>' + autoHtml('en'), crumbs: [[L.en.home, '/'], [L.en.exams, '/exams/']] }), null);

function describe(r) {
  const b = [];
  if (r.types && r.types.length) b.push(r.types.map((m) => (m === 'application/pdf' ? 'PDF' : m === 'image/png' ? 'PNG' : 'JPG')).join('/'));
  if (r.sizeKB) b.push(r.sizeKB.min != null && r.sizeKB.max != null ? r.sizeKB.min + '–' + r.sizeKB.max + ' KB' : r.sizeKB.max != null ? 'under ' + r.sizeKB.max + ' KB' : 'over ' + r.sizeKB.min + ' KB');
  if (r.pixels) b.push((r.pixels.mode === 'max' ? 'up to ' : '') + r.pixels.width + ' × ' + r.pixels.height + ' px');
  return b.join(' · ');
}

// ---- About: who makes Uplozo and how the limits on this site are checked ---------------------------------------------
{
  const path = '/about/';
  const body = '<h1>About Uplozo</h1><p class="lead">Uplozo is made by Globlly, a small team in India, for everyone who has had an online form reject a file: students, job seekers, families applying for documents, and the cyber cafés that help them.</p>' +
    '<section><h2>What we make</h2><ul class="notes"><li><a href="/#get">Uplozo for Chrome</a>: fixes a file the moment you choose it on any form, reading the form’s limits.</li><li><a href="/#android">Uplozo for Android</a>: the same on phones, from any form’s Choose file or inside its own browser.</li><li><a href="/tools/">Free online tools</a> and <a href="/exams/">exam upload guides</a> on this website.</li></ul></section>' +
    '<section><h2>Your files stay with you</h2><p>Every Uplozo product changes files on your own device. We never receive your photos, documents, file names or passwords. Details are in the <a href="/privacy/">privacy policy</a>.</p></section>' +
    '<section><h2>How we check exam limits</h2><p>Each exam guide lists the uploads and their limits from the latest published notice, with the date we last checked it and a link to the official website. When published guides disagree, the page says so instead of guessing, and Uplozo picks limits that fit all of them. Limits change between years, so always confirm in the official notification before you apply.</p>' +
    '<p>Found a mistake, or want an exam added? Write to <a href="mailto:uplozo@globlly.com">uplozo@globlly.com</a> and we will check and update the page.</p></section>' +
    '<section><h2>Contact</h2><p>Globlly · India · <a href="mailto:uplozo@globlly.com">uplozo@globlly.com</a></p></section>';
  const ld = [{ '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About Uplozo', url: ORIGIN + path, mainEntity: { '@type': 'Organization', name: 'Globlly', url: ORIGIN + '/', email: 'uplozo@globlly.com', address: { '@type': 'PostalAddress', addressCountry: 'IN' } } }];
  write(path, page({ lang: 'en', path, title: 'About Uplozo: who makes it and how exam limits are checked', description: 'Uplozo is made by Globlly in India to fix files for online forms on your own device. How we check the exam upload limits on this site, and how to reach us.', body, ld, crumbs: [['Home', '/'], ['About', path]] }), null);
}

// ---- Hindi home page ------------------------------------------------------------------------------------------------
{
  const t = L.hi;
  const body = '<section class="hero"><h1>हर अपलोड, स्वीकार।</h1><p class="lead">फ़ॉर्म ग़लत साइज़, ग़लत फ़ॉर्मेट या ज़्यादा पेज वाली फ़ाइल लौटा देते हैं। Uplozo आपकी किसी भी फ़ाइल को ठीक वैसा बना देता है जैसा फ़ॉर्म माँगता है: KB में साइज़, पिक्सेल, फ़ॉर्मेट, पेज, लॉक PDF भी। फ़ाइल आपके डिवाइस पर ही रहती है।</p>' +
    '<p class="row"><a class="btn" href="/#get">Chrome एक्सटेंशन</a><a class="btn light" href="/#android">Android ऐप</a><a class="btn light" href="/hi/tools/resize-photo-in-kb/">अभी फ़ोटो ठीक करें</a></p></section>' +
    '<section><h2>' + esc(t.tools) + '</h2>' + toolCards('hi') + '</section>' +
    '<section><h2>कैसे काम करता है</h2><ol class="steps"><li><h3>फ़ॉर्म में फ़ाइल चुनें</h3><p>कंप्यूटर पर Chrome एक्सटेंशन, फ़ोन पर Uplozo ऐप।</p></li><li><h3>Uplozo ठीक करता है</h3><p>फ़ॉर्म की सीमाएँ पढ़कर फ़ाइल को उनके हिसाब से बना देता है।</p></li><li><h3>जाँचें और जमा करें</h3><p>प्रीव्यू देखें; मूल फ़ाइल हमेशा वापस ले सकते हैं।</p></li></ol></section>' +
    faqHtml('hi', [['क्या Uplozo मुफ़्त है?', 'हाँ, बिना अकाउंट के मुफ़्त।'], ['क्या मेरी फ़ाइलें कहीं अपलोड होती हैं?', 'नहीं। फ़ाइलें आपके डिवाइस पर ही बदलती हैं और सिर्फ़ उसी फ़ॉर्म में जाती हैं जिसे आप भर रहे हैं।'], ['क्या यह फ़ोन पर चलता है?', 'हाँ: Android ऐप, और इस वेबसाइट के मुफ़्त टूल किसी भी फ़ोन के ब्राउज़र में।'], ['कौन-सी फ़ाइलें ठीक होती हैं?', 'फ़ोटो (JPG, PNG, HEIC), हस्ताक्षर, अंगूठे का निशान, PDF (छोटी करना, पेज चुनना, अनलॉक, जोड़ना), Word और Excel से PDF।']]);
  write('/hi/', page({ lang: 'hi', path: '/hi/', title: 'Uplozo: ऑनलाइन फ़ॉर्म के लिए फ़ोटो का साइज़ KB में, हस्ताक्षर और PDF ठीक करें', description: 'मुफ़्त Chrome एक्सटेंशन और Android ऐप: किसी भी फ़ाइल को फ़ॉर्म की माँग के हिसाब से ठीक करें — KB में साइज़, पिक्सेल, फ़ॉर्मेट, पेज, लॉक PDF। फ़ाइल आपके डिवाइस पर ही रहती है।', alt: { en: '/', hi: '/hi/' }, body, ld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Uplozo', url: ORIGIN + '/hi/', inLanguage: 'hi' }], crumbs: [] }), { en: '/', hi: '/hi/' });
}

// ---- sitemap -----------------------------------------------------------------------------------------------------------
const lastmod = (p) => { try { return statSync(join('site', p, 'index.html')).mtime.toISOString().slice(0, 10); } catch { return TODAY; } };
const urls = [
  { path: '/', alt: { en: '/', hi: '/hi/' }, mod: lastmod('/') },
  { path: '/privacy/', mod: lastmod('/privacy/') },
  { path: '/try/', mod: lastmod('/try/') },
  ...pages.map((p) => ({ ...p, mod: TODAY })),
];
writeFileSync(OUT + '/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
  urls.map((u) => '  <url><loc>' + ORIGIN + u.path + '</loc><lastmod>' + u.mod + '</lastmod>' + (u.alt ? Object.entries(u.alt).map(([l, p]) => '<xhtml:link rel="alternate" hreflang="' + l + '" href="' + ORIGIN + p + '"/>').join('') + '<xhtml:link rel="alternate" hreflang="x-default" href="' + ORIGIN + u.alt.en + '"/>' : '') + '</url>').join('\n') + '\n</urlset>\n');
console.log('built ' + OUT + '/: ' + urls.length + ' pages in the sitemap');
