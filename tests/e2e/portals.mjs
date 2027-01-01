// Portal look-alikes: fictional forms with the upload limits real Indian portals publish (tests/test-site/portals.html).
// Each check picks an everyday file and expects the "portal" to accept what Uplozo hands it.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, existsSync, writeFileSync, mkdirSync, copyFileSync, statSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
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
  ['face-photo', 'whatsapp-photo.jpg', 'banking: WhatsApp-forwarded 1200x1600 JPG (already compressed, no EXIF) → exactly 200x230 JPG, 20-50 KB'],
  ['sc-photo', 'big-photo.jpg', 'state commission: 6 MB phone photo → JPG 50-100 KB, between 240x320 and 480x640'],
  ['sc-sig', 'signature.png', 'state commission: small PNG signature → JPG 10-50 KB, between 280x80 and 560x160'],
  ['uni-photo', 'big-photo.jpg', 'university admission: 6 MB phone photo → at most 50 KB, no type or pixel rule stated'],
  ['uni-marks', 'certificate.pdf', 'university admission: 820 KB mark-sheet PDF → at most 100 KB'],
  ['schol-pass', 'certificate.pdf', 'scholarship: 820 KB passbook scan PDF → PDF or JPEG, at most 200 KB'],
  ['dig-photo', 'tiny-photo.jpg', 'online photo style: tiny 120x150 photo → at least 600x750 and at least 50 KB'],
  ['bank-photo', 'big-photo.jpg', 'bank recruitment style: big photo → JPG, 20-50 KB'],
  ['bank-sig', 'dark-signature-photo.jpg', 'bank recruitment style: signature photo → JPG, 10-20 KB'],
  ['pol-photo', 'big-photo.jpg', 'police application style: big photo → JPEG, at most 150 KB'],
  ['pol-sig', 'signature.png', 'police application style: PNG signature → JPEG, within 150 KB'],
  ['lab-sig', 'signature.png', 'forensic lab application style: PNG signature → exactly 140x60 JPG, 10-20 KB'],
  ['lab-doc', 'certificate.pdf', 'forensic lab application style: certificate PDF "not exceeding 500 KB" → PDF, within 500 KB'],
  ['adm-photo', 'big-photo.jpg', 'child admission style: big photo → 100 KB, only jpg/jpeg/png'],
  ['adm-doc', 'certificate.pdf', 'child admission style: certificate PDF → only pdf, 500 KB'],
  ['dpi-photo', 'big-photo.jpg', '"scanned at 300 DPI": the JPG says 300 DPI inside'],
];
// QUALITY_OUT=<folder>: also save every file the "portal" received next to its original, with the card's quality
// score, for the maintainer's quality review (scripts/maint/quality-sheet.mjs turns them into one picture).
const QOUT = process.env.QUALITY_OUT;
const quality = [];
async function keep(id, file, r) {
  if (!QOUT) return;
  mkdirSync(QOUT, { recursive: true });
  const ext = (t) => (t === 'application/pdf' ? 'pdf' : t === 'image/png' ? 'png' : 'jpg');
  const out = `${id}-after.${ext(r.type)}`;
  writeFileSync(join(QOUT, out), await page.evaluate(async (k) => { const f = document.getElementById(k).files[0]; const a = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); }, id), 'base64');
  const before = `${id}-before${extname(file).toLowerCase()}`;
  copyFileSync(join(FIX, file), join(QOUT, before));
  const ssim = Number(await page.locator('uplozo-card .card').first().getAttribute('data-ssim').catch(() => null)) || null;
  const line = await page.locator('uplozo-card .cl').first().innerText().catch(() => '');
  quality.push({ id, field: CASES.find((c) => c[0] === id)?.[2] || id, before, after: out, kbBefore: Math.round(statSync(join(FIX, file)).size / 1024), kbAfter: r.kb, type: r.type, ssim, card: line });
  writeFileSync(join(QOUT, 'quality.json'), JSON.stringify(quality, null, 2));
}
const detailKept = {};
const pdfKept = {};
for (const [id, file, name] of CASES) await check(name, async () => {
  const r = expectOk(await pick(id, file)); await keep(id, file, r);
  const s = Number(await page.locator('uplozo-card .card').first().getAttribute('data-ssim').catch(() => null)) || null;
  if (s) detailKept[id] = { ssim: s, kb: r.kb, type: r.type };
  if (r.type === 'application/pdf') {
    // The portal must receive a complete PDF: starts with %PDF- and ends with %%EOF.
    pdfKept[id] = { kb: r.kb, ...(await page.evaluate(async (k) => {
      const t = await document.getElementById(k).files[0].text();
      return { head: t.startsWith('%PDF-'), tail: /%%EOF\s*$/.test(t) };
    }, id)) };
  }
  return r;
});
// Quality guard: a PDF made from page pictures must not be squeezed into an unreadable few KB (the worst case seen
// in the 2026-12-25 review was 92 KB for a one-page scan, so 20 KB is far below anything sharp).
await check('quality: every fixed PDF page set stays above 20 KB (not squeezed to unreadable)', async () => {
  const bad = Object.entries(pdfKept).filter(([, v]) => v.kb < 20);
  if (bad.length) throw new Error(bad.map(([k, v]) => k + ' ' + v.kb + ' KB').join('; '));
  return { checked: Object.keys(pdfKept).length, smallest: Math.min(...Object.values(pdfKept).map((v) => v.kb)) };
});
// Quality guard (2027-01-02 review): every PDF a portal received is a whole file, not cut short.
await check('quality: every fixed PDF is complete (PDF header and end marker)', async () => {
  const bad = Object.entries(pdfKept).filter(([, v]) => !v.head || !v.tail);
  if (bad.length) throw new Error(bad.map(([k, v]) => k + ' ' + JSON.stringify(v)).join('; '));
  return { checked: Object.keys(pdfKept).length };
});
// Quality guard (maintainer quality review): a picture that went through Uplozo keeps its detail (card score at least
// 0.9, so nothing blurry or blocky) and a photo is not squeezed to a tiny file when the limit allows much more.
await check('quality: every fixed photo keeps detail 0.9 or more and is not squeezed to the size floor', async () => {
  const bad = Object.entries(detailKept).filter(([, v]) => v.ssim < 0.9 || (v.type === 'image/jpeg' && v.kb < 5));
  if (bad.length) throw new Error(bad.map(([k, v]) => k + ' ' + JSON.stringify(v)).join('; '));
  return { checked: Object.keys(detailKept).length, lowest: Math.min(...Object.values(detailKept).map((v) => v.ssim)) };
});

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

