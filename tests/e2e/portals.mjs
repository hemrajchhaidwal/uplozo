// Portal look-alikes: fictional forms with the upload limits real Indian portals publish (tests/test-site/portals.html).
// Each check picks an everyday file and expects the "portal" to accept what Uplozo hands it.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, mkdtempSync, existsSync, writeFileSync } from 'node:fs';
import { join, resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = resolve('tests/test-site'), FIX = resolve('tests/fixtures'), EXT = resolve('dist-test');
if (!existsSync(EXT)) throw new Error('Run: node build.mjs --test');
const server = createServer((q, s) => {
  const p = join(ROOT, q.url === '/' ? 'portals.html' : q.url.split('?')[0]);
  try { const b = readFileSync(p); s.writeHead(200, { 'content-type': extname(p) === '.js' ? 'text/javascript' : 'text/html' }); s.end(b); } catch { s.writeHead(404); s.end(); }
}).listen(8126);
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'uplozo-portals-')), {
  headless: true, channel: 'chromium', args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-proxy-server'],
});
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const page = await ctx.newPage();
await page.goto('http://localhost:8126/portals.html');
await page.waitForTimeout(400);

const results = [];
async function check(name, fn) {
  const t0 = Date.now();
  try { const detail = await fn(); results.push({ name, ok: true, ms: Date.now() - t0, detail }); }
  catch (e) { results.push({ name, ok: false, ms: Date.now() - t0, detail: String(e.message || e).split('\n')[0] }); }
  if (process.env.PROGRESS) { const r = results.at(-1); console.error((r.ok ? 'pass ' : 'FAIL ') + r.name + ' (' + r.ms + ' ms)' + (r.ok ? '' : ' ' + r.detail)); }
}
const clearCards = () => page.evaluate(() => document.querySelectorAll('uplozo-card').forEach((c) => c.shadowRoot && (c.shadowRoot.querySelector('.wrap').innerHTML = '')));
// Picks a file and waits for the portal's verdict. A card that asks first ("Fix it") is answered.
async function pick(id, file) {
  await clearCards();
  await page.evaluate((k) => { delete window.__results[k]; }, id);
  await page.setInputFiles('#' + id, join(FIX, file));
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    const r = await page.evaluate((k) => window.__results[k], id);
    if (r && (r.accepted || r.name !== file)) return r;
    const fix = page.locator('uplozo-card').getByRole('button', { name: /^(Fix it|Use anyway)$/ });
    if (await fix.count()) await fix.first().click().catch(() => {});
    await page.waitForTimeout(300);
  }
  return page.evaluate((k) => window.__results[k], id);
}
const expectOk = (r) => { if (!r || !r.accepted) throw new Error(JSON.stringify(r)); return r; };

const CASES = [
  ['upsc-photo', 'IMG_2041.HEIC', 'civil services: 10 MB iPhone HEIC photo → JPG 20-200 KB'],
  ['upsc-sig', 'signature.png', 'civil services: 8 KB PNG signature → JPG of at least 20 KB (up to 100 KB)'],
  ['neet-photo', 'big-photo.jpg', 'medical entrance: 6 MB phone photo → JPG 10-200 KB'],
  ['neet-postcard', 'medium-photo.jpg', 'medical entrance: 580 KB postcard photo → JPG 10-200 KB'],
  ['neet-sig', 'signature.png', 'medical entrance: PNG signature → JPG 4-30 KB'],
  ['neet-cert', 'certificate.pdf', 'medical entrance: 820 KB certificate PDF → PDF 50-300 KB'],
  ['rrb-sig', 'signature.png', 'railway: small PNG signature → JPG 30-49 KB, at least 140x60'],
  ['ibps-thumb', 'valid-photo.jpg', 'banking: thumb impression → exactly 240x240 JPG, 20-50 KB, 200 DPI'],
  ['ibps-decl', 'medium-photo.jpg', 'banking: declaration scan → exactly 800x400 JPG, 50-100 KB, 200 DPI'],
  ['ssc-sig', 'signature.png', 'staff selection: PNG signature with a cm size → JPG 10-20 KB'],
  ['pass-photo', 'IMG_2041.HEIC', 'passport: HEIC photo → square JPG, 350-1000 px, 20-100 KB'],
  ['state-cert', 'small-cert.pdf', 'state portal: 1 KB digital PDF → padded to 50-300 KB, same pages'],
  ['dpi-photo', 'big-photo.jpg', '"scanned at 300 DPI": the JPG says 300 DPI inside'],
];
for (const [id, file, name] of CASES) await check(name, async () => expectOk(await pick(id, file)));

// Pixels of what the portal received: brightness of the corners (paper) and of the darkest pixel (ink), and how
// much of the width the ink spans (cropped close).
const look = (id) => page.evaluate(async (k) => {
  const f = document.getElementById(k).files[0];
  const b = await createImageBitmap(f); const c = new OffscreenCanvas(b.width, b.height); const x = c.getContext('2d'); x.drawImage(b, 0, 0);
  const d = x.getImageData(0, 0, b.width, b.height).data, W = b.width, H = b.height;
  const L = (px, py) => { const i = (py * W + px) * 4; return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; };
  const corners = Math.min(L(1, 1), L(W - 2, 1), L(1, H - 2), L(W - 2, H - 2));
  let darkest = 255, x0 = W, x1 = -1, blue = 0, n = 0;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) { const l = L(px, py); if (l < darkest) darkest = l; if (l < 100) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); const i = (py * W + px) * 4; blue += d[i + 2] - d[i]; n++; } }
  return { w: W, h: H, corners: Math.round(corners), darkest: Math.round(darkest), span: +((x1 - x0 + 1) / W).toFixed(2), blueTint: n ? Math.round(blue / n) : 0 };
}, id);

