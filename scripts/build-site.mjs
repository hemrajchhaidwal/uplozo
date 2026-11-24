// Builds uplozo.globlly.com into dist-site/: the hand-made pages in site/ plus generated pages, each with its
// title, description, canonical and Hindi/English links, structured data, and a sitemap of everything.
//   /tools/<slug>/ and /hi/tools/<slug>/  free tools (site/content/tools.mjs), fixed in the browser
//   /exams/<slug>/                         exam upload guides (site/content/exams.mjs), each with the tool built in
//   /tools/, /hi/tools/, /exams/, /hi/     index pages
//   /og/*.png                              share images (needs Playwright's Chromium; otherwise /media/og.png)
// Artwork (icons, file pictures, size diagrams): scripts/site-art.mjs.
// Run: node scripts/build-site.mjs   (the Deploy site workflow runs it before deploying)
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, copyFileSync, writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { versionAssets } from './version-assets.mjs';
import { TOOLS } from '../site/content/tools.mjs';
import { EXAMS, EXAMS_HI } from '../site/content/exams.mjs';
import { SEASONS } from '../site/content/seasons.mjs';
import { icon, thumb, TOOL_ART, fixArt, examBadge, specArt, docIcon } from './site-art.mjs';
import { PHOTOS, pexelsUrl, TOOL_PHOTO, EXAM_PHOTO, HOME_HI_PHOTO, TOOL_SHOT } from '../site/content/photos.mjs';