await check('PNG signatures (neet-sig, ssc-sig, upsc-sig) come out as dark ink on white paper, cropped close', async () => {
  const out = {};
  for (const id of ['neet-sig', 'ssc-sig', 'upsc-sig']) {
    const l = await look(id);
    if (l.corners < 245 || l.darkest > 60 || l.span < 0.75) throw new Error(id + ' ' + JSON.stringify(l));
    out[id] = l;
  }
  return out;
});

// Added in the 2026-12-31 quality review: the newer signature fields (even the tiny 140x60 one) must also give dark
// ink on white paper, cropped close, so the strokes do not wash out when the picture is made small.
await check('PNG signatures in newer fields (rrb-sig, sc-sig, pol-sig, lab-sig) are dark ink on white paper, cropped close', async () => {
  const out = {};
  for (const id of ['rrb-sig', 'sc-sig', 'pol-sig', 'lab-sig']) {
    const l = await look(id);
    if (l.corners < 245 || l.darkest > 60 || l.span < 0.75) throw new Error(id + ' ' + JSON.stringify(l));
    out[id] = l;
  }
  return out;
});

await check('dark-table signature photo (bank-sig) → white paper, dark ink, no black frame, cropped close', async () => {
  const l = await look('bank-sig');
  if (l.corners < 245 || l.darkest > 60 || l.span < 0.75) throw new Error(JSON.stringify(l));
  return l;
});

await check('photographed signature (blue pen, shadow, table) → white paper, dark ink, cropped close, 140x60', async () => {
  const r = expectOk(await pick('photo-sig', 'signature-photo.jpg'));
  await keep('photo-sig', 'signature-photo.jpg', r);
  const l = await look('photo-sig');
  if (l.corners < 245 || l.darkest > 60 || l.span < 0.75 || l.blueTint > 25) throw new Error(JSON.stringify({ r, l }));
  const line = await page.locator('uplozo-card .cl').innerText().catch(() => '');
  if (!/Cleaned/.test(line)) throw new Error('card does not say it was cleaned: ' + line);
  return { ...l, kb: r.kb };
});

