// Renders the week's Instagram carousel (carousel.json, written by the Monday run with /ig-carousel) as 1080 × 1350
// PNG slides in Uplozo's style: a cover with the page's own picture, numbered slides, a recap and the ask, the handle
// on every slide. Adds it to out-dir/manifest.json for the posting task.
//   node scripts/seo/carousel.mjs carousel.json out-dir
// carousel.json: one carousel or an array of up to 3, each { "page": "/exams/ibps-po/", "slides": [{ "head": "...", "body": "..." }], "caption": "...", "alt": "..." }
// (first slide = cover, last = the ask; 6 to 10 slides)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { visualFor } from './shorts.mjs';
import { EXAMS } from '../../site/content/exams.mjs';
import { examBadge, specArt } from '../site-art.mjs';

const [input = 'carousel.json', OUT = 'out-shorts'] = process.argv.slice(2);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LOGO = '<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="11" fill="#0B6E63"/><path d="M11.5 22v6.5h17V22" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="#F4A93B"/></svg>';

export function checkCarousel(c) {
  const p = [];
  if (!c || !Array.isArray(c.slides)) return ['no slides'];
  if (c.slides.length < 5 || c.slides.length > 10) p.push('needs 5 to 10 slides, has ' + c.slides.length);
  c.slides.forEach((s, i) => {
    if (!s.head) p.push('slide ' + (i + 1) + ' has no headline');
    if (String(s.body || '').split(/\s+/).filter(Boolean).length > 30) p.push('slide ' + (i + 1) + ' has more than 30 words');
  });
  if (c.slides[0] && String(c.slides[0].head).split(/\s+/).length > 7) p.push('cover headline over 7 words');
  if (!visualFor(c.page)) p.push('page is not a tool or exam page: ' + c.page);
  return p;
}

