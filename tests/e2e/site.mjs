// Tests the built website (dist-site/, from node scripts/build-site.mjs): every page's SEO basics, the links between
// pages, and the free tools fixing real files in Chromium. The Deploy site workflow runs this before going live.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { PDFDocument } from 'pdf-lib';

const ROOT = 'dist-site', FIX = 'tests/fixtures', ORIGIN = 'https://uplozo.globlly.com';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.xml': 'application/xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.txt': 'text/plain' };
const fileFor = (path) => { let f = join(ROOT, decodeURIComponent(path.split('?')[0])); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); return existsSync(f) ? f : null; };
const server = createServer((q, s) => { const f = fileFor(q.url); if (!f) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); s.end(readFileSync(f)); }).listen(8137);
const BASE = 'http://localhost:8137';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok  ' + m); } else { fail++; console.log('  FAIL ' + m); } };
const browser = await chromium.launch();

console.log('Every page in the sitemap: SEO basics');
const sitemap = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(ORIGIN, ''));
ok(urls.length >= 25, 'sitemap lists ' + urls.length + ' pages');
const titles = new Set(), problems = [];
const ctx0 = await browser.newContext();
const pg0 = await ctx0.newPage();
await pg0.route('https://fonts.googleapis.com/**', (r) => r.abort());
for (const u of urls) {
  if (!fileFor(u)) { problems.push(u + ': no page'); continue; }
  await pg0.goto(BASE + u, { waitUntil: 'domcontentloaded' });
  const d = await pg0.evaluate(() => ({
    title: document.title, desc: (document.querySelector('meta[name="description"]') || {}).content || '', h1: document.querySelectorAll('h1').length,
    canonical: (document.querySelector('link[rel="canonical"]') || {}).href || '', lang: document.documentElement.lang,
    alts: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => [l.hreflang, l.getAttribute('href')]),
    ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent),
    links: [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href').split('#')[0]).filter(Boolean),
  }));
  const tl = [...d.title].length, dl = [...d.desc].length;
  if (tl < 20 || tl > 100) problems.push(u + ': title length ' + tl);
  if (dl < 70 || dl > 230) problems.push(u + ': description length ' + dl);
  if (d.h1 !== 1) problems.push(u + ': ' + d.h1 + ' h1');
  if (d.canonical.replace(/\/$/, '') !== (ORIGIN + u).replace(/\/$/, '')) problems.push(u + ': canonical ' + d.canonical);
  if (titles.has(d.title)) problems.push(u + ': duplicate title'); titles.add(d.title);
  for (const j of d.ld) { try { JSON.parse(j); } catch { problems.push(u + ': bad JSON-LD'); } }
  for (const [l, href] of d.alts) {
    const p = href.replace(ORIGIN, '');
    if (!fileFor(p)) problems.push(u + ': hreflang ' + l + ' to missing ' + p);
  }
  if (d.alts.length && !d.alts.some(([l, href]) => href.replace(ORIGIN, '') === u)) problems.push(u + ': hreflang set does not include itself');
  for (const l of new Set(d.links)) if (!/^\/(privacy|media)/.test(l) && !fileFor(l)) problems.push(u + ': broken link ' + l);
}
await ctx0.close();
ok(!problems.length, 'titles, descriptions, one h1, canonical, hreflang, JSON-LD and internal links ' + problems.slice(0, 12).join(' | '));
ok(readFileSync(join(ROOT, 'robots.txt'), 'utf8').includes('Sitemap: https://uplozo.globlly.com/sitemap.xml'), 'robots.txt points to the sitemap');
ok(!readFileSync(join(ROOT, 'try/index.html'), 'utf8').includes('noindex'), 'the file check page can be indexed');

async function open(path) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await page.goto(BASE + path);
  await page.waitForSelector('#uz-file', { state: 'attached' });
  return { page, ctx, errors };
}
const result = async (page) => {
  await page.waitForSelector('#uz-dl, .uz-err', { timeout: 120000 });
  if (await page.$('.uz-err')) return { error: await page.textContent('.uz-err') };
  return page.evaluate(async () => {
    const a = document.querySelector('#uz-dl');
    const b = new Uint8Array(await (await fetch(a.href)).arrayBuffer());
    let w = 0, h = 0;
    if (b[0] === 0xff || b[0] === 0x89) { const bm = await createImageBitmap(new Blob([b])); w = bm.width; h = bm.height; }
    return { size: b.length, name: a.download, w, h, head: String.fromCharCode(...b.slice(0, 5)), b64: b[0] === 0x25 ? btoa(Array.from(b, (c) => String.fromCharCode(c)).join('')) : '' };
  });
};
const pdfPages = async (b64) => (await PDFDocument.load(Buffer.from(b64, 'base64'), { ignoreEncryption: true })).getPageCount();