await check('dark low-light signature photo (grey page, heavy shadow) → white paper, dark ink, cropped close, 140x60', async () => {
  const r = expectOk(await pick('photo-sig', 'dark-signature-photo.jpg'));
  await keep('photo-sig', 'dark-signature-photo.jpg', r);
  const l = await look('photo-sig');
  if (l.corners < 245 || l.darkest > 60 || l.span < 0.75) throw new Error(JSON.stringify({ r, l }));
  return { ...l, kb: r.kb };
});

await check('signature on lined notebook paper → ruled lines gone, dark ink, cropped close, 140x60', async () => {
  const r = expectOk(await pick('photo-sig', 'lined-signature-photo.jpg'));
  await keep('photo-sig', 'lined-signature-photo.jpg', r);
  const l = await look('photo-sig');
  if (l.corners < 245 || l.darkest > 60 || l.span < 0.75) throw new Error(JSON.stringify({ r, l }));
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

// ---- Locked PDFs, page choice, several files into one PDF ----
const fieldBytes = async (id) => Buffer.from(await page.evaluate(async (k) => { const f = document.getElementById(k).files[0]; const a = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); }, id), 'base64');
const card = () => page.locator('uplozo-card .card');
const resultOf = (id, notName) => page.waitForFunction(([k, n]) => window.__results[k] && window.__results[k].name !== n, [id, notName], { timeout: 45000 }).then(() => page.evaluate((k) => window.__results[k], id));

await check('scanned 20-page PDF (images only, ~30 MB) into a 2 MB PDF field → under 2 MB, still 20 pages', async () => {
  const big = join(mkdtempSync(join(tmpdir(), 'uplozo-scan20-')), 'scan-20-pages.pdf');
  execFileSync('node', [join(FIX, 'make-scan-20-pages.mjs'), big]);
  await clearCards();
  await page.evaluate(() => { delete window.__results['scan-pdf']; });
  await page.setInputFiles('#scan-pdf', big);
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) {
    const r = await page.evaluate(() => window.__results['scan-pdf']);
    if (r && (r.accepted || r.name !== 'scan-20-pages.pdf')) break;
    const fix = page.locator('uplozo-card').getByRole('button', { name: /^(Fix it|Use anyway)$/ });
    if (await fix.count()) await fix.first().click().catch(() => {});
    await page.waitForTimeout(500);
  }
  const shown = await page.locator('uplozo-card .card').first().innerText().catch(() => '');
  const r = await page.evaluate(() => window.__results['scan-pdf']);
  if (!r || !r.accepted) throw new Error(JSON.stringify({ r, card: shown.replace(/\s+/g, ' ').slice(0, 200) }));
  const pdf = await PDFDocument.load(await fieldBytes('scan-pdf'));
  if (pdf.getPageCount() !== 20 || r.type !== 'application/pdf') throw new Error(JSON.stringify({ r, pages: pdf.getPageCount() }));
  return { ...r, pages: pdf.getPageCount(), seconds: Math.round((Date.now() - t0) / 1000) };
});
await check('PDF 1.7 with form fields, a link and object streams (2.4 MB) into a 2 MB PDF field → under 2 MB, still 2 pages', async () => {
  const src = join(mkdtempSync(join(tmpdir(), 'uplozo-formpdf-')), 'application-form.pdf');
  execFileSync('node', [join(FIX, 'make-form-pdf.mjs'), src]);
  await clearCards();
  await page.evaluate(() => { delete window.__results['scan-pdf']; });
  await page.setInputFiles('#scan-pdf', src);
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    const r = await page.evaluate(() => window.__results['scan-pdf']);
    if (r && r.accepted) break;
    const fix = page.locator('uplozo-card').getByRole('button', { name: /^(Fix it|Use anyway)$/ });
    if (await fix.count()) await fix.first().click().catch(() => {});
    await page.waitForTimeout(500);
  }
  const r = await page.evaluate(() => window.__results['scan-pdf']);
  if (!r || !r.accepted) throw new Error(JSON.stringify({ r }));
  const bytes = await fieldBytes('scan-pdf');
  const pdf = await PDFDocument.load(bytes);
  if (pdf.getPageCount() !== 2 || bytes.length > 2048 * 1024 || r.type !== 'application/pdf') throw new Error(JSON.stringify({ r, pages: pdf.getPageCount(), size: bytes.length }));
  return { ...r, pages: pdf.getPageCount(), kb: Math.round(bytes.length / 1024) };
});
const unlock = async (pw) => { await card().getByLabel('Password', { exact: true }).fill(pw); await card().getByRole('button', { name: 'Unlock and fix' }).click(); };

