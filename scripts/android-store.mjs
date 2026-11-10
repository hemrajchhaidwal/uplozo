// Google Play listing images for the Android app, made from the real app screen (assets/www) in Chromium:
//   android/store/screenshots/*.png  phone screenshots, 1080 × 1920, with a short caption on top
//   android/store/feature-graphic.png  1024 × 500
// Run: node scripts/build-android.mjs && node scripts/android-store.mjs
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync, rmSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const WWW = resolve('android/app/src/main/assets/www'), FIX = resolve('tests/fixtures'), DEMO = resolve('store/demo');
const OUT = resolve('android/store'), SHOTS = join(OUT, 'screenshots');
rmSync(SHOTS, { recursive: true, force: true }); mkdirSync(SHOTS, { recursive: true });
const ORIGIN = 'https://appassets.androidplatform.net';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm' };
const FILES = { 'IMG_4821.jpg': join(DEMO, 'portrait-demo.jpg'), 'e-Aadhaar.pdf': join(FIX, 'e-aadhaar-locked.pdf'), '10th-marksheet.pdf': join(FIX, 'marks-10th.pdf'), '12th-marksheet.pdf': join(FIX, 'marks-12th.pdf') };
const MIME = { '.jpg': 'image/jpeg', '.pdf': 'application/pdf' };
const browser = await chromium.launch();

/** The app screen at phone size (360 × 640 points, 3× = 1080 × 1920 pixels). */
async function app({ mode = 'picker', lang = 'en', accept = [], picks = [], recent = [], dark = false }) {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, colorScheme: dark ? 'dark' : 'light', locale: lang === 'hi' ? 'hi-IN' : 'en-IN' });
  await page.route(ORIGIN + '/**', (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.startsWith('/input/')) return route.fulfill({ body: readFileSync(FILES[decodeURIComponent(u.pathname.slice(7))]) });
    if (u.pathname.startsWith('/recent/')) return route.fulfill({ body: readFileSync(join(DEMO, 'portrait-medium.jpg')) });
    const p = join(WWW, u.pathname.replace('/assets/www/', ''));
    return route.fulfill({ body: readFileSync(p), contentType: TYPES[extname(p)] || 'application/octet-stream' });
  });
  const files = picks.map((n) => ({ id: n, name: n, size: readFileSync(FILES[n]).length, mime: MIME[extname(n)] }));
  await page.addInitScript(({ mode, lang, accept, files, recent }) => {
    localStorage.setItem('uz.guideSeen', 'true');
    window.UplozoAndroid = {
      launchInfo: () => JSON.stringify({ mode, lang, accept, sdk: 34, app: '1.0' }),
      pick: (id) => setTimeout(() => window.uz.native('picked', { requestId: id, files }), 10),
      keep: (n, m) => setTimeout(() => window.uz.native('kept', { ok: true, where: m.startsWith('image/') ? 'pictures' : 'downloads' }), 50),
      recentList: () => JSON.stringify(recent), recentAdd: () => 'x', toast() {}, setClipboardCheck() {}, pageReady() {},
      readScreenshot: (id) => setTimeout(() => window.uz.native('ocrDone', { requestId: id, ok: true, text: 'Instructions for uploading documents\nPhotograph: JPG only, 20 KB to 50 KB, 3.5 cm x 4.5 cm\nSignature: JPG only, 10 KB to 20 KB, 140 x 60 pixels' }), 30),
    };
  }, { mode, lang, accept, files, recent });
  await page.goto(ORIGIN + '/assets/www/app.html');
  await page.waitForSelector('#go, .sheet');
  return page;
}
const raw = async (page, top = true) => { if (top) await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150); const b = await page.screenshot(); await page.close(); return b; };

/** The phone screen under a caption, on the brand background. */
async function framed(name, caption, png, lang = 'en') {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.setContent(`<html lang="${lang}"><body style="margin:0;width:1080px;height:1920px;background:#0B6E63;font-family:system-ui,'Noto Sans','Noto Sans Devanagari',sans-serif;display:flex;flex-direction:column;align-items:center;overflow:hidden">
    <h1 style="color:#fff;font-size:64px;line-height:1.2;font-weight:800;text-align:center;margin:96px 80px 64px">${caption}</h1>
    <img src="data:image/png;base64,${png.toString('base64')}" style="width:780px;border-radius:48px;border:14px solid #13211F;box-shadow:0 24px 80px rgba(0,0,0,.35)"></body></html>`);
  await page.screenshot({ path: join(SHOTS, name + '.png') });
  await page.close();
}

