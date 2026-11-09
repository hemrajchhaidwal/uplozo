// Captures the Chrome Web Store screenshots (1280×800) and promo tiles with the real extension running
// on a fictional demo form. Run: node build.mjs --test && node scripts/store-shots.mjs
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');

const DEMO = resolve('store/demo'), FIX = resolve('tests/fixtures'), OUT = resolve('store/images'), EXT = resolve('dist-test');
mkdirSync(OUT, { recursive: true });
const server = createServer((q, s) => { try { const b = readFileSync(join(DEMO, q.url.split('?')[0])); s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(b); } catch { s.writeHead(404); s.end(); } }).listen(8131);
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'uplozo-shots-')), {
  headless: true, channel: 'chromium', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1,
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
});
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
const settings = (s) => sw.evaluate((x) => chrome.storage.local.set({ settings: { autoHideMs: 0, ...x } }), s);
const card = (pg) => pg.locator('uplozo-card .card');
await new Promise((r) => setTimeout(r, 800));
for (const p of ctx.pages()) if (p.url().includes('welcome')) await p.close();

async function shot(name, { h, s, fields, lang = 'en' }, act) {
  await settings({ language: lang });
  await sw.evaluate(() => chrome.storage.local.remove(['rules', 'recent']));
  const pg = await ctx.newPage();
  await pg.goto('http://localhost:8131/form.html?' + new URLSearchParams({ h, s, fields, lang }));
  await pg.waitForTimeout(400);
  await act(pg);
  await pg.mouse.move(1, 1);
  await pg.waitForTimeout(500);
  await pg.screenshot({ path: join(OUT, name) });
  await pg.close();
  console.log('saved', name);
}

await shot('screenshot-1-fixed.png', { h: 'Pick a file. Uplozo makes it fit.', s: 'A big phone photo becomes the 20–50 KB JPG this form asks for, on your device, before the site sees it.', fields: 'photo,sig' }, async (pg) => {
  await pg.setInputFiles('#photo', join(DEMO, 'portrait-demo.jpg'));
  await card(pg).getByText('Fixed for this field').waitFor({ timeout: 30000 });
  await card(pg).getByRole('button', { name: 'Preview' }).click();
});
await shot('screenshot-2-signature.png', { h: 'Signature photo? Clean ink on white.', s: 'A phone photo of your signature becomes dark ink on white paper, cropped close, at the exact size and KB.', fields: 'sig,photo' }, async (pg) => {
  await pg.setInputFiles('#sig', join(FIX, 'signature-photo.jpg'));
  await card(pg).getByText('Fixed for this field').waitFor({ timeout: 30000 });
  await card(pg).getByRole('button', { name: 'Preview' }).click();
});
await shot('screenshot-3-aadhaar.png', { h: 'Locked e\u2011Aadhaar? Unlock it here.', s: 'Type the PDF password once. Uplozo unlocks it on your device and the form gets a copy it can read. The password is never saved.', fields: 'aadhaar,photo' }, async (pg) => {
  await pg.setInputFiles('#aadhaar', join(DEMO, 'e-aadhaar.pdf'));
  await card(pg).getByText('Enter the PDF password').waitFor({ timeout: 20000 });
  await card(pg).getByLabel('Password', { exact: true }).fill('ASHA1999');
});
await shot('screenshot-4-word.png', { h: 'Word file, PDF-only field? Done.', s: 'Word and Excel files become a PDF under the size limit, right on your computer. Several files can become one PDF too.', fields: 'resume,aadhaar' }, async (pg) => {
  await pg.setInputFiles('#resume', join(FIX, 'resume-text.docx'));
  await card(pg).getByText('Fixed for this field').waitFor({ timeout: 40000 });
  await card(pg).getByRole('button', { name: 'Preview' }).click();
  await pg.waitForTimeout(800);
});
await shot('screenshot-5-hindi.png', { h: 'हिन्दी में भी।', s: 'कार्ड, मेन्यू और सेटिंग्स हिन्दी में। “20 KB से 50 KB के बीच” जैसे हिन्दी निर्देश भी पढ़ता है।', fields: 'photo,sig', lang: 'hi' }, async (pg) => {
  await pg.setInputFiles('#photo', join(DEMO, 'portrait-demo.jpg'));
  await card(pg).getByText('इस फ़ील्ड के लिए ठीक हो गई').waitFor({ timeout: 20000 });
});

const pp = await ctx.newPage();
await pp.setViewportSize({ width: 1440, height: 900 });
await pp.goto('http://localhost:8131/promo.html');
await pp.waitForTimeout(300);
await pp.locator('#small').screenshot({ path: join(OUT, 'promo-small-440x280.png') });
await pp.locator('#marquee').screenshot({ path: join(OUT, 'promo-marquee-1400x560.png') });
console.log('saved promo tiles');
await ctx.close(); server.close();