console.log('Resize photo in KB');
{
  const { page, ctx, errors } = await open('/tools/resize-photo-in-kb/');
  await page.setInputFiles('#uz-file', join(FIX, 'big-photo.jpg'));
  await page.waitForSelector('.uz-files li');
  ok(await page.isChecked('input[value="p1"]'), 'first preset (20–50 KB, 200 × 230) chosen');
  await page.click('#uz-go');
  const r = await result(page);
  ok(r.size >= 20 * 1024 && r.size <= 50 * 1024 && r.w === 200 && r.h === 230, '20–50 KB at 200 × 230 (' + Math.round(r.size / 1024) + ' KB, ' + r.w + '×' + r.h + ')');
  ok(r.name === 'big-photo-fixed.jpg', 'download keeps the file name');
  await page.click('#uz-again');
  await page.setInputFiles('#uz-file', join(FIX, 'panorama.png'));
  await page.check('input[value="own"]', { force: true });
  await page.fill('[data-o="max"]', '80');
  await page.click('#uz-go');
  const r2 = await result(page);
  ok(r2.size > 0 && r2.size <= 80 * 1024 && /\.jpg$/.test(r2.name), 'own limit: PNG to JPG under 80 KB (' + Math.round(r2.size / 1024) + ' KB)');
  ok(!errors.length, 'no page errors ' + errors.join(' | '));
  await ctx.close();
}

console.log('HEIC photo');
{
  const { page, ctx } = await open('/tools/resize-photo-in-kb/');
  await page.setInputFiles('#uz-file', join(FIX, 'IMG_2041.HEIC'));
  await page.check('input[value="p3"]', { force: true });
  await page.click('#uz-go');
  const r = await result(page);
  ok(r.size > 0 && r.size <= 100 * 1024 && r.head.charCodeAt(0) === 0xff, 'HEIC to JPG under 100 KB (' + Math.round(r.size / 1024) + ' KB)');
  await ctx.close();
}

console.log('Signature');
{
  const { page, ctx } = await open('/tools/signature-resize/');
  await page.setInputFiles('#uz-file', join(FIX, 'signature-photo.jpg'));
  await page.click('#uz-go');
  const r = await result(page);
  ok(r.size >= 10 * 1024 && r.size <= 20 * 1024 && r.w === 140 && r.h === 60, '10–20 KB at 140 × 60 (' + Math.round(r.size / 1024) + ' KB)');
  await ctx.close();
}

console.log('Compress PDF, keeping chosen pages');
{
  const { page, ctx } = await open('/tools/compress-pdf/');
  await page.setInputFiles('#uz-file', join(FIX, 'scan-12-pages.pdf'));
  await page.check('input[value="own"]', { force: true });
  await page.fill('[data-o="max"]', '400'); await page.fill('[data-o="pages"]', '2');
  await page.click('#uz-go');
  await page.waitForSelector('dialog.uz-dialog .uz-pages', { timeout: 60000 });
  ok((await page.$$('dialog .uz-pages input')).length === 12, 'asks which pages to keep, with all 12');
  await page.click('dialog .uz-btn');
  const r = await result(page);
  ok(r.head === '%PDF-' && r.size <= 400 * 1024 && (await pdfPages(r.b64)) === 2, 'PDF under 400 KB with 2 pages (' + Math.round(r.size / 1024) + ' KB)');
  await ctx.close();
}

console.log('Unlock e-Aadhaar');
{
  const { page, ctx } = await open('/tools/unlock-aadhaar-pdf/');
  await page.setInputFiles('#uz-file', join(FIX, 'e-aadhaar-locked.pdf'));
  await page.click('#uz-go');
  await page.waitForSelector('#uz-pw');
  await page.fill('#uz-pw', 'WRONG1999'); await page.click('dialog .uz-btn');
  await page.waitForSelector('dialog .uz-err');
  ok(true, 'a wrong password is explained');
  await page.fill('#uz-pw', 'ASHA1999'); await page.click('dialog .uz-btn');
  const r = await result(page);
  ok(r.head === '%PDF-' && !Buffer.from(r.b64, 'base64').toString('latin1').includes('/Encrypt'), 'downloads an unlocked PDF');
  await ctx.close();
}