function slideHtml(c, i, v, css) {
  const s = c.slides[i], n = c.slides.length, cover = i === 0, last = i === n - 1;
  const photo = cover && v.photo && existsSync('site/content/photos/' + v.photo + '.webp') ? 'data:image/webp;base64,' + readFileSync('site/content/photos/' + v.photo + '.webp').toString('base64') : '';
  const ex = EXAMS.find((e) => c.page === '/exams/' + e.slug + '/');
  const coverArt = ex ? '<div class="excov">' + examBadge(ex, 120) + specArt(ex.docs[0]) + '</div>' : v.card;
  const body = String(s.body || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const list = body.length > 1 && body.every((l) => /^[-•\d]/.test(l));
  return '<!doctype html><html lang="' + v.lang + '"><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@500;700;800&family=Noto+Sans+Devanagari:wght@500;700;800&display=swap"><style>' + css + `
  *{animation:none!important} html,body{margin:0;width:1080px;height:1350px;overflow:hidden}
  body{font-family:"Plus Jakarta Sans","Noto Sans Devanagari",system-ui,sans-serif;color:#0B1715;background:${cover || last ? '#0B1715' : '#FBFCFC'};position:relative}
  .soft{position:absolute;inset:0;background:radial-gradient(700px 600px at 95% 5%,#E6F3F0,transparent 65%),radial-gradient(600px 500px at 0% 100%,#FFF3E0,transparent 60%)}
  .num{position:absolute;right:120px;top:120px;font-weight:700;font-size:30px;color:${cover || last ? '#9FB3AE' : '#5B6B68'}}
  .handle{position:absolute;left:120px;bottom:96px;display:flex;align-items:center;gap:14px;font-weight:700;font-size:30px;color:${cover || last ? '#D7E2DF' : '#263532'}}
  .handle svg{width:48px;height:48px}
  .wrap{position:absolute;left:120px;right:120px;top:230px;bottom:220px;display:flex;flex-direction:column;justify-content:center;gap:34px}
  h1{margin:0;font-size:${cover ? 96 : 84}px;line-height:1.04;letter-spacing:-.03em;color:${cover || last ? '#fff' : '#0B1715'}}
  h1 em{font-family:"Instrument Serif",Georgia,serif;font-style:italic;font-weight:400;color:#4FC3B0}
  p{margin:0;font-size:46px;line-height:1.35;color:${cover || last ? '#D7E2DF' : '#263532'}}
  ul{margin:0;padding:0;list-style:none;display:grid;gap:22px}
  li{font-size:42px;line-height:1.3;padding:22px 26px;background:#fff;border:2px solid #E4EBE9;border-radius:24px}
  .ph{position:absolute;right:0;top:0;width:520px;height:1350px;opacity:.55}
  .ph img{width:100%;height:100%;object-fit:cover}
  .ph::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#0B1715 0,rgba(11,23,21,.2) 60%)}
  .card{position:absolute;right:90px;bottom:200px;width:442px;transform:scale(1.35);transform-origin:right bottom}
.card.ex{width:420px;transform:none}.excov{background:#fff;border-radius:36px;padding:30px;display:flex;flex-direction:column;align-items:center;gap:20px;box-shadow:0 40px 80px -30px rgba(0,0,0,.6)}.excov .specart{width:360px!important;height:auto!important}
  .big{position:absolute;right:90px;bottom:150px;font:italic 400 420px/1 "Instrument Serif",Georgia,serif;color:rgba(11,110,99,.07)}
  .ask{display:inline-block;align-self:flex-start;background:#F4A93B;color:#0B1715;font-weight:800;font-size:40px;border-radius:20px;padding:20px 30px}
  .url{font-weight:700;font-size:36px;color:#4FC3B0}
  </style></head><body>` + (cover || last ? '' : '<div class="soft"></div>') +
    (photo ? '<div class="ph"><img src="' + photo + '" alt=""></div>' : '') +
    (cover && coverArt ? '<div class="card' + (ex ? ' ex' : '') + '">' + coverArt + '</div>' : '') +
    (cover || last ? '' : '<div class="big">' + (i + 1) + '</div>') + '<div class="num">' + (i + 1) + '/' + n + '</div><div class="wrap"' + (cover ? ' style="right:440px;justify-content:flex-start;top:250px"' : '') + '><h1>' + esc(s.head).replace(/\*(.+?)\*/g, '<em>$1</em>') + '</h1>' +
    (list ? '<ul>' + body.map((l) => '<li>' + esc(l.replace(/^[-•]\s*/, '')) + '</li>').join('') + '</ul>' : body.map((l) => '<p>' + esc(l) + '</p>').join('')) +
    (last ? '<span class="ask">' + (v.lang === 'hi' ? 'सेव करें · शेयर करें' : 'Save it · send it to a friend filling the form') + '</span><span class="url">' + esc(v.url.replace('https://', '')) + '</span>' : '') +
    '</div><div class="handle">' + LOGO + '@uplozo</div></body></html>';
}

async function main() {
  const raw = JSON.parse(readFileSync(input, 'utf8'));
  const list = (Array.isArray(raw) ? raw : [raw]).slice(0, 3);
  mkdirSync(OUT, { recursive: true });
  const css = readFileSync('site/assets/site.css', 'utf8');
  const browser = await chromium.launch();
  const done = [];
  for (const [k, c] of list.entries()) {
    const problems = checkCarousel(c);
    if (problems.length) { console.log('carousel ' + (k + 1) + ' skipped: ' + problems.join('; ')); continue; }
    const v = visualFor(c.page), files = [], n = done.length + 1;
    for (let i = 0; i < c.slides.length; i++) {
      const p = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
      await p.setContent(slideHtml(c, i, v, css), { waitUntil: 'load' });
      await p.evaluate(() => document.fonts.ready).catch(() => {});
      const f = 'carousel-' + n + '-' + String(i + 1).padStart(2, '0') + '.png';
      await p.screenshot({ path: join(OUT, f), type: 'png' });
      await p.close();
      files.push(f);
    }
    done.push({ slides: files, caption: c.caption || '', alt: c.alt || c.slides[0].head, page: v.url });
    console.log('carousel ' + n + ': ' + files.length + ' slides');
  }
  await browser.close();
  if (!done.length) process.exit(1);
  const mf = join(OUT, 'manifest.json');
  const m = existsSync(mf) ? JSON.parse(readFileSync(mf, 'utf8')) : { date: new Date().toISOString().slice(0, 10), shorts: [] };
  m.carousels = done;
  writeFileSync(mf, JSON.stringify(m, null, 1));
}
if (import.meta.url === 'file://' + process.argv[1]) await main();