const ORIGIN = 'https://uplozo.globlly.com';
// Uplozo is the brand people search for; Globlly is the company behind it (globlly.com).
const GLOBLLY = { '@type': 'Organization', name: 'Globlly', url: 'https://globlly.com/' };
const OUT = 'dist-site';
const TODAY = new Date().toISOString().slice(0, 10);
// Uplozo's own profiles: in the Organization schema (sameAs) so search engines and AI assistants tie them to the site.
const SOCIAL = [['Instagram', 'https://www.instagram.com/uplozo/'], ['YouTube', 'https://www.youtube.com/@Uplozo'], ['Facebook', 'https://www.facebook.com/uplozo'], ['LinkedIn', 'https://www.linkedin.com/company/uplozo']];
const SAME_AS = SOCIAL.map(([, u]) => u);
// Links to Uplozo's profiles, shown in every page's footer and on /about/ (names, not the platforms' logos).
const socialHtml = (lang) => '<nav class="social" aria-label="' + (lang === 'hi' ? 'सोशल मीडिया पर Uplozo' : 'Uplozo on social media') + '"><span>' + (lang === 'hi' ? 'Uplozo को फ़ॉलो करें' : 'Follow Uplozo') + '</span>' + SOCIAL.map(([n, u]) => '<a href="' + u + '" rel="me noopener" target="_blank">' + n + '</a>').join('') + '</nav>';
// Sitemap <lastmod>: the date the page's sources last changed in git (deploy-site checks out the full history), not the
// build date, which changed on every deploy and taught Google to ignore it.
const gitDate = (...files) => { try { return execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || TODAY; } catch { return TODAY; } };
// The person who checks each exam guide against the official notice (named on the guides and on /about/).
const REVIEWER = { '@type': 'Person', '@id': ORIGIN + '/about/#hemraj', name: 'Hemraj', jobTitle: 'Founder, Uplozo', url: ORIGIN + '/about/#hemraj', worksFor: { '@id': ORIGIN + '/#org' } };
const TEMPLATE = ['scripts/build-site.mjs', 'scripts/site-art.mjs', 'site/assets/site.css'];
const maxDate = (...d) => d.filter(Boolean).sort().at(-1);
rmSync(OUT, { recursive: true, force: true });
// Share images (1200 × 630, one per tool and exam page) are drawn with Playwright when it is installed (OG=0 skips).
let OG_OK = false, ogBrowser = null;
if (process.env.OG !== '0') { try { const { chromium } = await import('playwright'); ogBrowser = await chromium.launch(); OG_OK = true; } catch { console.log('(no Playwright browser: pages share the default image)'); } }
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
    autoT: 'Let Uplozo do this *by itself*', freeTool: 'Free tool', guide: 'Upload guide', uploads: 'uploads', season: 'Forms usually open', trust: ['Files stay on your device', 'Free, no sign-up', 'Works on any phone'], quick: 'Quick reference', fmt: 'File', size: 'Size', px: 'Pixels', any: 'any', autoToast: 'Fixed for this field', autoForm: 'Upload photograph', autoChoose: 'Choose file', autoP: 'On a computer, the free Uplozo Chrome extension fixes the file the moment you choose it on any form, reading the form’s limits for you. On Android, the Uplozo app does the same inside its built-in browser, or straight from any form’s Choose file.',
    chrome: 'Chrome extension', android: 'Android app', privacy: 'Privacy policy', checked: 'Checked on', official: 'Official website', docs: 'Uploads and limits', fixHere: 'Fix your files here', notes: 'Good to know',
    caution: 'Limits can change between years. These are from the latest published notice; always confirm in the official notification before you apply.', doc: 'Document', limits: 'Limits', toolsIndexT: 'Free tools for online form uploads', toolsIndexD: 'Free tools to resize photos in KB, resize signatures, compress, unlock and merge PDFs, and convert Word to PDF for online forms. Nothing is uploaded.',
    examsIndexT: 'Exam form upload guides: photo, signature and document sizes', examsIndexD: 'Photo, signature, thumb and document upload sizes for IBPS, SBI, NEET, JEE Main, UPSC, SSC and CTET forms, with a free tool to fix each file.' },
  hi: { tools: 'मुफ़्त टूल', exams: 'परीक्षा गाइड', get: 'Uplozo पाएँ', home: 'होम', lang: 'English', how: 'कैसे काम करता है', faq: 'सवाल', related: 'और मुफ़्त टूल', guides: 'परीक्षाओं के लिए अपलोड गाइड',
    steps: [['फ़ाइल चुनें', 'फ़ोन या कंप्यूटर से फ़ोटो, स्कैन, PDF या Word फ़ाइल।'], ['फ़ॉर्म की सीमा चुनें', 'फ़ॉर्म जो साइज़ माँगता है वह दबाएँ, या अपना लिखें।'], ['डाउनलोड करें और अपलोड करें', 'ठीक की गई फ़ाइल एक सेकंड में आपके डिवाइस पर तैयार।']],
    autoT: 'Uplozo को यह *अपने-आप* करने दें', freeTool: 'मुफ़्त टूल', guide: 'अपलोड गाइड', uploads: 'अपलोड', season: 'फ़ॉर्म आमतौर पर', trust: ['फ़ाइलें आपके डिवाइस पर रहती हैं', 'मुफ़्त, बिना साइन-अप', 'हर फ़ोन पर चलता है'], quick: 'एक नज़र में', fmt: 'फ़ाइल', size: 'साइज़', px: 'पिक्सेल', any: 'कोई भी', autoToast: 'इस फ़ील्ड के लिए ठीक', autoForm: 'फ़ोटो अपलोड करें', autoChoose: 'फ़ाइल चुनें', autoP: 'कंप्यूटर पर मुफ़्त Uplozo Chrome एक्सटेंशन किसी भी फ़ॉर्म में फ़ाइल चुनते ही उसे ठीक कर देता है और फ़ॉर्म की सीमाएँ ख़ुद पढ़ता है। Android पर Uplozo ऐप अपने ब्राउज़र में या फ़ॉर्म के Choose file से यही करता है।',
    chrome: 'Chrome एक्सटेंशन', android: 'Android ऐप', privacy: 'प्राइवेसी पॉलिसी', checked: 'जाँचा गया', official: 'आधिकारिक वेबसाइट', docs: 'अपलोड और सीमाएँ', fixHere: 'अपनी फ़ाइलें यहाँ ठीक करें', notes: 'ध्यान दें',
    caution: 'सीमाएँ हर साल बदल सकती हैं। ये ताज़ा नोटिस से हैं; आवेदन से पहले आधिकारिक नोटिफ़िकेशन ज़रूर देखें।', doc: 'दस्तावेज़', limits: 'सीमा', toolsIndexT: 'ऑनलाइन फ़ॉर्म अपलोड के लिए मुफ़्त टूल', toolsIndexD: 'ऑनलाइन फ़ॉर्म के लिए फ़ोटो का साइज़ KB में, हस्ताक्षर, PDF छोटी करना, अनलॉक करना, जोड़ना और Word से PDF — मुफ़्त टूल। कुछ अपलोड नहीं होता।',
    examsIndexT: 'परीक्षा फ़ॉर्म अपलोड गाइड: फ़ोटो, हस्ताक्षर, दस्तावेज़ साइज़', examsIndexD: 'IBPS, SBI, NEET, JEE Main, UPSC, SSC और CTET फ़ॉर्म के लिए फ़ोटो, हस्ताक्षर, अँगूठे के निशान और दस्तावेज़ का साइज़, हर फ़ाइल ठीक करने के मुफ़्त टूल के साथ।' },
};
const toolUrl = (lang, slug) => (lang === 'hi' ? '/hi' : '') + '/tools/' + slug + '/';
const fmtDate = (d, lang) => new Date(d + 'T00:00:00Z').toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const FONTS_URL = 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';
const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="preload" as="style" href="' + FONTS_URL + '" onload="this.onload=null;this.rel=\'stylesheet\'"><noscript><link rel="stylesheet" href="' + FONTS_URL + '"></noscript>';
// Hindi pages: the Devanagari font (about 120 KB) arrived late on slow phones and moved the text (CLS 0.19).
// display=optional uses it only when it is ready for the first paint (always, once cached), so nothing moves.
const FONTS_HI = FONTS.split(FONTS_URL).join(FONTS_URL.replace('&display=swap', '&family=Noto+Sans+Devanagari:wght@400;600;700;800&display=optional'));
const accent = (s) => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');
const OG_DEFAULT = '/media/og.png';
const SHOT_SIZE = { 'card-photo': [680, 682], 'card-signature': [680, 754], 'card-pdf': [680, 584], 'card-aadhaar': [680, 652], 'card-word': [680, 748], 'card-retry': [680, 682] };
// A page photo (site/content/photos.mjs). The first one on a page loads at once (it is the largest thing in view).
const photoImg = (id, lang, eager) => id && PHOTOS[id] ? '<img class="ph-photo" src="/media/photos/' + id + '.webp" width="760" height="950" alt="' + esc(PHOTOS[id][lang]) + '"' + (eager ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async">' : '';
const ogFor = {}; // path → { file, lang, title, sub, art | badge }: share images, drawn at the end
// Search results show about 60 characters of a title and 155 of a description: past that, Google cuts the text.
// The " | Uplozo" ending is added only when it still fits; tests/unit/seo-lengths.test.mjs keeps the content short.
const fitTitle = (title) => (title.endsWith(' | Uplozo') && title.length > 60 ? title.slice(0, -9) : title);
function page({ lang, path, title, description, alt, body, ld = [], crumbs = [] }) {
  const t = L[lang];
  title = fitTitle(title);
  const url = ORIGIN + path;
  const alts = alt ? Object.entries(alt).map(([l, p]) => '<link rel="alternate" hreflang="' + l + '" href="' + ORIGIN + p + '">').join('') + '<link rel="alternate" hreflang="x-default" href="' + ORIGIN + (alt.en || path) + '">' : '';
  const bc = crumbs.length ? { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: ORIGIN + p })) } : null;
  const otherLang = alt && alt[lang === 'hi' ? 'en' : 'hi'];
  return '<!doctype html>\n<html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + esc(title) + '</title><meta name="description" content="' + esc(description) + '"><link rel="canonical" href="' + url + '">' + alts +
    '<meta property="og:type" content="website"><meta property="og:locale" content="' + (lang === 'hi' ? 'hi_IN' : 'en_IN') + '"><meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(description) + '"><meta property="og:url" content="' + url + '"><meta property="og:image" content="' + ORIGIN + (ogFor[path] && OG_OK ? ogFor[path].file : OG_DEFAULT) + '"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">' +
    '<meta name="theme-color" content="#FBFCFC"><link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/favicon-192.png" type="image/png" sizes="192x192"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest"><meta property="og:site_name" content="Uplozo"><link rel="stylesheet" href="/assets/site.css">' + (lang === 'hi' ? FONTS_HI : FONTS) +
    [...ld, bc].filter(Boolean).map((o) => '<script type="application/ld+json">' + json(o) + '</script>').join('') + '</head><body>' +
    '<a class="skip" href="#main">' + (lang === 'hi' ? 'मुख्य भाग पर जाएँ' : 'Skip to content') + '</a>' +
    '<header class="top"><div class="wrap"><a class="logo" href="' + (lang === 'hi' ? '/hi/' : '/') + '">' + LOGO + 'Uplozo</a><nav aria-label="' + esc(t.home) + '"><a href="' + (lang === 'hi' ? '/hi/tools/' : '/tools/') + '">' + esc(t.tools) + '</a><a href="' + (lang === 'hi' ? '/hi/exams/' : '/exams/') + '">' + esc(t.exams) + '</a>' +
    (otherLang ? '<a href="' + otherLang + '" lang="' + (lang === 'hi' ? 'en' : 'hi') + '" hreflang="' + (lang === 'hi' ? 'en' : 'hi') + '">' + esc(t.lang) + '</a>' : '') + '</nav><a class="btn" href="/#get">' + esc(t.get) + '</a></div></header>' +
    '<main id="main" class="wrap">' + (crumbs.length > 1 ? '<nav class="crumbs" aria-label="Breadcrumb">' + crumbs.map(([n, p], i) => (i < crumbs.length - 1 ? '<a href="' + p + '">' + esc(n) + '</a> › ' : '<span aria-current="page">' + esc(n) + '</span>')).join('') + '</nav>' : '') + body + '</main>' +
    '<footer><div class="wrap"><a class="logo" href="' + (lang === 'hi' ? '/hi/' : '/') + '">' + LOGO + 'Uplozo</a><span>© 2026 Globlly</span>' +
    '<a href="' + (lang === 'hi' ? '/hi/tools/' : '/tools/') + '">' + esc(t.tools) + '</a><a href="' + (lang === 'hi' ? '/hi/exams/' : '/exams/') + '">' + esc(t.exams) + '</a><a href="/about/">' + (lang === 'hi' ? 'हमारे बारे में' : 'About') + '</a><a href="/privacy/">' + esc(t.privacy) + '</a><a href="mailto:uplozo@globlly.com">uplozo@globlly.com</a>' + socialHtml(lang) + '</div></footer>' +
    '<script src="/assets/tool.js" defer></script></body></html>\n';
}

