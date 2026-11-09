// Tests the Android app's screen and converter (assets/www) in Chromium, with a stand-in for the app's
// Java bridge. Run `node scripts/build-android.mjs` first. The phone itself is tested by installing the APK.
import { chromium } from 'playwright';
import { PDFDocument } from 'pdf-lib';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join } from 'node:path';

const WWW = 'android/app/src/main/assets/www';
const FIX = 'tests/fixtures';
const ORIGIN = 'https://appassets.androidplatform.net';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.tflite': 'application/octet-stream' };
const MIME = { '.jpg': 'image/jpeg', '.png': 'image/png', '.pdf': 'application/pdf', '.HEIC': 'image/heic', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok  ' + m); } else { fail++; console.log('  FAIL ' + m); } };

const browser = await chromium.launch();

/** Opens the app screen as the picker (or the app) with these files ready to be "picked". */
async function open({ mode = 'picker', accept = [], picks = [], lang = 'en', width = 390 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, locale: lang === 'hi' ? 'hi-IN' : 'en-IN' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route(ORIGIN + '/**', (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.startsWith('/input/')) {
      const name = decodeURIComponent(u.pathname.slice(7));
      return route.fulfill({ status: 200, body: readFileSync(join(FIX, name)), contentType: 'application/octet-stream' });
    }
    const p = join(WWW, u.pathname.replace('/assets/www/', ''));
    if (!existsSync(p)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, body: readFileSync(p), contentType: TYPES[extname(p)] || 'application/octet-stream' });
  });
  const files = picks.map((n) => ({ id: n, name: n, size: readFileSync(join(FIX, n)).length, mime: MIME[extname(n)] || 'application/octet-stream' }));
  await page.addInitScript(({ mode, accept, files, lang }) => {
    window.__delivered = null; window.__picks = files;
    window.UplozoAndroid = {
      launchInfo: () => JSON.stringify({ mode, lang, sdk: 34, app: '0.1.0-test', accept, multiple: false }),
      pick: (id) => setTimeout(() => window.uz.native('picked', { requestId: id, files: window.__picks }), 10),
      deliver: (names, mimes, b64) => { window.__delivered = { names: JSON.parse(names), mimes: JSON.parse(mimes), b64: JSON.parse(b64) }; },
      deliverOriginals: (ids) => { window.__delivered = { originals: JSON.parse(ids) }; },
      save: (name, mime, b64) => { window.__saved = { name, mime, len: atob(b64).length }; },
      share: () => {}, toast: () => {}, cancel: () => {},
      keep: (name, mime, b64) => { (window.__kept = window.__kept || []).push({ name, mime, len: atob(b64).length }); setTimeout(() => window.uz.native('kept', { ok: true, where: mime.startsWith('image/') ? 'pictures' : 'downloads' }), 20); },
      nativeFix: () => {},
    };
  }, { mode, accept, files, lang });
  await page.goto(ORIGIN + '/assets/www/app.html');
  await page.waitForSelector('#go');
  return { page, ctx, errors };
}
const deliveredBytes = (page) => page.evaluate(() => window.__delivered && window.__delivered.b64 ? atob(window.__delivered.b64[0]).length : -1);
const deliveredHead = (page) => page.evaluate(() => window.__delivered && window.__delivered.b64 ? atob(window.__delivered.b64[0]).slice(0, 5) : '');
async function fixAndUse(page) {
  await page.click('#go');
  await page.waitForSelector('#use, .card.err', { timeout: 90000 });
  if (await page.$('.card.err')) return null;
  await page.click('#use');
  return page.evaluate(() => window.__delivered);
}
async function jpegSize(page) {
  return page.evaluate(async () => { const b = Uint8Array.from(atob(window.__delivered.b64[0]), (c) => c.charCodeAt(0)); const bm = await createImageBitmap(new Blob([b])); return [bm.width, bm.height]; });
}

console.log('Photo preset: JPG 20–50 KB, 200 × 230');
{
  const { page, ctx, errors } = await open({ accept: ['image/*'], picks: ['big-photo.jpg'] });
  ok(!(await page.$('[data-p="pdf"]')), 'a form that takes only images hides the PDF preset');
  await page.click('#pick');
  await page.waitForSelector('.files li');
  ok((await page.textContent('.files')).includes('big-photo.jpg'), 'picked file is listed');
  await page.click('[data-p="photo"]');
  const d = await fixAndUse(page);
  const n = await deliveredBytes(page);
  ok(d && d.mimes[0] === 'image/jpeg', 'delivers a JPEG');
  ok(n >= 20 * 1024 && n <= 50 * 1024, 'size within 20–50 KB (' + Math.round(n / 1024) + ' KB)');
  ok(JSON.stringify(await jpegSize(page)) === '[200,230]', 'exactly 200 × 230');
  ok(!errors.length, 'no page errors ' + errors.join(' | '));
  await ctx.close();
}