// 1. In the form's file picker: what the form asks for.
{
  const p = await app({ accept: ['image/jpeg'], picks: ['IMG_4821.jpg'] });
  await p.click('#pick'); await p.waitForSelector('.files li');
  await p.click('[data-p="photo"]');
  await framed('1-picker', 'Form says your file is too big? Fix it right from <i>Choose file</i>', await raw(p));
}
// 2. A screenshot of the form's instructions: Uplozo reads the limits (and asks which upload, when there are two).
{
  const p = await app({ accept: ['image/jpeg'], picks: ['IMG_4821.jpg'] });
  await p.click('#pick'); await p.waitForSelector('.files li');
  await p.click('#shot'); await p.waitForSelector('.choices');
  await p.evaluate(() => document.querySelector('.choices').scrollIntoView({ block: 'center' }));
  await framed('2-screenshot', 'Screenshot the form’s instructions. Uplozo reads the limits', await raw(p, false));
}
// 3. The result: exact size and pixels, ready to go back to the form.
{
  const p = await app({ accept: ['image/jpeg'], picks: ['IMG_4821.jpg'] });
  await p.click('#pick'); await p.waitForSelector('.files li');
  await p.click('[data-p="photo"]'); await p.click('#go');
  await p.waitForSelector('#use', { timeout: 90000 });
  await p.waitForTimeout(400);
  await framed('3-result', 'The exact size, pixels and format the form wants', await raw(p));
}
// 4. Locked PDF.
{
  const p = await app({ accept: ['application/pdf'], picks: ['e-Aadhaar.pdf'] });
  await p.click('#pick'); await p.waitForSelector('.files li');
  await p.click('#go'); await p.waitForSelector('#pw');
  await p.fill('#pw', 'ASHA1999');
  await framed('4-locked-pdf', 'Password-protected PDF? Unlock it once, on your phone', await raw(p));
}
// 5. Many files into one PDF.
{
  const p = await app({ accept: ['application/pdf'], picks: ['10th-marksheet.pdf', '12th-marksheet.pdf'] });
  await p.click('#pick'); await p.waitForSelector('.files li');
  await framed('5-merge', 'Several files, one PDF, under the size limit', await raw(p));
}
// 6. Fix first, then pick: the copy is waiting at the top of the form's picker.
{
  const p = await app({ mode: 'app', picks: ['IMG_4821.jpg'] });
  await p.click('#pick'); await p.waitForSelector('.files li');
  await p.click('[data-p="jpg"]'); await p.click('#go');
  await p.waitForSelector('#kept b', { timeout: 90000 });
  await framed('6-saved', 'Nothing is uploaded. Your files stay on your phone', await raw(p));
}
// 7. Hindi.
{
  const now = Date.now();
  const p = await app({ lang: 'hi', accept: ['image/jpeg'], recent: [{ id: 'a1b2c3d4', name: 'photo.jpg', size: 31200, mime: 'image/jpeg', time: now - 2 * 3600e3 }] });
  await framed('7-hindi', 'हिन्दी में भी। पिछली ठीक की गई फ़ाइल दोबारा इस्तेमाल करें', await raw(p), 'hi');
}

// Feature graphic, 1024 × 500.
{
  const logo = '<svg width="150" height="150" viewBox="0 0 40 40"><rect width="40" height="40" rx="10" fill="#fff"/><path d="M11.5 22v6.5h17V22" stroke="#0B6E63" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="#0B6E63" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="#F2A93B"/></svg>';
  const page = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await page.setContent(`<body style="margin:0;width:1024px;height:500px;background:#0B6E63;color:#fff;font-family:system-ui,'Noto Sans',sans-serif;display:flex;align-items:center;gap:56px;padding:0 80px;box-sizing:border-box">${logo}
    <div><div style="font-size:30px;font-weight:700;opacity:.85">Uplozo</div><div style="font-size:54px;font-weight:800;line-height:1.1;margin:8px 0 18px">Fix any file for any online form</div>
    <div style="font-size:28px;opacity:.9">Size, format, pixels, pages. On your phone.</div></div></body>`);
  await page.screenshot({ path: join(OUT, 'feature-graphic.png') });
  await page.close();
}
await browser.close();
console.log('Play images in ' + OUT);