const toolBox = (lang, cfg) => '<section class="tool" aria-label="' + esc(L[lang].fixHere) + '"><div id="uz-tool"><noscript>' + (lang === 'hi' ? 'इस टूल के लिए JavaScript चालू करें।' : 'Turn on JavaScript to use this tool.') + '</noscript></div><script type="application/json" id="uz-config">' + json({ lang, ...cfg }) + '</script></section>';
const STEP_ICONS = ['upload', 'sliders', 'download'];
const stepsHtml = (lang) => '<section><h2>' + esc(L[lang].how) + '</h2><ol class="steps">' + L[lang].steps.map(([h, p], i) => '<li><span class="st-ic">' + icon(STEP_ICONS[i], 22) + '</span><h3>' + esc(h) + '</h3><p>' + esc(p) + '</p></li>').join('') + '</ol></section>';
const trustHtml = (lang) => '<ul class="trust">' + L[lang].trust.map((x, i) => '<li>' + icon(['shield', 'free', 'phone'][i], 18) + esc(x) + '</li>').join('') + '</ul>';
const faqHtml = (lang, faq) => '<section><h2>' + esc(L[lang].faq) + '</h2><div class="faq">' + faq.map(([q, a], i) => '<details' + (i === 0 ? ' open' : '') + '><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>').join('') + '</div></section>';
// A little browser with a form, and Uplozo's "fixed" card: what the extension and the app do on their own.
const autoArt = (lang, shot = 'card-photo') => { const t = L[lang], [w, h] = SHOT_SIZE[shot] || SHOT_SIZE['card-photo']; return '<div class="auto-art"><div class="aa-win" aria-hidden="true"><div class="aa-bar"><i></i><i></i><i></i><span>exam-portal.gov.in</span></div><div class="aa-body"><b>' + esc(t.autoForm) + '</b><small>JPG · 20–50 KB · 200 × 230</small><span class="aa-choose">' + esc(t.autoChoose) + '</span></div></div>' +
  '<img class="aa-shot" src="/media/' + shot + '.webp" width="' + w + '" height="' + h + '" loading="lazy" decoding="async" alt="' + esc(lang === 'hi' ? 'Uplozo एक्सटेंशन का असली स्क्रीनशॉट: फ़ाइल फ़ॉर्म के लिए ठीक हो गई' : 'Real screenshot of the Uplozo extension: the file is fixed for the form') + '"></div>'; };
const autoHtml = (lang, shot) => '<section class="auto"><div class="auto-t"><h2>' + accent(L[lang].autoT) + '</h2><p>' + esc(L[lang].autoP) + '</p><p class="row"><a class="btn" href="/#get">' + icon('browser', 18) + esc(L[lang].chrome) + '</a><a class="btn light" href="/#android">' + icon('phone', 18) + esc(L[lang].android) + '</a></p></div>' + autoArt(lang, shot) + '</section>';
const toolCards = (lang, except, big) => '<ul class="cards' + (big ? ' big' : '') + '">' + TOOLS.filter((x) => x.slug !== except).map((x) => { const a = TOOL_ART[x.slug] || { icon: 'doc', after: 'pdf', en: { card: '' }, hi: { card: '' } };
  return '<li><a href="' + toolUrl(lang, x.slug) + '"><span class="c-ic">' + icon(a.icon, 24) + '</span><span class="c-t"><b>' + esc(x[lang].h1) + '</b><span>' + esc(a[lang].card) + '</span></span>' + (big ? thumb(a.after, 40) : '') + '</a></li>'; }).join('') + '</ul>';