await check('photographed signature (blue pen, shadow, table) → white paper, dark ink, cropped close, 140x60', async () => {
  const r = expectOk(await pick('photo-sig', 'signature-photo.jpg'));
  const l = await look('photo-sig');
  if (l.corners < 245 || l.darkest > 60 || l.span < 0.75 || l.blueTint > 25) throw new Error(JSON.stringify({ r, l }));
  const line = await page.locator('uplozo-card .cl').innerText().catch(() => '');
  if (!/Cleaned/.test(line)) throw new Error('card does not say it was cleaned: ' + line);
  return { ...l, kb: r.kb };
});

await check('"name and date of taking the photograph": card asks, date read from the photo, strip printed below', async () => {
  await clearCards();
  await page.evaluate(() => { delete window.__results['stamp-photo']; });
  await page.setInputFiles('#stamp-photo', join(FIX, 'dated-photo.jpg'));
  const c = page.locator('uplozo-card .card');
  await c.getByText('Add your name and the photo date?').waitFor({ timeout: 15000 });
  const date = await c.locator('input[type=date]').inputValue();
  if (date !== '2026-10-21') throw new Error('date from the photo: ' + date);
  await c.locator('input[type=text]').fill('Asha Verma');
  await c.getByLabel('Remember my name on this computer').check();
  await c.getByRole('button', { name: 'Add and fix' }).click();
  await page.waitForFunction(() => window.__results['stamp-photo'] && window.__results['stamp-photo'].name !== 'dated-photo.jpg', null, { timeout: 30000 });
  const r = await page.evaluate(() => window.__results['stamp-photo']);
  if (!r.accepted) throw new Error(JSON.stringify(r));
  // The bottom fifth is a white strip with dark text in it; the top is still the photo.
  const strip = await page.evaluate(async () => {
    const b = await createImageBitmap(document.getElementById('stamp-photo').files[0]); const c = new OffscreenCanvas(b.width, b.height); const x = c.getContext('2d'); x.drawImage(b, 0, 0);
    const d = x.getImageData(0, Math.round(b.height * 0.82), b.width, Math.round(b.height * 0.18)).data; let white = 0, dark = 0;
    for (let i = 0; i < d.length; i += 4) { const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; if (l > 240) white++; if (l < 60) dark++; }
    const n = d.length / 4; const top = x.getImageData(5, 5, 1, 1).data;
    return { w: b.width, h: b.height, white: +(white / n).toFixed(2), dark: +(dark / n).toFixed(3), topIsPhoto: top[0] < 230 };
  });
  const line = await page.locator('uplozo-card .cl').innerText().catch(() => '');
  const saved = await sw.evaluate(async () => (await chrome.storage.local.get('settings')).settings?.photoName);
  if (strip.white < 0.75 || strip.dark < 0.02 || !strip.topIsPhoto || !/Name and photo date/.test(line) || saved !== 'Asha Verma') throw new Error(JSON.stringify({ strip, line, saved }));
  writeFileSync('tests/e2e/stamp-result.jpg', Buffer.from(await page.evaluate(async () => { const f = document.getElementById('stamp-photo').files[0]; const a = new Uint8Array(await f.arrayBuffer()); let s = ''; for (const b of a) s += String.fromCharCode(b); return btoa(s); }), 'base64'));
  return { ...strip, kb: r.kb };
});

// Needs a real face photo of someone who agreed to it being a test file (tests/fixtures/face-photo.jpg).
// Without it the check is skipped and says so.
if (existsSync(join(FIX, 'face-photo.jpg'))) {
  await check('photo with "white background, face 75%": background turned white, face centred, 200x230 at 20-50 KB', async () => {
    const r = expectOk(await pick('face-photo', 'face-photo.jpg'));
    const l = await look('face-photo');
    const line = await page.locator('uplozo-card .cl').innerText().catch(() => '');
    writeFileSync('tests/e2e/face-photo-result.jpg', Buffer.from(await page.evaluate(async () => { const f = document.getElementById('face-photo').files[0]; const a = new Uint8Array(await f.arrayBuffer()); let s = ''; for (const b of a) s += String.fromCharCode(b); return btoa(s); }), 'base64'));
    // The top corners are background (the bottom ones are shoulders).
    const top = await page.evaluate(async () => { const b = await createImageBitmap(document.getElementById('face-photo').files[0]); const c = new OffscreenCanvas(b.width, b.height); const x = c.getContext('2d'); x.drawImage(b, 0, 0); const px = (X, Y) => { const d = x.getImageData(X, Y, 1, 1).data; return Math.round(0.299 * d[0] + 0.587 * d[1] + 0.114 * d[2]); }; return Math.min(px(3, 3), px(b.width - 4, 3)); });
    if (!/White background/.test(line) || !/Centred on the face/.test(line) || top < 240) throw new Error(JSON.stringify({ r, l, top, line }));
    return { ...l, kb: r.kb, line };
  });
} else results.push({ name: 'photo with background rule (skipped: add tests/fixtures/face-photo.jpg)', ok: true, ms: 0, detail: 'skipped' });

await ctx.close(); server.close();
let fail = 0;
for (const r of results) { if (!r.ok) fail++; console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + ' (' + r.ms + ' ms)\n     ' + (typeof r.detail === 'string' ? r.detail : JSON.stringify(r.detail))); }
console.log('\n' + (results.length - fail) + '/' + results.length + ' passed');
process.exit(fail ? 1 : 0);