console.log('Signature preset with cleanup');
{
  const { page, ctx } = await open({ accept: ['image/jpeg'], picks: ['signature-photo.jpg'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.click('[data-p="sig"]');
  await page.click('#go');
  await page.waitForSelector('#use', { timeout: 60000 });
  ok(/ink|स्याही|Signature|cleaned|Cleaned/i.test(await page.textContent('.done')), 'result says the signature was cleaned');
  await page.click('#use');
  const n = await deliveredBytes(page);
  ok(n >= 10 * 1024 && n <= 20 * 1024, 'size within 10–20 KB (' + Math.round(n / 1024) + ' KB)');
  ok(JSON.stringify(await jpegSize(page)) === '[140,60]', 'exactly 140 × 60');
  await ctx.close();
}

console.log('Pasted instructions win over the preset');
{
  const { page, ctx } = await open({ picks: ['medium-photo.jpg'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.fill('#paste', 'Upload photograph in JPG format, size between 15 KB and 40 KB, dimension 350 x 450 pixels');
  await page.waitForSelector('.parsed b');
  ok((await page.textContent('.parsed')).includes('350 × 450'), 'shows what it understood');
  ok(!(await page.$('[aria-checked="true"]')), 'no preset looks selected while pasted text applies');
  await fixAndUse(page);
  const n = await deliveredBytes(page);
  ok(n >= 15 * 1024 && n <= 40 * 1024, 'size within 15–40 KB (' + Math.round(n / 1024) + ' KB)');
  ok(JSON.stringify(await jpegSize(page)) === '[350,450]', 'exactly 350 × 450');
  await ctx.close();
}

console.log('Custom limits');
{
  const { page, ctx } = await open({ picks: ['panorama.png'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.click('[data-p="custom"]');
  await page.selectOption('[data-c="fmt"]', 'image/jpeg');
  await page.fill('[data-c="max"]', '100');
  await fixAndUse(page);
  const n = await deliveredBytes(page);
  ok(n > 0 && n <= 100 * 1024, 'PNG panorama to JPG under 100 KB (' + Math.round(n / 1024) + ' KB)');
  ok((await deliveredHead(page)).charCodeAt(0) === 0xff, 'is a JPEG');
  await ctx.close();
}

console.log('HEIC photo (loads libheif on demand)');
{
  const { page, ctx, errors } = await open({ picks: ['IMG_2041.HEIC'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.click('[data-p="jpg"]');
  await fixAndUse(page);
  const n = await deliveredBytes(page);
  ok(n > 0 && n <= 200 * 1024, 'HEIC to JPG under 200 KB (' + Math.round(n / 1024) + ' KB)');
  ok(!errors.length, 'no page errors ' + errors.join(' | '));
  await ctx.close();
}

console.log('Locked e-Aadhaar PDF');
{
  const { page, ctx } = await open({ accept: ['application/pdf'], picks: ['e-aadhaar-locked.pdf'] });
  ok(!(await page.$('[data-p="photo"]')), 'a PDF-only form hides picture presets');
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.click('#go');
  await page.waitForSelector('#pw');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'pw'), 'password box has focus');
  await page.fill('#pw', 'WRONG1999'); await page.click('#ok');
  await page.waitForSelector('#pwe', { timeout: 20000 });
  ok(true, 'wrong password is explained');
  await page.fill('#pw', 'ASHA1999'); await page.click('#ok');
  await page.waitForSelector('#use', { timeout: 60000 });
  await page.click('#use');
  const d = await page.evaluate(() => window.__delivered);
  ok(d.mimes[0] === 'application/pdf' && (await deliveredHead(page)) === '%PDF-', 'delivers a PDF');
  const enc = await page.evaluate(() => atob(window.__delivered.b64[0]).includes('/Encrypt'));
  ok(!enc, 'delivered PDF has no password');
  await ctx.close();
}

console.log('Word file into a PDF field');
{
  const { page, ctx, errors } = await open({ accept: ['application/pdf'], picks: ['resume-text.docx'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  ok(await page.$eval('[data-p="pdf"]', (b) => b.getAttribute('aria-checked') === 'true'), 'PDF preset chosen');
  await fixAndUse(page);
  ok((await deliveredHead(page)) === '%PDF-', 'Word became a PDF');
  ok(!errors.length, 'no page errors ' + errors.join(' | '));
  await ctx.close();
}

console.log('Two PDFs into one (merge)');
{
  const { page, ctx } = await open({ accept: ['application/pdf'], picks: ['marks-10th.pdf', 'marks-12th.pdf'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  ok((await page.$$('.files li')).length === 2, 'both files listed');
  await fixAndUse(page);
  const b64 = await page.evaluate(() => window.__delivered.b64[0]);
  const pages = (await PDFDocument.load(Buffer.from(b64, 'base64'))).getPageCount();
  ok(pages >= 2, 'one PDF with both files (' + pages + ' pages)');
  await ctx.close();
}

console.log('App mode: first-run guide, Hindi, keeps a copy, Save');
{
  const { page, ctx } = await open({ mode: 'app', lang: 'hi', picks: ['big-photo.jpg'] });
  await page.waitForSelector('.sheet .steps');
  ok(true, 'first launch shows the guide');
  ok(await page.$('.sheet a[href="https://uplozo.globlly.com/try"]') !== null, 'guide has the practice-form link');
  ok((await page.$$('.sheet svg.ph')).length === 4, 'guide has 4 picture steps');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'gt'), 'guide opens at the top (focus on its heading)');
  await page.click('#gx');
  ok(!(await page.$('.sheet')), 'guide closes');
  ok((await page.textContent('h1')).includes('फ़ाइल'), 'Hindi heading');
  ok(!(await page.$('#orig')), 'no "use original" in app mode');
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.click('[data-p="jpg"]');
  await page.click('#go');
  await page.waitForSelector('#kept b', { timeout: 60000 });
  const kept = await page.evaluate(() => window.__kept);
  ok(kept && kept.length === 1 && kept[0].mime === 'image/jpeg', 'a copy is kept automatically');
  ok((await page.textContent('#kept')).includes('Pictures › Uplozo'), 'says where it was saved and what to do next');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'share'), 'Share is the first button');
  await page.click('#save');
  const s = await page.evaluate(() => window.__saved);
  ok(s && s.len > 0, '"Save somewhere else" hands the file to Android');
  await page.click('#how2'); await page.waitForSelector('.sheet .steps');
  ok(true, 'guide opens from the result');
  await ctx.close();
}

console.log('App mode: guide only the first time; PDF copy goes to Download');
{
  const { page, ctx } = await open({ mode: 'app', picks: ['big-photo.jpg'] });
  await page.click('#gx');
  await page.reload(); await page.waitForSelector('#go');
  ok(!(await page.$('.sheet')), 'guide not shown again');
  ok(await page.$('#how') !== null, '"How to use Uplozo in a form" link on the home screen');
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.click('[data-p="pdf"]');
  await page.click('#go');
  await page.waitForSelector('#kept b, .card.err, .sheet', { timeout: 90000 });
  if (await page.$('.sheet #ok')) { await page.click('.sheet #ok'); await page.waitForSelector('#kept b', { timeout: 90000 }); }
  ok((await page.textContent('#kept')).includes('Download › Uplozo'), 'PDF kept in Download › Uplozo');
  await ctx.close();
}

console.log('Picker: no copy by default; copy first when the setting is on');
{
  const { page, ctx } = await open({ picks: ['big-photo.jpg'] });
  ok(!(await page.$('.sheet')), 'no guide when opened from a form');
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.click('[data-p="photo"]');
  await fixAndUse(page);
  ok(!(await page.evaluate(() => window.__kept)), 'nothing kept by default');
  await page.evaluate(() => { window.__delivered = null; });
  await page.click('#again');
  await page.click('#gear'); await page.check('#kp'); await page.click('#cx');
  await page.click('#pick'); await page.waitForSelector('.files li');
  await fixAndUse(page);
  const k = await page.evaluate(() => window.__kept);
  ok(k && k.length === 1, 'copy kept when the setting is on');
  ok(await page.waitForFunction(() => !!window.__delivered, null, { timeout: 10000 }).then(() => true, () => false), 'and the file still goes to the form');
  await ctx.close();
}

console.log('Use my original');
{
  const { page, ctx } = await open({ picks: ['valid-photo.jpg'] });
  await page.click('#pick'); await page.waitForSelector('#orig');
  await page.click('#orig');
  ok((await page.evaluate(() => window.__delivered)).originals[0] === 'valid-photo.jpg', 'original handed back unchanged');
  await ctx.close();
}

console.log('Accessibility (axe) and small screens');
{
  const { page, ctx } = await open({ picks: ['valid-photo.jpg'], width: 320 });
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((v) => v.id + ':' + v.nodes.length));
  ok(!r.length, 'no WCAG A/AA violations ' + r.join(', '));
  const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  ok(wide, 'no sideways scrolling at 320 px');
  await page.screenshot({ path: 'tests/e2e/android-home.png' });
  await page.click('[data-p="photo"]'); await page.click('#go'); await page.waitForSelector('#use', { timeout: 60000 });
  await page.screenshot({ path: 'tests/e2e/android-done.png' });
  await ctx.close();
}

await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