const MONTHS = { en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'] };
// "Forms usually open" from site/content/seasons.mjs (past cycles; the exact dates are in the official notice).
const seasonText = (slug, lang = 'en', compact = false) => { const ss = SEASONS.filter((x) => x.guide === slug); if (!ss.length) return '';
  const m = (mmdd) => MONTHS[lang][Number(mmdd.slice(0, 2)) - 1];
  if (ss.every((x) => x.irregular)) return lang === 'hi' ? 'तारीख़ें बदलती रहती हैं' : 'dates vary';
  if (compact) return [...new Set(ss.flatMap((x) => { const a = m(x.usual.from).slice(0, 3), b = m(x.usual.to).slice(0, 3); return a === b ? [a] : [a + '–' + b]; }))].join(', ');
  return ss.map((x) => { const span = m(x.usual.from) === m(x.usual.to) ? m(x.usual.from) : m(x.usual.from) + ' – ' + m(x.usual.to); return (ss.length > 1 ? (x.short || x.name) + ': ' : '') + span; }).join(' · '); };
const examUrl = (lang, slug) => (lang === 'hi' ? '/hi' : '') + '/exams/' + (slug ? slug + '/' : '');
// The guide in one language: the Hindi one takes its words from EXAMS_HI and its limits from the same rules.
const examIn = (e, lang) => { if (lang !== 'hi') return e; const h = EXAMS_HI[e.slug];
  return { ...e, title: h.title, description: h.description, intro: h.intro, notes: h.notes, docs: e.docs.map((d) => ({ ...d, name: h.docs[d.id][0], spec: h.docs[d.id][1] })) }; };
const EX_T = { en: { by: 'by', other: 'Other exams', forms: 'Forms', live: 'Taken live', glanceH: 'Photo and signature limits at a glance', exam: 'Exam', photo: 'Photograph', sign: 'Signature', checkedCol: 'Checked',
    glanceP: 'Each guide lists every upload the form asks for (thumb impression, declaration, certificates), with the date we last checked the official notice and a link to it. When published sources disagree, the guide says so. ', how: 'How we check exam limits', ogT: ' photo and signature size' },
  hi: { by: '—', other: 'दूसरी परीक्षाएँ', forms: 'फ़ॉर्म', live: 'लाइव ली जाती है', glanceH: 'फ़ोटो और हस्ताक्षर की सीमाएँ एक नज़र में', exam: 'परीक्षा', photo: 'फ़ोटो', sign: 'हस्ताक्षर', checkedCol: 'जाँचा गया',
    glanceP: 'हर गाइड में फ़ॉर्म के सभी अपलोड (अँगूठे का निशान, घोषणा-पत्र, प्रमाणपत्र) हैं, साथ में आधिकारिक नोटिस से आख़िरी जाँच की तारीख़ और उसका लिंक। जब प्रकाशित स्रोतों में अंतर हो, गाइड यह साफ़ बताती है। ', how: 'हम सीमाएँ कैसे जाँचते हैं', ogT: ' फ़ोटो और हस्ताक्षर का साइज़' } };
const examCards = (except, lang = 'en') => '<ul class="cards exams">' + EXAMS.filter((x) => x.slug !== except).map((x) => { const e = examIn(x, lang), se = seasonText(e.slug, lang, true);
  return '<li><a href="' + examUrl(lang, e.slug) + '">' + examBadge(e, 48) + '<span class="c-t"><b>' + esc(e.name) + '</b><span class="c-docs">' + e.docs.map((d) => '<i>' + icon(docIcon(d), 16) + '</i>').join('') + '<small>' + e.docs.length + ' ' + L[lang].uploads + ': ' + esc(e.docs.map((d) => d.name.replace(/ \(.*\)/, '')).join(', ')) + '</small></span>' + (se ? '<span class="c-season">' + icon('calendar', 14) + EX_T[lang].forms + ': ' + esc(se) + '</span>' : '') + '</span></a></li>'; }).join('') + '</ul>';
const faqLd = (lang, faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang, mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const app = (lang, name, url, description) => ({ '@context': 'https://schema.org', '@type': 'WebApplication', name, url, description, inLanguage: lang, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' }, publisher: { '@type': 'Organization', name: 'Uplozo', alternateName: 'Uplozo by Globlly', parentOrganization: GLOBLLY, url: ORIGIN } });

const pages = []; // [path, html, lastmod, alternates]
const write = (path, html, alt) => { const f = join(OUT, path, 'index.html'); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, html); pages.push({ path, alt }); };

// ---- tool pages ------------------------------------------------------------------------------------------------------
for (const tool of TOOLS) {
  const alt = { en: toolUrl('en', tool.slug), hi: toolUrl('hi', tool.slug) };
  for (const lang of ['en', 'hi']) {
    const c = tool[lang], path = toolUrl(lang, tool.slug), t = L[lang];
    const cfg = { accept: tool.accept, multiple: !!tool.multiple, controls: tool.controls, clean: tool.clean !== false, presets: tool.presets.map((p) => ({ id: p.id, label: p.label[lang], rule: p.rule })) };
    const art = TOOL_ART[tool.slug];
    if (art) ogFor[path] = { file: '/og/' + (lang === 'hi' ? 'hi-' : '') + tool.slug + '.png', lang, title: c.h1, sub: art[lang].form, art: fixArt(art, lang), photo: TOOL_PHOTO[tool.slug] };
    const body = '<div class="hero-tool"><section class="phero"><div class="ph-t"><span class="eyebrow">' + icon(art ? art.icon : 'doc', 16) + esc(t.freeTool) + '</span><h1>' + esc(c.h1) + '</h1><p class="lead">' + esc(c.intro) + '</p>' + trustHtml(lang) + '</div><div class="ph-vis">' + photoImg(TOOL_PHOTO[tool.slug], lang, true) + (art ? fixArt(art, lang) : '') + '</div></section>' +
      toolBox(lang, cfg) + '</div>' + stepsHtml(lang) + faqHtml(lang, c.faq) + autoHtml(lang, TOOL_SHOT[tool.slug]) +
      '<section><h2>' + esc(t.related) + '</h2>' + toolCards(lang, tool.slug) + '</section>' + '<section><h2>' + esc(t.guides) + '</h2>' + examCards(null, lang) + '</section>';
    write(path, page({ lang, path, title: c.title + ' | Uplozo', description: c.description, alt, body, ld: [app(lang, c.h1, ORIGIN + path, c.description), faqLd(lang, c.faq)], crumbs: [[t.home, lang === 'hi' ? '/hi/' : '/'], [t.tools, lang === 'hi' ? '/hi/tools/' : '/tools/'], [c.h1, path]] }), alt);
  }
}
const NEED = { en: { h: 'Which tool do you need?', said: 'The form says', you: 'You have', use: 'Use',
    rows: { 'resize-photo-in-kb': ['Photo 20–50 KB, under 100 KB, 200 × 230 px', 'A phone or scanned photo'], 'signature-resize': ['Signature 10–20 KB, 140 × 60 px', 'A photo of your signature on paper'], 'compress-pdf': ['PDF under 100, 200 or 500 KB', 'A PDF that is too big'], 'unlock-aadhaar-pdf': ['File can’t be read, or upload fails', 'A password-protected e-Aadhaar'], 'merge-pdf': ['Upload all marksheets as one PDF', 'Several PDFs or photos'], 'jpg-to-pdf': ['Upload the certificate as PDF', 'Photos of the certificate'], 'word-to-pdf': ['PDF only', 'A Word or Excel file'] },
    p: 'Every tool runs in your browser: the file is changed on your phone or computer and never uploaded to us. Each one asks for the form’s limits (size in KB, pixels, format) and checks the result against them before you download it. For the exact limits of a bank, SSC, UPSC, NEET or JEE form, see the ' },
  hi: { h: 'कौन-सा टूल चाहिए?', said: 'फ़ॉर्म माँगता है', you: 'आपके पास है', use: 'टूल',
    rows: { 'resize-photo-in-kb': ['फ़ोटो 20–50 KB, 100 KB से कम, 200 × 230 px', 'फ़ोन या स्कैन की फ़ोटो'], 'signature-resize': ['हस्ताक्षर 10–20 KB, 140 × 60 px', 'काग़ज़ पर हस्ताक्षर की फ़ोटो'], 'compress-pdf': ['PDF 100, 200 या 500 KB से कम', 'बड़ी PDF'], 'unlock-aadhaar-pdf': ['फ़ाइल नहीं खुलती, अपलोड फ़ेल', 'पासवर्ड वाली ई-आधार'], 'merge-pdf': ['सारी मार्कशीट एक PDF में', 'कई PDF या फ़ोटो'], 'jpg-to-pdf': ['सर्टिफ़िकेट PDF में', 'सर्टिफ़िकेट की फ़ोटो'], 'word-to-pdf': ['सिर्फ़ PDF', 'Word या Excel फ़ाइल'] },
    p: 'हर टूल आपके ब्राउज़र में चलता है: फ़ाइल आपके फ़ोन या कंप्यूटर पर ही बदलती है, हमें कभी अपलोड नहीं होती। हर टूल फ़ॉर्म की सीमाएँ (KB में साइज़, पिक्सेल, फ़ॉर्मेट) पूछता है और डाउनलोड से पहले नतीजा उनसे मिलाता है। बैंक, SSC, UPSC, NEET या JEE फ़ॉर्म की सटीक सीमाओं के लिए देखें ' } };
const needHtml = (lang) => { const n = NEED[lang]; return '<section><h2>' + esc(n.h) + '</h2><div class="tbl"><table><thead><tr><th>' + esc(n.said) + '</th><th>' + esc(n.you) + '</th><th>' + esc(n.use) + '</th></tr></thead><tbody>' +
  TOOLS.filter((x) => n.rows[x.slug]).map((x) => '<tr><td>' + esc(n.rows[x.slug][0]) + '</td><td>' + esc(n.rows[x.slug][1]) + '</td><th scope="row"><a href="' + toolUrl(lang, x.slug) + '">' + esc(x[lang].h1) + '</a></th></tr>').join('') + '</tbody></table></div>' +
  '<p>' + esc(n.p) + '<a href="' + (lang === 'hi' ? '/hi/exams/' : '/exams/') + '">' + esc(L[lang].guides) + '</a>.</p></section>'; };
const listLd = (lang, path, name, description, items) => ({ '@context': 'https://schema.org', '@type': 'CollectionPage', name, description, url: ORIGIN + path, inLanguage: lang, isPartOf: { '@id': ORIGIN + '/#site' },
  mainEntity: { '@type': 'ItemList', itemListElement: items.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, url: ORIGIN + u })) } });
