// Profile pictures, banners and covers for Uplozo's social accounts, drawn from the site's own artwork.
//   node scripts/social-kit.mjs [out-dir]   (default social-kit/)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { TOOL_ART, fixArt, icon } from './site-art.mjs';

const OUT = process.argv[2] || 'social-kit';
mkdirSync(OUT, { recursive: true });
const css = readFileSync('site/assets/site.css', 'utf8');
const FONT = 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@500;600;700;800&family=Noto+Sans+Devanagari:wght@600;700&display=swap';
const MARK = (fill = '#fff', dot = '#F4A93B') => '<svg viewBox="0 0 40 40"><path d="M11.5 22v6.5h17V22" stroke="' + fill + '" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="' + fill + '" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="' + dot + '"/></svg>';
const LOGO = '<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="11" fill="#0B6E63"/><path d="M11.5 22v6.5h17V22" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="#F4A93B"/></svg>';
const page = (w, h, body, extra = '') => '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="' + FONT + '"><style>' + css + `
  *{animation:none!important} html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}
  body{font-family:"Plus Jakarta Sans","Noto Sans Devanagari",system-ui,sans-serif;color:#0B1715;background:#FBFCFC;position:relative}
  .bgsoft{position:absolute;inset:0;background:radial-gradient(60% 80% at 85% 20%,#E6F3F0,transparent 70%),radial-gradient(50% 70% at 5% 100%,#FFF3E0,transparent 65%)}
  h1 em{font-family:"Instrument Serif",Georgia,serif;font-style:italic;font-weight:400;color:#0B6E63}
  ` + extra + '</style></head><body>' + body + '</body></html>';

const items = [
  // Profile picture: shown as a circle everywhere, so the mark sits well inside it.
  ['profile-picture-800.png', 800, 800, page(800, 800, '<div style="position:absolute;inset:0;background:radial-gradient(70% 70% at 30% 25%,#13897B,#0B6E63 60%,#085A51)"></div><div style="position:absolute;left:170px;top:170px;width:460px;height:460px">' + MARK() + '</div>')],
  // YouTube banner: everything that matters inside the 1546 × 423 centre that shows on every device.
  ['youtube-banner-2560x1440.png', 2560, 1440, page(2560, 1440, '<div class="bgsoft"></div><div class="safe"><div class="l"><div class="brand">' + LOGO + 'Uplozo</div><h1>Every upload, <em>accepted.</em></h1><p>Photo · signature · PDF fixed to the exact KB and pixels any online form asks for. Free, on your phone.</p></div><div class="r">' + fixArt(TOOL_ART['resize-photo-in-kb'], 'en') + '</div></div><div class="url">uplozo.globlly.com</div>',
    `.safe{position:absolute;left:507px;top:508px;width:1546px;height:423px;display:grid;grid-template-columns:1fr 520px;gap:40px;align-items:center}
     .brand{display:flex;align-items:center;gap:14px;font-weight:800;font-size:40px}.brand svg{width:56px;height:56px}
     h1{font-size:76px;line-height:1.02;margin:14px 0 12px;letter-spacing:-.03em}.l p{font-size:28px;color:#263532;margin:0;max-width:900px}
     .r .fixart{transform:scale(1.12);transform-origin:right center}
     .url{position:absolute;right:540px;top:950px;font-weight:700;font-size:26px;color:#0B6E63}`)],
  // Facebook cover: 1640 × 624; phones crop the sides, so the text stays in the middle.
  ['facebook-cover-1640x624.png', 1640, 624, page(1640, 624, '<div class="bgsoft"></div><div class="mid"><div class="l"><h1>Every upload, <em>accepted.</em></h1><p>Photo, signature and PDF fixed for any online form, free.</p><span class="u">uplozo.globlly.com</span></div><div class="r">' + fixArt(TOOL_ART['compress-pdf'], 'en') + '</div></div>',
    `.mid{position:absolute;left:250px;right:250px;top:0;bottom:0;display:grid;grid-template-columns:1fr 470px;gap:36px;align-items:center}
     h1{font-size:64px;line-height:1.02;margin:0 0 12px;letter-spacing:-.03em}.l p{font-size:26px;color:#263532;margin:0 0 18px}
     .u{display:inline-block;font-weight:700;font-size:22px;color:#0B6E63;background:#E6F3F0;border-radius:12px;padding:8px 14px}`)],
];
// Logo files: the app icon (rounded square) and the horizontal logo with the name, on a transparent background.
items.push(['logo-icon-1024.png', 1024, 1024, page(1024, 1024, '<div style="position:absolute;inset:0">' + LOGO + '</div>', 'body{background:transparent!important} svg{width:1024px;height:1024px;display:block}'), true]);
items.push(['logo-horizontal-1600x480.png', 1600, 480, page(1600, 480, '<div class="lh">' + LOGO + '<span>Uplozo</span></div>', 'body{background:transparent!important} .lh{display:flex;align-items:center;gap:56px;height:480px;padding:0 60px} .lh svg{width:360px;height:360px} .lh span{font-weight:800;font-size:250px;letter-spacing:-.03em;color:#0B1715}'), true]);
items.push(['logo-horizontal-white-1600x480.png', 1600, 480, page(1600, 480, '<div class="lh">' + LOGO + '<span>Uplozo</span></div>', 'body{background:transparent!important} .lh{display:flex;align-items:center;gap:56px;height:480px;padding:0 60px} .lh svg{width:360px;height:360px} .lh span{font-weight:800;font-size:250px;letter-spacing:-.03em;color:#fff}'), true]);
// Instagram highlight covers: an icon on teal, read in a small circle.
for (const [name, ic, label] of [['photo', 'photo', 'Photo'], ['signature', 'signature', 'Signature'], ['pdf', 'pdf', 'PDF'], ['exams', 'list', 'Exams']]) {
  items.push(['instagram-highlight-' + name + '.png', 1080, 1920, page(1080, 1920, '<div style="position:absolute;inset:0;background:#0B6E63"></div><div class="c">' + icon(ic, 420) + '<b>' + label + '</b></div>',
    '.c{position:absolute;left:0;right:0;top:620px;display:flex;flex-direction:column;align-items:center;gap:30px;color:#fff}.c .ic{stroke-width:1.4}.c b{font-size:72px;letter-spacing:-.01em}')]);
}

const browser = await chromium.launch();
for (const [name, w, h, html, clear] of items) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready).catch(() => {});
  await p.screenshot({ path: join(OUT, name), type: 'png', omitBackground: !!clear });
  await p.close();
  console.log(name);
}
await browser.close();
// The logo as SVG, for anything that scales (print, stickers, other designs).
writeFileSync(join(OUT, 'logo-icon.svg'), '<svg xmlns="http://www.w3.org/2000/svg" ' + LOGO.slice(5) + '\n');
console.log('logo-icon.svg');