await check('e-Aadhaar PDF (locked) into a PDF field: asks the password, a wrong one is explained, then an unlocked PDF', async () => {
  await clearCards();
  await page.setInputFiles('#aadhaar-pdf', join(FIX, 'e-aadhaar-locked.pdf'));
  await card().getByText('Enter the PDF password').waitFor({ timeout: 15000 });
  await unlock('asha1999');
  await card().getByText('That password didn’t work').waitFor({ timeout: 15000 });
  await unlock('ASHA1999');
  await card().getByText('Fixed for this field').waitFor({ timeout: 30000 });
  const r = await page.evaluate(() => window.__results['aadhaar-pdf']); // same name, new (unlocked) bytes
  if (!r.accepted) throw new Error(JSON.stringify(r));
  const pdf = await PDFDocument.load(await fieldBytes('aadhaar-pdf')); // throws if still encrypted
  const line = await card().locator('.cl').innerText();
  const stored = await sw.evaluate(async () => JSON.stringify(await chrome.storage.local.get(null)));
  if (pdf.getPageCount() !== 2 || !/Unlocked/.test(line) || /ASHA1999/i.test(stored)) throw new Error(JSON.stringify({ pages: pdf.getPageCount(), line, storedHasPw: /ASHA1999/i.test(stored) }));
  return { ...r, pages: pdf.getPageCount() };
});

await check('locked 2-page PDF into a JPG field: password, then "which page?", page 2 becomes the picture', async () => {
  await clearCards();
  await page.setInputFiles('#aadhaar-jpg', join(FIX, 'e-aadhaar-locked.pdf'));
  await card().getByText('Enter the PDF password').waitFor({ timeout: 15000 });
  await unlock('ASHA1999');
  await card().getByText('Which page should be the picture?').waitFor({ timeout: 20000 });
  await card().getByLabel('Use page 2').check();
  await card().getByRole('button', { name: 'Use this page' }).click();
  const r = await resultOf('aadhaar-jpg', 'e-aadhaar-locked.pdf');
  if (!r.accepted || r.type !== 'image/jpeg') throw new Error(JSON.stringify(r));
  // Page 2 has a warm (yellowish) box, page 1 a blue one.
  const tint = await page.evaluate(async () => { const b = await createImageBitmap(document.getElementById('aadhaar-jpg').files[0]); const c = new OffscreenCanvas(b.width, b.height); const x = c.getContext('2d'); x.drawImage(b, 0, 0); const d = x.getImageData(Math.round(b.width * 0.5), Math.round(b.height * 0.2), 1, 1).data; return d[0] - d[2]; });
  if (tint < 10) throw new Error('looks like page 1: ' + tint);
  return { ...r, tint };
});

await check('"all marksheets in a single PDF": after one pick, the card adds the others; one 4-page PDF in name order', async () => {
  await clearCards();
  await page.setInputFiles('#marks-one', join(FIX, 'marks-10th.pdf'));
  await card().getByText('Add your other documents?').waitFor({ timeout: 15000 });
  await page.locator('uplozo-card input[data-a=files]').setInputFiles([join(FIX, 'valid-photo.jpg'), join(FIX, 'marks-12th.pdf')]);
  const r = await resultOf('marks-one', 'marks-10th.pdf');
  if (!r.accepted || r.type !== 'application/pdf') throw new Error(JSON.stringify(r));
  const pdf = await PDFDocument.load(await fieldBytes('marks-one'));
  const line = await card().locator('.cl').innerText();
  if (pdf.getPageCount() !== 4 || !/Joined 3 files/.test(line)) throw new Error(JSON.stringify({ pages: pdf.getPageCount(), line }));
  return { ...r, pages: pdf.getPageCount() };
});

await check('several PDFs picked at once (one locked, one with only edit limits): one PDF, password asked for the locked one', async () => {
  await clearCards();
  await page.setInputFiles('#docs-multi', [join(FIX, 'owner-locked.pdf'), join(FIX, 'marks-12th.pdf'), join(FIX, 'e-aadhaar-locked.pdf')]);
  await card().getByText('e-aadhaar-locked.pdf is locked').waitFor({ timeout: 20000 });
  await unlock('ASHA1999');
  const r = await resultOf('docs-multi', 'owner-locked.pdf');
  if (!r.accepted || r.count !== 1) throw new Error(JSON.stringify(r));
  const pdf = await PDFDocument.load(await fieldBytes('docs-multi'));
  if (pdf.getPageCount() !== 5) throw new Error('pages ' + pdf.getPageCount());
  return { ...r, pages: pdf.getPageCount() };
});