for (const lang of ['en', 'hi']) {
  const t = L[lang], path = lang === 'hi' ? '/hi/tools/' : '/tools/', alt = { en: '/tools/', hi: '/hi/tools/' };
  write(path, page({ lang, path, title: t.toolsIndexT + ' | Uplozo', description: t.toolsIndexD, alt, body: '<section class="phero solo"><div class="ph-t"><span class="eyebrow">' + icon('bolt', 16) + esc(t.tools) + '</span><h1>' + esc(t.toolsIndexT) + '</h1><p class="lead">' + esc(t.toolsIndexD) + '</p>' + trustHtml(lang) + '</div></section>' + toolCards(lang, null, true) + needHtml(lang) + autoHtml(lang), ld: [listLd(lang, path, t.toolsIndexT, t.toolsIndexD, TOOLS.map((x) => [x[lang].h1, toolUrl(lang, x.slug)]))], crumbs: [[t.home, lang === 'hi' ? '/hi/' : '/'], [t.tools, path]] }), alt);
}

// ---- exam guides: /exams/<slug>/ in English and /hi/exams/<slug>/ in Hindi (words from EXAMS_HI, limits from the rules)
for (const ex of EXAMS) for (const lang of ['en', 'hi']) {
  const e = examIn(ex, lang), path = examUrl(lang, e.slug), t = L[lang], x = EX_T[lang], alt = { en: examUrl('en', e.slug), hi: examUrl('hi', e.slug) };
  const cfg = { accept: 'image/*,.heic,.heif,.pdf,application/pdf', multiple: false, controls: ['kb', 'px'], clean: true, presets: e.docs.map((d) => ({ id: d.id, label: d.name, note: describe(d.rule, lang), rule: d.rule })) };
  const se = seasonText(e.slug, lang);
  const chip = (ic, html) => '<li>' + icon(ic, 16) + '<span>' + html + '</span></li>';
  const fmtTypes = (r) => (r.types || []).map((m) => (m === 'application/pdf' ? 'PDF' : m === 'image/png' ? 'PNG' : 'JPG')).join('/');
  ogFor[path] = { file: '/og/' + (lang === 'hi' ? 'hi-' : '') + 'exam-' + e.slug + '.png', lang, title: e.name + x.ogT, sub: e.docs.slice(0, 3).map((d) => d.name.replace(/ \(.*\)/, '') + ': ' + describe(d.rule, lang).replace(/^(JPG|PDF) · /, '')).join('\n'), badge: examBadge(e, 96), spec: specArt(e.docs[0]), photo: EXAM_PHOTO[e.slug] };
  const ph = EXAM_PHOTO[e.slug], d0 = e.docs[0];
  // The answer in one line (what search results and AI assistants quote), and questions people ask, both from the
  // same names, rules and texts as the table below, so English and Hindi always give the same limits.
  const bare = (n) => n.replace(/ \(.*\)/, ''), low = (n) => (/^[A-Z][a-z]+( |$)/.test(n) ? n[0].toLowerCase() + n.slice(1) : n);
  const answer = e.name + ' ' + e.edition + ': ' + e.docs.filter((d) => d.rule && d.rule.sizeKB).slice(0, 4).map((d) => (lang === 'hi' ? bare(d.name) : low(bare(d.name))) + ' ' + describe(d.rule, lang)).join('; ') + (lang === 'hi' ? '।' : '.');
  const faq = [...e.docs.slice(0, 4).map((d) => [lang === 'hi' ? e.name + ' ' + bare(d.name) + ' का साइज़ कितने KB होना चाहिए?' : 'What size should the ' + e.name + ' ' + low(bare(d.name)) + ' be?', d.spec]),
    lang === 'hi' ? ['क्या यहाँ ठीक करते समय मेरी फ़ाइल अपलोड होती है?', 'नहीं। फ़ाइल आपके ब्राउज़र में, आपके ही डिवाइस पर बदलती है। Uplozo या किसी और को कुछ नहीं भेजा जाता।'] : ['Is my file uploaded when I fix it here?', 'No. The file is changed in your browser, on your own device. Nothing is sent to Uplozo or anyone else.'],
    lang === 'hi' ? ['ये सीमाएँ कब जाँची गईं?', fmtDate(e.checked, lang) + ' को। ' + t.caution] : ['When were these limits checked?', 'On ' + fmtDate(e.checked, lang) + '. ' + t.caution]];
  const checkedBy = lang === 'hi' ? esc(t.checked) + ': <time datetime="' + e.checked + '">' + fmtDate(e.checked, lang) + '</time>, <a href="/about/#hemraj">Hemraj</a>' : esc(t.checked) + ' <time datetime="' + e.checked + '">' + fmtDate(e.checked, lang) + '</time> by <a href="/about/#hemraj">Hemraj</a>';
  const body = '<div class="hero-tool"><section class="phero exam' + (ph ? '' : ' solo') + '"><div class="ph-t"><div class="ex-head">' + examBadge(e, 60) + '<span class="eyebrow">' + esc(t.guide) + ' · ' + esc(e.name + ' ' + e.edition) + '</span></div><h1>' + esc(e.title.replace(/ \(.*\)$/, '')) + '</h1><p class="answer">' + esc(answer) + '</p><p class="lead">' + esc(e.intro) + '</p>' +
    '<ul class="meta-chips">' + chip('list', e.docs.length + ' ' + esc(t.uploads)) + chip('calendar', checkedBy) + (se ? chip('clock', esc(t.season) + ': ' + esc(se)) : '') + chip('external', '<a href="' + e.official + '" rel="nofollow noopener">' + esc(t.official) + '</a>') + '</ul></div>' +
    (ph ? '<div class="ph-vis">' + photoImg(ph, lang, true) + '<div class="ph-tag" aria-hidden="true">' + examBadge(e, 52) + '<span><b>' + esc(d0.name.replace(/ \(.*\)/, '')) + '</b>' + esc(describe(d0.rule, lang)) + '</span></div></div>' : '') + '</section>' +
    '<section><h2>' + esc(t.docs) + '</h2>' +
    '<h3 class="quick-h first">' + esc(t.quick) + '</h3><div class="tbl"><table><thead><tr><th>' + esc(t.doc) + '</th><th>' + esc(t.fmt) + '</th><th>' + esc(t.size) + '</th><th>' + esc(t.px) + '</th></tr></thead><tbody>' +
    e.docs.map((d) => { const r = d.rule || {}; return '<tr><th scope="row">' + esc(d.name) + '</th><td>' + esc(fmtTypes(r)) + '</td><td>' + esc(r.sizeKB ? describe({ sizeKB: r.sizeKB }, lang) : t.any) + '</td><td>' + esc(r.pixels ? describe({ pixels: r.pixels }, lang).replace(/ px$/, '') : t.any) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
    '<ul class="specs">' + e.docs.map((d) => '<li class="spec">' + specArt(d) + '<div class="sp-t"><h3>' + icon(docIcon(d), 18) + esc(d.name) + '</h3><p class="sp-chips">' + describe(d.rule, lang).split(' · ').map((y) => '<span>' + esc(y) + '</span>').join('') + '</p><p>' + esc(d.spec) + '</p></div></li>').join('') + '</ul>' +
    '<p class="caution">' + icon('info', 18) + '<span>' + esc(t.caution) + '</span></p></section></div>' +
    '<section><h2>' + esc(t.fixHere) + '</h2>' + toolBox(lang, cfg) + '</section>' +
    (e.notes.length ? '<section><h2>' + esc(t.notes) + '</h2><ul class="notes">' + e.notes.map((n) => '<li>' + icon('check', 18) + '<span>' + esc(n) + '</span></li>').join('') + '</ul></section>' : '') + faqHtml(lang, faq) + autoHtml(lang) +
    '<section><h2>' + esc(x.other) + '</h2>' + examCards(e.slug, lang) + '</section>' +
    '<section><h2>' + esc(t.related) + '</h2>' + toolCards(lang) + '</section>';
  const ld = [{ '@context': 'https://schema.org', '@type': 'Article', headline: e.title, description: e.description, datePublished: e.published, dateModified: e.checked, image: ORIGIN + (OG_OK ? ogFor[path].file : OG_DEFAULT), inLanguage: lang, author: REVIEWER, publisher: { '@type': 'Organization', '@id': ORIGIN + '/#org', name: 'Uplozo', alternateName: 'Uplozo by Globlly', parentOrganization: GLOBLLY, url: ORIGIN, logo: { '@type': 'ImageObject', url: ORIGIN + '/icon.png' } }, mainEntityOfPage: ORIGIN + path }, faqLd(lang, faq)];
  write(path, page({ lang, path, title: e.title + ' | Uplozo', description: e.description, alt, body, ld, crumbs: [[t.home, lang === 'hi' ? '/hi/' : '/'], [t.exams, examUrl(lang)], [e.name, path]] }), alt);
}
for (const lang of ['en', 'hi']) {
  const t = L[lang], path = examUrl(lang), alt = { en: '/exams/', hi: '/hi/exams/' };
  write(path, page({ lang, path, title: t.examsIndexT + ' | Uplozo', description: t.examsIndexD, alt, body: '<section class="phero solo"><div class="ph-t"><span class="eyebrow">' + icon('list', 16) + esc(t.exams) + '</span><h1>' + esc(t.examsIndexT) + '</h1><p class="lead">' + esc(t.examsIndexD) + '</p></div></section>' + examCards(null, lang) + glanceHtml(lang) + autoHtml(lang),
    ld: [listLd(lang, path, t.examsIndexT, t.examsIndexD, EXAMS.map((x) => [examIn(x, lang).title, examUrl(lang, x.slug)]))], crumbs: [[t.home, lang === 'hi' ? '/hi/' : '/'], [t.exams, path]] }), alt);
}

// /exams/ and /hi/exams/: every exam's photo and signature limits in one table, from the same data as the guides.
function glanceHtml(lang = 'en') {
  const x = EX_T[lang], t = L[lang];
  const cell = (e, id) => { const d = e.docs.find((y) => y.id === id); return d ? esc(describe(d.rule, lang)) : (id === 'photo' ? x.live : '–'); };
  return '<section><h2>' + esc(x.glanceH) + '</h2><div class="tbl"><table><thead><tr><th>' + x.exam + '</th><th>' + x.photo + '</th><th>' + x.sign + '</th><th>' + x.checkedCol + '</th></tr></thead><tbody>' +
    EXAMS.map((e) => '<tr><th scope="row"><a href="' + examUrl(lang, e.slug) + '">' + esc(e.name + ' ' + e.edition) + '</a></th><td>' + cell(e, 'photo') + '</td><td>' + cell(e, 'sign') + '</td><td><time datetime="' + e.checked + '">' + fmtDate(e.checked, lang) + '</time></td></tr>').join('') + '</tbody></table></div>' +
    '<p>' + esc(x.glanceP) + '<a href="/about/">' + esc(x.how) + '</a>.</p>' +
    '<p class="caution">' + icon('info', 18) + '<span>' + esc(t.caution) + '</span></p></section>';
}

function describe(r, lang = 'en') {
  const b = [], hi = lang === 'hi';
  if (r.types && r.types.length) b.push(r.types.map((m) => (m === 'application/pdf' ? 'PDF' : m === 'image/png' ? 'PNG' : 'JPG')).join('/'));
  if (r.sizeKB) b.push(r.sizeKB.min != null && r.sizeKB.max != null ? r.sizeKB.min + '–' + r.sizeKB.max + ' KB' : r.sizeKB.max != null ? (hi ? r.sizeKB.max + ' KB से कम' : 'under ' + r.sizeKB.max + ' KB') : (hi ? r.sizeKB.min + ' KB से ज़्यादा' : 'over ' + r.sizeKB.min + ' KB'));
  if (r.pixels) b.push((r.pixels.mode === 'max' ? (hi ? 'अधिकतम ' : 'up to ') : '') + r.pixels.width + ' × ' + r.pixels.height + ' px');
  return b.join(' · ');
}

// ---- About: who makes Uplozo and how the limits on this site are checked ---------------------------------------------
{
  const path = '/about/';
  const body = '<h1>About Uplozo</h1><p class="lead">Uplozo is made by Globlly, a small team in India, for everyone who has had an online form reject a file: students, job seekers, families applying for documents, and the cyber cafés that help them.</p>' +
    '<section><h2>What we make</h2><ul class="notes"><li><a href="/#get">Uplozo for Chrome</a>: fixes a file the moment you choose it on any form, reading the form’s limits.</li><li><a href="/#android">Uplozo for Android</a>: the same on phones, from any form’s Choose file or inside its own browser.</li><li><a href="/tools/">Free online tools</a> and <a href="/exams/">exam upload guides</a> on this website.</li></ul></section>' +
    '<section><h2>Your files stay with you</h2><p>Every Uplozo product changes files on your own device. We never receive your photos, documents, file names or passwords. Details are in the <a href="/privacy/">privacy policy</a>.</p></section>' +
    '<section id="hemraj"><h2>Who checks the limits</h2><p>Hemraj, the founder of Uplozo, checks every exam guide on this site against the official notification before it is published, and again when a new notice comes out. Each guide shows the date of the last check.</p></section>' +
    '<section><h2>How we check exam limits</h2><p>Each exam guide lists the uploads and their limits from the latest published notice, with the date we last checked it and a link to the official website. When published guides disagree, the page says so instead of guessing, and Uplozo picks limits that fit all of them. Limits change between years, so always confirm in the official notification before you apply.</p>' +
    '<p>Found a mistake, or want an exam added? Write to <a href="mailto:uplozo@globlly.com">uplozo@globlly.com</a> and we will check and update the page.</p></section>' +
    '<section><h2>Contact</h2><p>Globlly · India · <a href="mailto:uplozo@globlly.com">uplozo@globlly.com</a></p><p>Tips for every exam form season, short how-to videos and new tools: follow Uplozo on ' + SOCIAL.map(([n, u]) => '<a href="' + u + '" rel="me noopener">' + n + '</a>').join(', ').replace(/, ([^,]*)$/, ' and $1') + '.</p></section>' +
    '<section><h2>Photo credits</h2><p>The photos on our tool and exam pages are from <a href="https://www.pexels.com/" rel="noopener">Pexels</a>, used under the <a href="https://www.pexels.com/license/" rel="noopener">Pexels licence</a>. The people in them are models, not Uplozo users: ' + Object.keys(PHOTOS).map((id) => '<a href="' + pexelsUrl(id) + '" rel="noopener">' + esc(PHOTOS[id].en.toLowerCase()) + '</a>').join(', ') + '. Screenshots, illustrations and the logo are our own.</p></section>';
  const ld = [{ '@context': 'https://schema.org', ...REVIEWER, description: 'Founder of Uplozo; checks every exam upload guide against the official notification.' }, { '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About Uplozo', url: ORIGIN + path, mainEntity: { '@type': 'Organization', '@id': ORIGIN + '/#org', name: 'Uplozo', alternateName: 'Uplozo by Globlly', parentOrganization: GLOBLLY, url: ORIGIN + '/', email: 'uplozo@globlly.com', sameAs: SAME_AS, address: { '@type': 'PostalAddress', addressCountry: 'IN' } } }];
  write(path, page({ lang: 'en', path, title: 'About Uplozo: who makes it and how exam limits are checked', description: 'Uplozo is made by Globlly in India to fix files for online forms on your own device. How we check the exam upload limits on this site, and how to reach us.', body, ld, crumbs: [['Home', '/'], ['About', path]] }), null);
}

// ---- Hindi home page ------------------------------------------------------------------------------------------------
{
  const t = L.hi;
  const HI_FAQ = [['क्या Uplozo मुफ़्त है?', 'हाँ, बिना अकाउंट के मुफ़्त।'], ['क्या मेरी फ़ाइलें कहीं अपलोड होती हैं?', 'नहीं। फ़ाइलें आपके डिवाइस पर ही बदलती हैं और सिर्फ़ उसी फ़ॉर्म में जाती हैं जिसे आप भर रहे हैं।'], ['क्या यह फ़ोन पर चलता है?', 'हाँ: Android ऐप, और इस वेबसाइट के मुफ़्त टूल किसी भी फ़ोन के ब्राउज़र में।'], ['कौन-सी फ़ाइलें ठीक होती हैं?', 'फ़ोटो (JPG, PNG, HEIC), हस्ताक्षर, अंगूठे का निशान, PDF (छोटी करना, पेज चुनना, अनलॉक, जोड़ना), Word और Excel से PDF।']];
  const body = '<section class="phero"><div class="ph-t"><span class="eyebrow">' + icon('bolt', 16) + 'Chrome एक्सटेंशन और Android ऐप</span><h1>हर अपलोड, <em>स्वीकार।</em></h1><p class="lead">फ़ॉर्म ग़लत साइज़, ग़लत फ़ॉर्मेट या ज़्यादा पेज वाली फ़ाइल लौटा देते हैं। Uplozo आपकी किसी भी फ़ाइल को ठीक वैसा बना देता है जैसा फ़ॉर्म माँगता है: KB में साइज़, पिक्सेल, फ़ॉर्मेट, पेज, लॉक PDF भी। फ़ाइल आपके डिवाइस पर ही रहती है।</p>' +
    '<p class="row"><a class="btn" href="/#get">Chrome एक्सटेंशन</a><a class="btn light" href="/#android">Android ऐप</a><a class="btn light" href="/hi/tools/resize-photo-in-kb/">अभी फ़ोटो ठीक करें</a></p>' + trustHtml('hi') + '</div><div class="ph-vis">' + photoImg(HOME_HI_PHOTO, 'hi', true) + fixArt(TOOL_ART['resize-photo-in-kb'], 'hi') + '</div></section>' +
    '<section><h2>' + esc(t.tools) + '</h2>' + toolCards('hi', null, true) + '</section>' + autoHtml('hi') +
    '<section><h2>कैसे काम करता है</h2><ol class="steps"><li><span class="st-ic">' + icon('upload', 22) + '</span><h3>फ़ॉर्म में फ़ाइल चुनें</h3><p>कंप्यूटर पर Chrome एक्सटेंशन, फ़ोन पर Uplozo ऐप।</p></li><li><span class="st-ic">' + icon('bolt', 22) + '</span><h3>Uplozo ठीक करता है</h3><p>फ़ॉर्म की सीमाएँ पढ़कर फ़ाइल को उनके हिसाब से बना देता है।</p></li><li><span class="st-ic">' + icon('check', 22) + '</span><h3>जाँचें और जमा करें</h3><p>प्रीव्यू देखें; मूल फ़ाइल हमेशा वापस ले सकते हैं।</p></li></ol></section>' +
    faqHtml('hi', HI_FAQ);
  write('/hi/', page({ lang: 'hi', path: '/hi/', title: 'Uplozo: फ़ॉर्म के लिए फ़ोटो KB में, हस्ताक्षर, PDF ठीक करें', description: 'मुफ़्त Chrome एक्सटेंशन और Android ऐप: फ़ाइल को फ़ॉर्म के हिसाब से ठीक करें — KB में साइज़, पिक्सेल, फ़ॉर्मेट, पेज, लॉक PDF। फ़ाइल डिवाइस पर रहती है।', alt: { en: '/', hi: '/hi/' }, body, ld: [{ '@context': 'https://schema.org', '@graph': [
    { '@type': 'Organization', '@id': ORIGIN + '/#org', name: 'Uplozo', alternateName: 'Uplozo by Globlly', parentOrganization: GLOBLLY, url: ORIGIN + '/', logo: ORIGIN + '/icon.png', email: 'uplozo@globlly.com', sameAs: SAME_AS },
    { '@type': 'WebSite', name: 'Uplozo', alternateName: ['Uplozo by Globlly', 'uplozo.globlly.com'], url: ORIGIN + '/hi/', inLanguage: 'hi', publisher: { '@id': ORIGIN + '/#org' } },
    { '@type': 'SoftwareApplication', name: 'Uplozo for Chrome', inLanguage: 'hi', applicationCategory: 'BrowserApplication', operatingSystem: 'Chrome (Windows, Mac, Linux, ChromeOS)', description: 'ऑनलाइन फ़ॉर्म की माँग के हिसाब से फ़ाइल ठीक करता है: KB में साइज़, पिक्सेल, फ़ॉर्मेट, पेज, लॉक PDF। आपके कंप्यूटर पर ही चलता है।', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' }, publisher: { '@id': ORIGIN + '/#org' } },
    { '@type': 'SoftwareApplication', name: 'Uplozo for Android', inLanguage: 'hi', applicationCategory: 'UtilitiesApplication', operatingSystem: 'Android 7.0 and later', description: 'फ़ोन पर फ़ॉर्म के लिए फ़ोटो, हस्ताक्षर और PDF ठीक करता है। फ़ाइलें फ़ोन पर ही रहती हैं।', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' }, publisher: { '@id': ORIGIN + '/#org' } },
  ] }, faqLd('hi', HI_FAQ)], crumbs: [] }), { en: '/', hi: '/hi/' });
}

// ---- sitemap -----------------------------------------------------------------------------------------------------------
const lastmod = (p) => gitDate(join('site', p, 'index.html'));
const examOf = (path) => EXAMS.find((e) => path.endsWith('/exams/' + e.slug + '/'));
const pageMod = (path) => { const e = examOf(path);
  if (e) return maxDate(e.checked, gitDate('site/content/exams.mjs', ...TEMPLATE));
  if (path.includes('/tools/')) return gitDate('site/content/tools.mjs', 'site/content/photos.mjs', ...TEMPLATE);
  return gitDate('site/content', ...TEMPLATE); };
const urls = [
  { path: '/', alt: { en: '/', hi: '/hi/' }, mod: lastmod('/') },
  { path: '/privacy/', mod: lastmod('/privacy/') },
  { path: '/try/', mod: lastmod('/try/') },
  ...pages.map((p) => ({ ...p, mod: pageMod(p.path) })),
];
writeFileSync(OUT + '/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
  urls.map((u) => '  <url><loc>' + ORIGIN + u.path + '</loc><lastmod>' + u.mod + '</lastmod>' + (u.alt ? Object.entries(u.alt).map(([l, p]) => '<xhtml:link rel="alternate" hreflang="' + l + '" href="' + ORIGIN + p + '"/>').join('') + '<xhtml:link rel="alternate" hreflang="x-default" href="' + ORIGIN + u.alt.en + '"/>' : '') + '</url>').join('\n') + '\n</urlset>\n');
// ---- llms.txt: a short plain-text map of the site for AI assistants (llmstxt.org) -------------------------------------
writeFileSync(OUT + '/llms.txt', '# Uplozo\n\n> Uplozo fixes photos, signatures and PDFs to the exact size, pixels and format an online form asks for (Indian exam, job and government forms). It is free, made by Globlly in India, and every file is changed on the user\'s own device: nothing is uploaded to Uplozo.\n\n' +
  'Products: a Chrome extension that fixes a file the moment it is chosen on any form, an Android app, and the free browser tools below. Contact: uplozo@globlly.com\n\nSocial: ' + SOCIAL.map(([n, u]) => n + ' ' + u).join(' · ') + '\n\n' +
  '## Free tools\n\n' + TOOLS.map((x) => '- [' + x.en.h1 + '](' + ORIGIN + toolUrl('en', x.slug) + '): ' + x.en.description + ' Hindi: ' + ORIGIN + toolUrl('hi', x.slug)).join('\n') + '\n\n' +
  '## Exam upload guides\n\n' + EXAMS.map((e) => '- [' + e.title + '](' + ORIGIN + '/exams/' + e.slug + '/): ' + e.description + ' Last checked ' + e.checked + '. Hindi: ' + ORIGIN + '/hi/exams/' + e.slug + '/').join('\n') + '\n\n' +
  '## About\n\n- [About Uplozo and how exam limits are checked](' + ORIGIN + '/about/)\n- [Privacy policy](' + ORIGIN + '/privacy/)\n- [Hindi home page](' + ORIGIN + '/hi/)\n');
// ---- share images: what WhatsApp, Telegram and others show when a page is shared ----------------------------------------
if (OG_OK) {
  mkdirSync(OUT + '/og', { recursive: true });
  const css = readFileSync('site/assets/site.css', 'utf8');
  const pg = await ogBrowser.newPage({ viewport: { width: 1200, height: 630 } });
  await pg.route('**/*', (r) => (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(r.request().url()) || r.request().url().startsWith('data:') || r.request().url() === 'about:blank' ? r.continue() : r.abort()));
  for (const [path, o] of Object.entries(ogFor)) {
    // Photo on the right (from site/content/photos/), the picture of the fix or the size diagram on top of it,
    // the page's title and limits on the left, and the Uplozo logo.
    const photo = o.photo ? 'data:image/webp;base64,' + readFileSync('site/content/photos/' + o.photo + '.webp').toString('base64') : '';
    const over = o.art ? '<div class="ov ov-art">' + o.art + '</div>' : '<div class="ov ov-spec">' + o.spec + '<div class="ov-badge">' + o.badge + '</div></div>';
    const html = '<!doctype html><html lang="' + o.lang + '"><head><meta charset="utf-8"><link rel="stylesheet" href="' + (o.lang === 'hi' ? FONTS_URL.replace('&display', '&family=Noto+Sans+Devanagari:wght@400;600;700;800&display') : FONTS_URL) + '"><style>' + css + `
      *{animation:none!important}
      html,body{margin:0;width:1200px;height:630px;overflow:hidden}
      body{background:radial-gradient(700px 420px at 0% 100%,#FFF3E0 0,transparent 60%),#FBFCFC;font-family:var(--sans)}
      .l{position:absolute;left:60px;top:0;bottom:0;width:560px;display:flex;flex-direction:column;justify-content:center}
      .l h1{font-size:${o.title.length > 40 ? 48 : 56}px;line-height:1.08;margin:0 0 20px;letter-spacing:-.025em}
      .l p{white-space:pre-line;font-size:23px;line-height:1.5;color:var(--ink-2);margin:0}
      .free{position:absolute;left:60px;top:46px;display:inline-flex;gap:8px;align-items:center;background:var(--ink);color:#fff;border-radius:99px;padding:8px 18px;font-weight:700;font-size:19px}
      .brand{position:absolute;left:60px;bottom:42px;display:flex;align-items:center;gap:14px;font-weight:800;font-size:28px}
      .brand svg{width:44px;height:44px}.brand span{font-weight:600;font-size:21px;color:var(--muted);margin-left:6px}
      .r{position:absolute;right:0;top:0;width:520px;height:630px;overflow:hidden}
      .r img{width:100%;height:100%;object-fit:cover}
      .r::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#FBFCFC 0,rgba(251,252,252,0) 28%),linear-gradient(0deg,rgba(6,47,43,.35),transparent 45%)}
      .ov{position:absolute;z-index:2}
      .ov-art{right:36px;bottom:40px;width:430px}.ov-art .fixart{box-shadow:0 30px 60px -20px rgba(0,0,0,.45)}
      .ov-spec{right:40px;bottom:44px}.ov-spec .specart{width:330px!important;height:auto!important;border-radius:16px;box-shadow:0 30px 60px -20px rgba(0,0,0,.45)}
      .ov-badge{position:absolute;left:-34px;top:-38px}.ov-badge .exbadge{filter:drop-shadow(0 10px 20px rgba(0,0,0,.25))}
      .noph .r{background:radial-gradient(500px 400px at 60% 40%,#E6F3F0,transparent 70%)}
    </style></head><body class="` + (photo ? '' : 'noph') + '"><div class="r">' + (photo ? '<img src="' + photo + '" alt="">' : '') + '</div>' + over +
      '<div class="l"><h1>' + esc(o.title) + '</h1><p>' + esc(o.sub) + '</p></div><div class="free">' + (o.lang === 'hi' ? 'मुफ़्त · फ़ाइल आपके डिवाइस पर' : 'Free · files stay on your device') + '</div><div class="brand">' + LOGO + 'Uplozo<span>uplozo.globlly.com</span></div></body></html>';
    await pg.setContent(html, { waitUntil: 'load' });
    await pg.evaluate(() => document.fonts.ready).catch(() => {});
    await pg.screenshot({ path: OUT + o.file, type: 'png' });
  }
  console.log('share images: ' + Object.keys(ogFor).length);
}
if (ogBrowser) await ogBrowser.close();
// every page links its CSS and JS by content (?v=<hash>), so a deploy never pairs new pages with a stylesheet the
// browser or Cloudflare cached from the previous one (they are cached for a day)
console.log('versioned ' + versionAssets(OUT) + ' CSS/JS links');
console.log('built ' + OUT + '/: ' + urls.length + ' pages in the sitemap');