console.log('Merge and JPG to PDF');
{
  const { page, ctx } = await open('/tools/merge-pdf/');
  await page.setInputFiles('#uz-file', [join(FIX, 'marks-10th.pdf'), join(FIX, 'marks-12th.pdf')]);
  await page.setInputFiles('#uz-file', join(FIX, 'medium-photo.jpg'));
  ok((await page.$$('.uz-files li')).length === 3, 'files are added, not replaced');
  await page.click('#uz-go');
  const r = await result(page);
  ok(r.head === '%PDF-' && (await pdfPages(r.b64)) >= 4 && r.size <= 500 * 1024, 'one PDF with every page, under 500 KB (' + (await pdfPages(r.b64)) + ' pages)');
  await ctx.close();
}

console.log('Word to PDF');
{
  const { page, ctx, errors } = await open('/tools/word-to-pdf/');
  await page.setInputFiles('#uz-file', join(FIX, 'resume-text.docx'));
  await page.click('#uz-go');
  const r = await result(page);
  ok(r.head === '%PDF-', 'Word file became a PDF');
  ok(!errors.length, 'no page errors ' + errors.join(' | '));
  await ctx.close();
}

console.log('Exam guide with the tool built in');
{
  const { page, ctx } = await open('/exams/ibps-po/');
  ok((await page.$$('table tbody tr')).length === 4, 'table of the four uploads');
  ok((await page.$$('.uz-chip')).length === 5, 'one choice per upload, plus own limits');
  ok((await page.$$('.spec .specart')).length === 4, 'a size picture for each upload');
  ok(await page.$eval('.meta-chips', (el) => el.textContent.includes('Forms usually open')), 'shows when forms usually open');
  await page.setInputFiles('#uz-file', join(FIX, 'signature-photo.jpg'));
  await page.check('input[value="sign"]', { force: true });
  await page.click('#uz-go');
  const r = await result(page);
  ok(r.w === 140 && r.h === 60 && r.size <= 20 * 1024, 'signature fixed to the exam\'s limits');
  ok((await page.textContent('.caution')).includes('official'), 'tells people to confirm in the official notice');
  await ctx.close();
}

console.log('Hindi pages');
{
  const { page, ctx } = await open('/hi/tools/resize-photo-in-kb/');
  ok((await page.getAttribute('html', 'lang')) === 'hi' && (await page.textContent('h1')).includes('फ़ोटो'), 'Hindi page and heading');
  ok((await page.textContent('.uz-drop')).includes('फ़ाइल चुनें'), 'the tool speaks Hindi');
  await ctx.close();
}

console.log('Pictures and share images');
{
  const pngSize = (f) => { const b = readFileSync(f); return b.length > 24 && b.toString('ascii', 1, 4) === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; };
  const bad = [];
  for (const u of urls.filter((x) => /^\/(hi\/)?(tools|exams)\/[^/]+\/$/.test(x))) {
    const html = readFileSync(fileFor(u), 'utf8');
    const og = (html.match(/property="og:image" content="([^"]+)"/) || [])[1] || '';
    const f = og.replace(ORIGIN, '');
    if (f.startsWith('/og/')) { const sz = existsSync(join(ROOT, f)) && pngSize(join(ROOT, f)); if (!sz || sz[0] !== 1200 || sz[1] !== 630) bad.push(u + ' → ' + f); }
    if (!/class="(fixart|specart)/.test(html) && !/class="phero exam/.test(html)) bad.push(u + ': no artwork');
    for (const m of html.matchAll(/<img\b[^>]*>/g)) {
      const src = (m[0].match(/src="(\/[^"]+)"/) || [])[1];
      if (src && !fileFor(src)) bad.push(u + ': missing image ' + src);
      if (!/\salt="[^"]+"/.test(m[0]) && !/aria-hidden/.test(m[0])) bad.push(u + ': image without alt text');
      if (!/\swidth="\d+"/.test(m[0]) || !/\sheight="\d+"/.test(m[0])) bad.push(u + ': image without width/height (page would jump)');
    }
  }
  ok(!bad.length, 'tool and exam pages: own 1200 × 630 share image, artwork, photos with alt text and sizes ' + bad.slice(0, 5).join(' | '));
}

console.log('Accessibility (axe) and phone width');
for (const p of ['/tools/compress-pdf/', '/exams/neet-ug/', '/exams/ibps-po/', '/exams/', '/hi/', '/hi/tools/signature-resize/', '/tools/']) {
  const { page, ctx } = await open(p).catch(async () => { const c = await browser.newContext({ viewport: { width: 390, height: 860 } }); const pg = await c.newPage(); await pg.goto(BASE + p); return { page: pg, ctx: c }; });
  await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => x.id + ':' + x.nodes.length));
  ok(!v.length, p + ': no WCAG A/AA violations ' + v.join(', '));
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), p + ': no sideways scrolling at 390 px');
  await ctx.close();
}

await browser.close();
server.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