// Quality: a portrait fitted to 200x230 must keep the face's shape (not stretched or squeezed) and keep the whole
// face inside the picture. The skin-coloured area of the drawn face (below the hair) is 540x570 (0.95) in the original.
await check('WhatsApp portrait → face keeps its shape (not stretched) and is not cut off', async () => {
  const r = expectOk(await pick('face-photo', 'whatsapp-photo.jpg'));
  const f = await page.evaluate(async () => {
    const b = await createImageBitmap(document.getElementById('face-photo').files[0]); const c = new OffscreenCanvas(b.width, b.height); const x = c.getContext('2d'); x.drawImage(b, 0, 0);
    const d = x.getImageData(0, 0, b.width, b.height).data; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let y = 0; y < b.height; y++) for (let X = 0; X < b.width; X++) { const i = (y * b.width + X) * 4, R = d[i], G = d[i + 1], B = d[i + 2]; if (R > 150 && R - G > 25 && G - B > 15 && R < 235) { if (X < x0) x0 = X; if (X > x1) x1 = X; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    return { w: b.width, h: b.height, x0, x1, y0, y1 };
  });
  const fw = f.x1 - f.x0 + 1, fh = f.y1 - f.y0 + 1, ratio = fw / fh;
  if (f.w !== 200 || f.h !== 230 || ratio < 0.85 || ratio > 1.05 || fh < 100 || f.x0 < 5 || f.x1 > f.w - 6 || f.y1 > f.h - 5) throw new Error(JSON.stringify({ r, f, ratio }));
  return { ...f, ratio: +ratio.toFixed(2), kb: r.kb };
});

// A photo taken sideways (landscape pixels + EXIF "rotate 90") must come out upright: dark hair near the top. The field has a white-background rule, so the shoulders are turned white and the hair is the cue.
await check('sideways phone photo (EXIF rotation) → upright 200x230 JPG at 20-50 KB', async () => {
  const r = expectOk(await pick('face-photo', 'sideways-photo.jpg'));
  if (process.env.DUMP) writeFileSync(process.env.DUMP, Buffer.from(await page.evaluate(async () => { const f = document.getElementById('face-photo').files[0]; const a = new Uint8Array(await f.arrayBuffer()); let s = ''; for (const b of a) s += String.fromCharCode(b); return btoa(s); }), 'base64'));
  const px = await page.evaluate(async () => {
    const b = await createImageBitmap(document.getElementById('face-photo').files[0]); const c = new OffscreenCanvas(b.width, b.height); const x = c.getContext('2d'); x.drawImage(b, 0, 0);
    const lum = (X, Y) => { const d = x.getImageData(X, Y, 1, 1).data; return Math.round(0.299 * d[0] + 0.587 * d[1] + 0.114 * d[2]); };
    return { w: b.width, h: b.height, hair: Math.round([60, 80, 100, 120, 140].reduce((a, X) => a + lum(X, 50), 0) / 5), chin: Math.round([60, 80, 100, 120, 140].reduce((a, X) => a + lum(X, 222), 0) / 5) };
  });
  if (px.w !== 200 || px.h !== 230 || px.hair > px.chin - 50 || px.chin < 230) throw new Error(JSON.stringify({ r, px }));
  return { ...px, kb: r.kb };
});

// A transparent PNG cut-out (made by tests/fixtures/make-transparent-photo.mjs) into a 200x230 JPG field: JPG has no
// transparency, so the empty area must turn white, not black.
await check('transparent PNG photo → 200x230 JPG with a light background (no black)', async () => {
  const r = expectOk(await pick('face-photo', 'transparent-photo.png'));
  const l = await look('face-photo');
  if (l.w !== 200 || l.h !== 230 || l.corners < 235) throw new Error(JSON.stringify({ r, l }));
  return { ...l, kb: r.kb };
});

// A CMYK JPEG (print-shop scan, made by tests/fixtures/make-cmyk-photo.mjs, 4 channels + Adobe marker) into a 200x230,
// 20-50 KB JPG field: must decode, with the right colours (skin stays skin, background stays light, not inverted).
await check('CMYK JPEG photo → 200x230 JPG with natural colours (not inverted)', async () => {
  const r = expectOk(await pick('face-photo', 'cmyk-photo.jpg'));
  const l = await look('face-photo');
  const skin = await page.evaluate(async () => {
    const b = await createImageBitmap(document.getElementById('face-photo').files[0]); const c = new OffscreenCanvas(b.width, b.height); const x = c.getContext('2d'); x.drawImage(b, 0, 0);
    const d = x.getImageData(Math.round(b.width * 0.5), Math.round(b.height * 0.6), 1, 1).data; return [d[0], d[1], d[2]];
  });
  if (l.w !== 200 || l.h !== 230 || l.corners < 200 || !(skin[0] > 150 && skin[0] > skin[1] && skin[1] > skin[2])) throw new Error(JSON.stringify({ r, l, skin }));
  return { ...l, skin, kb: r.kb };
});

// A tiny photo (120x150, 6 KB, made by tests/fixtures/make-tiny-photo.mjs) into a 200x230, 20-50 KB JPG field:
// it must be enlarged to the exact size and padded to at least 20 KB, with no crash and no blank picture.
await check('tiny 120x150 6 KB photo → 200x230 JPG at 20-50 KB (enlarged, not blank)', async () => {
  const r = expectOk(await pick('face-photo', 'tiny-photo.jpg'));
  const l = await look('face-photo');
  if (r.w !== 200 || r.h !== 230 || l.w !== 200 || l.h !== 230 || l.darkest > 90) throw new Error(JSON.stringify({ r, l }));
  return { ...l, kb: r.kb };
});

// A two-page Word letter with a 1 MB picture inside (made by tests/fixtures/make-two-page-docx.mjs) into a PDF-only 50-300 KB field:
// it must be made into a PDF on the device with both pages kept.
await check('two-page DOCX with a photo inside → PDF at 50-300 KB, both pages kept', async () => {
  const r = expectOk(await pick('neet-cert', 'two-page-photo.docx'));
  const pages = await page.evaluate(async () => { const f = document.getElementById('neet-cert').files[0]; return { type: f.type, bytes: new Uint8Array(await f.arrayBuffer()) }; });
  const pdf = await PDFDocument.load(Buffer.from(Object.values(pages.bytes)), { ignoreEncryption: true });
  if (r.type !== 'application/pdf' || pdf.getPageCount() !== 2) throw new Error(JSON.stringify({ r, pages: pdf.getPageCount() }));
  return { kb: r.kb, pages: pdf.getPageCount() };
});

// A WEBP photo (1200x1600, made by tests/fixtures/make-webp-photo.mjs) into a 200x230 JPG-only field: it must come out as a real JPG.
await check('WEBP photo → exactly 200x230 JPG at 20-50 KB', async () => {
  const r = expectOk(await pick('face-photo', 'webp-photo.webp'));
  if (r.w !== 200 || r.h !== 230 || r.type !== 'image/jpeg') throw new Error(JSON.stringify(r));
  return r;
});

// A photo with a long Hindi file name (made by tests/fixtures/make-hindi-name-photo.mjs): fixed, and the portal gets a plain ASCII name (many portals reject non-English names).
await check('photo with a long Hindi file name → 200x230 JPG at 20-50 KB, gets a plain English name', async () => {
  const file = 'मेरी_पासपोर्ट_साइज़_फोटो_आवेदन_पत्र_के_लिए_बहुत_लंबा_नाम_वाली_तस्वीर_2026 (1).jpg';
  const r = expectOk(await pick('face-photo', file));
  if (r.w !== 200 || r.h !== 230 || r.type !== 'image/jpeg' || !/^[\x20-\x7e]+\.jpg$/.test(r.name)) throw new Error(JSON.stringify(r));
  return r;
});

// A 48 MP phone photo (12000x9000, made by tests/fixtures/make-huge-photo.mjs) into a 200x230, 20-50 KB field: no crash, no "out of memory".
await check('48 MP photo (12000x9000) → 200x230 JPG at 20-50 KB, no crash', async () => {
  const r = expectOk(await pick('face-photo', 'huge-photo.jpg'));
  if (r.w !== 200 || r.h !== 230) throw new Error(JSON.stringify(r));
  return r;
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
