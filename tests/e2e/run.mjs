// End-to-end: loads the real extension (test build) into Chromium and uploads fixtures on the local test site.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, mkdtempSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';

const ROOT = resolve('tests/test-site');
const FIX = resolve('tests/fixtures');
const EXT = resolve('dist-test');
if (!existsSync(EXT)) throw new Error('Run: node build.mjs --test');

const server = createServer((req, res) => {
  const p = join(ROOT, decodeURIComponent(req.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  let body;
  try { body = readFileSync(p); } catch { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript' }[extname(p)] || 'application/octet-stream' });
  res.end(body);
}).listen(8123);

// A stand-in for the Uplozo API (the test build sends reports to localhost:8125). Records every byte it gets.
const api = { posts: [], rules: { version: 'test-0', rules: [] } };
const apiServer = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    res.setHeader('access-control-allow-origin', '*');
    if (req.method === 'POST') { api.posts.push({ path: req.url, raw: body, json: JSON.parse(body || '{}') }); res.writeHead(202, { 'content-type': 'application/json' }); res.end('{"ok":true}'); return; }
    if (req.url.startsWith('/v1/rules')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(api.rules)); return; }
    res.writeHead(404); res.end();
  });
}).listen(8125);

const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'uplozo-')), {
  headless: true,
  channel: 'chromium',
  // portal.test: a dotted site name for the "include site names" tests (localhost has no dot, so it's never sent).
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--host-resolver-rules=MAP portal.test 127.0.0.1', '--no-proxy-server'],
});
// Wait for the service worker (proves the extension loaded), then close the welcome tab it opens.
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const extId = sw.url().split('/')[2];
// Privacy check: record every request. Only the local test server and the extension itself are allowed.
const outside = [];
ctx.on('request', (r) => { const u = r.url(); if (!/^(http:\/\/(localhost|127\.0\.0\.1|portal\.test):8123|http:\/\/localhost:8125\/v1\/|chrome-extension:|data:|blob:|about:)/.test(u)) outside.push(u); });

const page = await ctx.newPage();
await page.goto('http://localhost:8123/');
await page.waitForTimeout(400);

const results = [];
async function check(name, fn) {
  const t0 = Date.now();
  try { const detail = await fn(); results.push({ name, ok: true, ms: Date.now() - t0, detail }); }
  catch (e) { results.push({ name, ok: false, ms: Date.now() - t0, detail: String(e.message || e).split('\n')[0] }); }
  if (process.env.PROGRESS) { const r = results[results.length - 1]; console.error((r.ok ? 'pass ' : 'FAIL ') + r.name + ' (' + r.ms + ' ms)' + (r.ok ? '' : ' ' + r.detail)); }
}
const got = (id, timeout = 30000) => page.waitForFunction((k) => window.__results[k], id, { timeout }).then((h) => h.jsonValue());
const card = () => page.locator('uplozo-card .card');
const hideCard = () => page.evaluate(() => { const c = document.querySelector('uplozo-card'); if (c && c.shadowRoot) c.shadowRoot.querySelector('.wrap').innerHTML = ''; });
mkdirSync('tests/e2e/sheet', { recursive: true });

// The bytes the "website" received in a field, for checking page counts and file structure.
const siteBytes = async (id) => Buffer.from(await page.evaluate(async (k) => { const f = document.getElementById(k).files[0]; const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }, id), 'base64');
// Reads the card's quality score, opens Preview, and saves a before/after shot of the card.
async function quality(label) {
  const c = page.locator('uplozo-card .card');
  await c.waitFor({ timeout: 5000 });
  const ssim = Number(await c.getAttribute('data-ssim'));
  await c.getByRole('button', { name: 'Preview' }).click();
  await page.waitForTimeout(600);
  await c.screenshot({ path: 'tests/e2e/sheet/' + label + '.png' });
  if (!(ssim >= 0.88)) throw new Error(label + ': quality score ' + ssim + ' is below the 0.88 warning level');
  return ssim;
}

await check('photo: 10 MB HEIC becomes an accepted 200x230 JPG of 20-50 KB', async () => {
  await page.setInputFiles('#photo', join(FIX, 'IMG_2041.HEIC'));
  const r = await got('photo');
  if (!r.accepted) throw new Error(JSON.stringify(r));
  r.ssim = await quality('photo-heic');
  await card().getByText('Fixed for this field').waitFor({ timeout: 5000 });
  return r;
});

await check('photo: Undo gives the site the original file back', async () => {
  await page.evaluate(() => { delete window.__results.photo; });
  await card().getByRole('button', { name: 'Undo' }).click();
  const r = await got('photo', 5000);
  if (r.name !== 'IMG_2041.HEIC') throw new Error(JSON.stringify(r));
  return r;
});

await check('photo: an already-valid file passes through untouched, no card', async () => {
  await hideCard();
  await page.evaluate(() => { delete window.__results.photo; });
  await page.setInputFiles('#photo', join(FIX, 'valid-photo.jpg'));
  const r = await got('photo');
  if (r.name !== 'valid-photo.jpg' || !r.accepted) throw new Error(JSON.stringify(r));
  return r;
});

await check('signature: transparent PNG becomes a 140x60 JPG of 10-20 KB (padded if needed)', async () => {
  await page.setInputFiles('#sig', join(FIX, 'signature.png'));
  const r = await got('sig');
  if (!r.accepted) throw new Error(JSON.stringify(r));
  r.ssim = await quality('signature');
  return r;
});

await check('plugin attribute: 6 MB JPG is squeezed under data-max-size 200 KB', async () => {
  await hideCard();
  await page.setInputFiles('#plugin', join(FIX, 'big-photo.jpg'));
  const r = await got('plugin', 45000);
  if (!r.accepted) throw new Error(JSON.stringify(r));
  r.ssim = await quality('plugin-200kb');
  return r;
});

await check('huge PNG panorama (23833x10217) becomes a JPG under 200 KB, card names the page settings', async () => {
  await hideCard();
  await page.evaluate(() => { delete window.__results.plugin; });
  await page.setInputFiles('#plugin', join(FIX, 'panorama.png'));
  const r = await got('plugin', 60000);
  if (!r.accepted || r.type !== 'image/jpeg') throw new Error(JSON.stringify(r));
  r.ssim = await quality('panorama');
  await card().getByText('From the page\u2019s settings').waitFor({ timeout: 5000 });
  return r;
});

await check('no limits shown: confirm card appears, "Just lighter" makes it under 500 KB', async () => {
  await hideCard();
  await page.setInputFiles('#nolimits', join(FIX, 'big-photo.jpg'));
  await card().getByText('What is this file for?').waitFor({ timeout: 5000 });
  if (await page.evaluate(() => !!window.__results.nolimits)) throw new Error('site saw the file before the user chose');
  await card().getByRole('button', { name: /Just lighter/ }).click();
  await card().getByRole('button', { name: 'Fix it' }).click();
  const r = await got('nolimits', 45000);
  if (r.kb > 500 || r.type !== 'image/jpeg') throw new Error(JSON.stringify(r));
  r.ssim = await quality('just-lighter');
  return r;
});

await check('very strict limit (12 KB): warning card with Preview appears before upload, "Use anyway" sends it', async () => {
  await hideCard();
  await page.setInputFiles('#tiny', join(FIX, 'big-photo.jpg'));
  const c = page.locator('uplozo-card .card');
  await c.getByRole('button', { name: 'Use anyway' }).waitFor({ timeout: 45000 });
  if (await page.evaluate(() => !!window.__results.tiny)) throw new Error('site saw the file before the user decided');
  const title = await c.locator('.ttl b').innerText();
  await c.getByRole('button', { name: 'Preview' }).click();
  await page.waitForTimeout(600);
  await c.screenshot({ path: 'tests/e2e/sheet/warning-12kb.png' });
  await c.getByRole('button', { name: 'Use anyway' }).click();
  const r = await got('tiny', 10000);
  if (!r.accepted) throw new Error(JSON.stringify(r));
  return { title, ...r };
});

await check('react-style capture listener only ever sees the fixed file', async () => {
  await hideCard();
  await page.setInputFiles('#react', join(FIX, 'big-photo.jpg'));
  const r = await got('react', 45000);
  const first = await page.evaluate(() => window.__results.reactSawFirst);
  if (!r.accepted || first === 'big-photo.jpg') throw new Error(JSON.stringify({ r, first }));
  return { ...r, firstSeen: first };
});

await check('drop zone: dropped HEIC is re-dropped as an accepted JPG', async () => {
  await hideCard();
  const b64 = readFileSync(join(FIX, 'IMG_2041.HEIC')).toString('base64');
  await page.evaluate(async (data) => {
    const bin = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bin], 'IMG_2041.HEIC', { type: 'image/heic' }));
    document.getElementById('zone').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
  }, b64);
  const r = await got('zone', 45000);
  if (!r.accepted) throw new Error(JSON.stringify(r));
  r.ssim = await quality('drop-heic');
  return r;
});

await check('frame rebuilt with document.write (W3Schools-style editor) is still caught', async () => {
  const pg = await ctx.newPage();
  await pg.goto('http://localhost:8123/written-frame.html');
  await pg.waitForTimeout(500);
  const frame = pg.frames().find((f) => f !== pg.mainFrame());
  await frame.setInputFiles('#f', join(FIX, 'big-photo.jpg'));
  const h = await frame.waitForFunction(() => window.__got, null, { timeout: 45000 });
  const r = await h.jsonValue();
  await pg.close();
  if (r.kb > 100 || r.type !== 'image/jpeg') throw new Error(JSON.stringify(r));
  return r;
});

await check('PDF: 12-page 7 MB scan into a 5-page, 500 KB field: page picker, then compressed', async () => {
  await hideCard();
  await page.setInputFiles('#cert', join(FIX, 'scan-12-pages.pdf'));
  const c = page.locator('uplozo-card .card');
  await c.getByText('Keep up to 5 pages').waitFor({ timeout: 45000 });
  if (await page.evaluate(() => !!window.__results.cert)) throw new Error('site saw the file before pages were chosen');
  await page.waitForTimeout(500);
  await c.screenshot({ path: 'tests/e2e/sheet/page-picker.png' });
  await c.getByRole('button', { name: 'Keep these pages' }).click();
  const r = await got('cert', 90000);
  const pages = (await PDFDocument.load(await siteBytes('cert'))).getPageCount();
  if (!r.accepted || pages !== 5) throw new Error(JSON.stringify({ ...r, pages }));
  await c.getByText('Fixed for this field').waitFor({ timeout: 5000 });
  await c.screenshot({ path: 'tests/e2e/sheet/pdf-fixed.png' });
  return { ...r, pages };
});

await check('PDF to JPG: certificate PDF into a JPG-only 200 KB field', async () => {
  await hideCard();
  await page.setInputFiles('#marks', join(FIX, 'certificate.pdf'));
  const r = await got('marks', 60000);
  if (!r.accepted || r.type !== 'image/jpeg') throw new Error(JSON.stringify(r));
  return r;
});

await check('Image to PDF: 6 MB photo into a PDF-only 300 KB field', async () => {
  await hideCard();
  await page.setInputFiles('#idproof', join(FIX, 'big-photo.jpg'));
  const r = await got('idproof', 60000);
  const pages = (await PDFDocument.load(await siteBytes('idproof'))).getPageCount();
  if (!r.accepted || r.type !== 'application/pdf' || pages !== 1) throw new Error(JSON.stringify({ ...r, pages }));
  return { ...r, pages };
});

await check('Word: 3.5 MB resume.docx shrunk under 1 MB, still a valid Word file', async () => {
  await hideCard();
  await page.setInputFiles('#resume', join(FIX, 'resume.docx'));
  const r = await got('resume', 90000);
  const zip = await JSZip.loadAsync(await siteBytes('resume'));
  const okDoc = !!zip.file('word/document.xml');
  if (!r.accepted || !okDoc || r.name !== 'resume.docx') throw new Error(JSON.stringify({ ...r, okDoc }));
  return { ...r, validDocx: okDoc };
});

await check('Word into a PDF-only field: made into a PDF on the device, under 300 KB, first page in the preview', async () => {
  await hideCard();
  await page.evaluate(() => { delete window.__results.idproof; });
  await page.setInputFiles('#idproof', join(FIX, 'resume.docx'));
  const r = await got('idproof', 60000);
  if (!r.accepted || r.type !== 'application/pdf' || r.name !== 'resume.pdf') throw new Error(JSON.stringify(r));
  const pdf = await PDFDocument.load(await siteBytes('idproof'));
  const c = page.locator('uplozo-card .card');
  const line = await c.locator('.cl').innerText();
  if (!/Made into a PDF/.test(line)) throw new Error('card: ' + line);
  await c.getByRole('button', { name: 'Preview' }).click();
  await page.waitForTimeout(600);
  // The first page drawn in the preview must not be blank.
  const inked = await page.evaluate(() => { const cv = document.querySelector('uplozo-card').shadowRoot.querySelector('canvas[data-k=a]'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 600) n++; return n / (d.length / 4); });
  await c.screenshot({ path: 'tests/e2e/sheet/word-to-pdf.png' });
  if (inked < 0.005) throw new Error('first page looks blank: ' + inked);
  return { ...r, pages: pdf.getPageCount(), inked: +inked.toFixed(3) };
});

await check('Excel into a PDF-only field: a 90-row marks sheet becomes a 2+ page PDF, rows never cut', async () => {
  await hideCard();
  await page.evaluate(() => { delete window.__results.idproof; });
  await page.setInputFiles('#idproof', join(FIX, 'marks.xlsx'));
  const r = await got('idproof', 60000);
  if (!r.accepted || r.type !== 'application/pdf' || r.name !== 'marks.pdf') throw new Error(JSON.stringify(r));
  const pdf = await PDFDocument.load(await siteBytes('idproof'));
  if (pdf.getPageCount() < 2) throw new Error('pages: ' + pdf.getPageCount());
  const c = page.locator('uplozo-card .card');
  await c.getByRole('button', { name: 'Preview' }).click();
  await page.waitForTimeout(600);
  await c.screenshot({ path: 'tests/e2e/sheet/excel-to-pdf.png' });
  return { ...r, pages: pdf.getPageCount() };
});

await check('Old .doc file into a PDF field: explains, site keeps the original', async () => {
  await hideCard();
  await page.evaluate(() => { delete window.__results.idproof; });
  await page.setInputFiles('#idproof', join(FIX, 'old-form.doc'));
  await page.locator('uplozo-card .card').getByText('This old Office file').waitFor({ timeout: 10000 });
  const r = await got('idproof', 5000);
  if (r.name !== 'old-form.doc') throw new Error(JSON.stringify(r));
  return r;
});

await check('PDF picks pass straight through (PDF support comes in phase 3)', async () => {
  const pdf = join(FIX, 'tiny.pdf');
  if (!existsSync(pdf)) require('node:fs').writeFileSync(pdf, '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
  await page.setInputFiles('#pdf', pdf);
  const r = await got('pdf', 5000);
  if (r.name !== 'tiny.pdf') throw new Error(JSON.stringify(r));
  return r;
});

// ---- Phase 4: sites that reject the file after upload ----
const ep = await ctx.newPage();
ep.on('dialog', (d) => d.dismiss());
await ep.goto('http://localhost:8123/errors.html');
await ep.waitForTimeout(400);
const egot = (k, pred, timeout = 30000) => ep.waitForFunction(([k, pred]) => window.__results[k] && new Function('r', 'return ' + pred)(window.__results[k]), [k, pred], { timeout }).then(() => ep.evaluate((k) => window.__results[k], k));
const ecard = ep.locator('uplozo-card .card');

await check('site error text: passed-through photo is rejected, Uplozo retries with the stated 20-50 KB and the site accepts', async () => {
  await ep.setInputFiles('#inline', join(FIX, 'medium-photo.jpg'));
  const r = await egot('inline', 'r.accepted');
  await ecard.getByText('From the site\u2019s error').waitFor({ timeout: 5000 });
  return r;
});

await check('an error next to another field is not read as the first field being rejected (live test check 4, v0.6.14)', async () => {
  await ep.setInputFiles('#tf-photo', join(FIX, 'big-photo.jpg'));
  const p = await egot('tfphoto', 'r.kb <= 50');
  await ep.setInputFiles('#tf-id', join(FIX, 'medium-photo.jpg'));
  const r = await egot('tfid', 'r.accepted');
  await ep.waitForTimeout(1500);
  const after = await ep.evaluate(() => ({ photo: window.__results.tfphoto, changes: window.__tfPhotoChanges, card: document.querySelector('uplozo-card')?.shadowRoot?.textContent || '' }));
  if (after.changes !== 1) throw new Error('the photo field was handed a file ' + after.changes + ' times (it was retried because of the ID proof error)');
  if (!/ID proof/.test(after.card) || /Photo/.test(after.card.replace(/ID proof/g, ''))) throw new Error('card is not about ID proof: ' + after.card.slice(0, 200));
  await ecard.getByText('From the site\u2019s error').waitFor({ timeout: 3000 });
  // Undo must give back the ID proof original, not the photo.
  await ecard.locator('[data-a=undo]').click();
  const u = await egot('tfid', "r.name === 'medium-photo.jpg' && r.kb > 50");
  const ph = await ep.evaluate(() => window.__results.tfphoto);
  if (ph.kb > 50) throw new Error('Undo put back the photo original');
  return { photo: p.kb, id: r.kb, undo: u.kb };
});

await check('learned rule: after reloading, the same field is fixed straight away from the saved rule', async () => {
  await ep.reload(); await ep.waitForTimeout(400);
  await ep.setInputFiles('#inline', join(FIX, 'medium-photo.jpg'));
  const r = await egot('inline', 'true');
  if (!r.accepted) throw new Error('first file the site saw was not accepted: ' + JSON.stringify(r));
  await ecard.getByText('Saved rule for this site').waitFor({ timeout: 5000 });
  return r;
});

await check('Undo means undo: the site rejects the original, and Uplozo does not fix it again', async () => {
  await ecard.getByRole('button', { name: 'Undo' }).click();
  await ep.waitForTimeout(2500);
  const r = await ep.evaluate(() => window.__results.inline);
  if (r.name !== 'medium-photo.jpg') throw new Error('expected the original to stay: ' + JSON.stringify(r));
  return r;
});

await check('site alert(): "should be less than 30 KB" pop-up is read, Uplozo retries and the site accepts', async () => {
  await ep.setInputFiles('#alerting', join(FIX, 'medium-photo.jpg'));
  const r = await egot('alerting', 'r.accepted');
  return r;
});

await check('a site restyling the field after a pick is not a rejection: no second fix from the help text', async () => {
  const cp = await ctx.newPage();
  await cp.goto('http://localhost:8123/classes.html'); await cp.waitForTimeout(400);
  await cp.setInputFiles('#styled', join(FIX, 'medium-photo.jpg'));
  await cp.locator('uplozo-card .card').getByText('Fixed for this field').waitFor({ timeout: 20000 });
  await cp.waitForTimeout(2500);
  const r = await cp.evaluate(() => ({ changes: window.__changes.styled, got: window.__results.styled, siteError: !!document.querySelector('uplozo-card')?.shadowRoot?.textContent.includes('From the site\u2019s error') }));
  await cp.close();
  if (r.changes !== 1 || r.siteError) throw new Error('fixed again after a class change: ' + JSON.stringify(r));
  return r;
});

await check('an error message the site reveals by changing a class is still read, and Uplozo retries', async () => {
  const cp = await ctx.newPage();
  await cp.goto('http://localhost:8123/classes.html'); await cp.waitForTimeout(400);
  await cp.setInputFiles('#reveal', join(FIX, 'medium-photo.jpg'));
  const r = await cp.waitForFunction(() => window.__results.reveal && window.__results.reveal.accepted, null, { timeout: 30000 }).then(() => cp.evaluate(() => window.__results.reveal));
  await cp.close();
  return r;
});

await check('vague site error with no limits: Uplozo says so instead of guessing', async () => {
  await ep.setInputFiles('#vague', join(FIX, 'medium-photo.jpg'));
  await ecard.getByText('The site didn\u2019t accept the file').waitFor({ timeout: 10000 });
  return await ep.evaluate(() => window.__results.vague);
});

await check('a new pick on the same field gets its own retry (the vague card shows again)', async () => {
  await ep.evaluate(() => { const c = document.querySelector('uplozo-card'); if (c && c.shadowRoot) c.shadowRoot.querySelector('.wrap').innerHTML = ''; });
  // Chrome fires no change event when the exact same file is set again, so clear the field first, as a fresh pick would.
  await ep.setInputFiles('#vague', []);
  await ep.setInputFiles('#vague', join(FIX, 'medium-photo.jpg'));
  await ecard.getByText('The site didn\u2019t accept the file').waitFor({ timeout: 10000 });
  return 'shown again';
});

await check('web component (open shadow root): the listener inside only ever sees the fixed file', async () => {
  await ep.evaluate(() => { const c = document.querySelector('uplozo-card'); if (c && c.shadowRoot) c.shadowRoot.querySelector('.wrap').innerHTML = ''; });
  await ep.setInputFiles('x-uploader >> input', join(FIX, 'medium-photo.jpg'));
  const r = await egot('shadow', 'r.accepted');
  const first = await ep.evaluate(() => window.__results.shadowFirst);
  if (first === 'medium-photo.jpg') throw new Error('the component saw the original first');
  return { ...r, firstSeen: first };
});
await ep.close();

// ---- Phase 5: cards on the main page, Hindi, keyboard and screen readers ----
const setSettings = (patch) => sw.evaluate(async (p) => { const { settings = {} } = await chrome.storage.local.get('settings'); await chrome.storage.local.set({ settings: { ...settings, ...p } }); }, patch);
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
// Runs axe (WCAG 2.1 A and AA) on a page, or only inside the Uplozo card. Returns the violations.
async function axe(pg, onlyCard) {
  await pg.evaluate(AXE);
  return pg.evaluate(async (only) => {
    const ctx = only ? { include: [['uplozo-card']] } : document;
    const r = await window.axe.run(ctx, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
    return r.violations.map((v) => v.id + ' (' + v.impact + '): ' + v.nodes.map((n) => JSON.stringify(n.target)).slice(0, 3).join(' '));
  }, !!onlyCard);
}
const live = (pg) => pg.evaluate(() => { const c = document.querySelector('uplozo-card'); return c && c.shadowRoot ? [...c.shadowRoot.querySelectorAll('.sr[role]')].map((e) => e.textContent).join(' | ') : ''; });

const fp = await ctx.newPage();
await fp.goto('http://localhost:8123/framed.html');
await fp.waitForTimeout(600);
const inner = () => fp.frames().find((f) => f.url().includes('127.0.0.1:8123/inner.html'));

await check('frame card: a field inside a cross-origin frame gets its card on the main page, above the cookie banner', async () => {
  await inner().setInputFiles('#f', join(FIX, 'medium-photo.jpg'));
  await inner().waitForFunction(() => window.__got && window.__got.kb <= 50, null, { timeout: 20000 });
  const top = fp.locator('uplozo-card .card');
  await top.getByText('Fixed for this field').waitFor({ timeout: 5000 });
  const inFrame = await inner().evaluate(() => { const c = document.querySelector('uplozo-card'); return !!(c && c.shadowRoot && c.shadowRoot.querySelector('.card')); });
  if (inFrame) throw new Error('the frame drew its own card too');
  const cb = await top.boundingBox(), fb = await inner().locator('#f').boundingBox();
  const overlap = !(fb.x + fb.width < cb.x || fb.x > cb.x + cb.width || fb.y + fb.height < cb.y || fb.y > cb.y + cb.height);
  if (overlap) throw new Error('card covers the field: ' + JSON.stringify({ cb, fb }));
  // The card must be the top-most thing where it is drawn (not under the cookie banner).
  const onTop = await fp.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return el && el.tagName; }, [cb.x + cb.width / 2, cb.y + cb.height / 2]);
  if (onTop !== 'UPLOZO-CARD') throw new Error('something covers the card: ' + onTop);
  await fp.screenshot({ path: 'tests/e2e/sheet/frame-card-on-main-page.png' });
  return { field: await inner().evaluate(() => window.__got), card: { x: Math.round(cb.x), y: Math.round(cb.y) }, fieldAt: { x: Math.round(fb.x), y: Math.round(fb.y) } };
});

await check('frame card: Undo on the main page gives the frame’s field its original back', async () => {
  await fp.locator('uplozo-card .card').getByRole('button', { name: 'Undo' }).click();
  await inner().waitForFunction(() => window.__got && window.__got.name === 'medium-photo.jpg' && window.__got.kb > 500, null, { timeout: 5000 });
  return await inner().evaluate(() => window.__got);
});

await check('frame card: a question card (no limits) from a frame is answered on the main page', async () => {
  await inner().evaluate(() => { document.querySelector('label').textContent = 'Photograph'; });
  await inner().setInputFiles('#f', []);
  await inner().setInputFiles('#f', join(FIX, 'IMG_2041.HEIC'));
  const top = fp.locator('uplozo-card .card');
  await top.getByText('What is this file for?').waitFor({ timeout: 8000 });
  await top.getByRole('button', { name: /Photo/ }).click();
  await top.getByLabel('Remember for this site').uncheck();
  await top.getByRole('button', { name: 'Fix it' }).click();
  await inner().waitForFunction(() => window.__got && window.__got.type === 'image/jpeg' && window.__got.kb <= 50 && window.__got.kb >= 20, null, { timeout: 30000 });
  return await inner().evaluate(() => window.__got);
});
await fp.close();

// ---- Issue #26: a "File Upload" popup with the limit written next to the link that opened it (RajKaj e-office) ----
// A big scanned-looking PDF, made here so the repo doesn't carry 70+ MB: pages of noise, saved as PNG images.
function noisePdfPage(w, h, seed) {
  const zlib = require('node:zlib');
  const row = 1 + w * 3, raw = Buffer.alloc(row * h);
  let x = seed >>> 0;
  for (let i = 0; i < raw.length; i++) { if (i % row === 0) { raw[i] = 0; continue; } x ^= x << 13; x ^= x >>> 17; x ^= x << 5; raw[i] = 150 + ((x >>> 0) % 100); }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 1 })), chunk('IEND', Buffer.alloc(0))]);
}
async function bigScanPdf(path, pages) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) {
    const png = await doc.embedPng(noisePdfPage(1240, 1754, 1234 + i));
    doc.addPage([595, 842]).drawImage(png, { x: 0, y: 0, width: 595, height: 842 });
  }
  const { writeFileSync } = await import('node:fs');
  writeFileSync(path, await doc.save({ useObjectStreams: true }));
}
const rk = await ctx.newPage();
await rk.goto('http://localhost:8123/rajkaj.html');
await rk.waitForTimeout(500);
const rkResult = (fr, id, timeout) => fr.waitForFunction((k) => window.__results[k], id, { timeout }).then((h) => h.jsonValue());
const rkCard = () => rk.locator('uplozo-card .card');
const rkHide = () => rk.evaluate(() => { const c = document.querySelector('uplozo-card'); if (c && c.shadowRoot) c.shadowRoot.querySelector('.wrap').innerHTML = ''; });

await check('popup upload box (#26): "Attach File(s) [Max: 2 MB] [Allowed Type: .PDF]" next to the link is used for the field in the popup', async () => {
  await rk.click('#attach-small');
  await rk.setInputFiles('#rk-small', join(FIX, 'scan-12-pages.pdf'));
  const r = await rkResult(rk, 'rk-small', 120000);
  if (!r.accepted || r.type !== 'application/pdf') throw new Error('site got ' + JSON.stringify(r));
  await rkCard().getByText('From the limits next to the link you clicked').waitFor({ timeout: 5000 });
  return { kb: r.kb };
});

await check('popup upload box (#26): with no click on a link with limits, a PDF in the same box is left alone', async () => {
  await rkHide();
  await rk.reload(); await rk.waitForTimeout(500);
  await sw.evaluate(() => chrome.storage.local.remove('rules'));
  await rk.evaluate(() => document.getElementById('pop-small').classList.add('open'));
  await rk.click('#save');
  await rk.setInputFiles('#rk-small', join(FIX, 'scan-12-pages.pdf'));
  const r = await rkResult(rk, 'rk-small', 20000);
  if (r.kb < 7000) throw new Error('changed without a limit: ' + r.kb + ' KB');
  return { kb: r.kb, note: 'passed through (no limits anywhere)' };
});

await check('popup upload box in a frame (#26): the click on the main page gives the frame’s field its limit', async () => {
  await rkHide();
  await rk.click('#attach-frame');
  await rk.waitForTimeout(800);
  const fr = rk.frames().find((f) => f.url().includes('rajkaj-popup.html'));
  if (!fr) throw new Error('popup frame did not load');
  await fr.setInputFiles('#rk-frame', join(FIX, 'scan-12-pages.pdf'));
  const r = await rkResult(fr, 'rk-frame', 120000);
  if (!r.accepted) throw new Error('site got ' + JSON.stringify(r));
  await rkCard().getByText('From the limits next to the link you clicked').waitFor({ timeout: 5000 });
  return { kb: r.kb };
});

await check('big PDF (#26): a 73 MB scan into the 50 MB popup field goes to the converter in parts and comes back whole', async () => {
  await rkHide();
  const big = join(mkdtempSync(join(tmpdir(), 'uplozo-big-')), 'scan-76mb.pdf');
  await bigScanPdf(big, 14);
  const { statSync } = await import('node:fs');
  const inMB = statSync(big).size / 1048576;
  if (inMB < 66) throw new Error('test file is only ' + inMB.toFixed(1) + ' MB; it must be over 64 MiB');
  await rk.click('#attach-big');
  await rk.setInputFiles('#rk-big', big);
  const r = await rkResult(rk, 'rk-big', 330000);
  if (!r.accepted) throw new Error('site got ' + JSON.stringify(r));
  const bytes = Buffer.from(await rk.evaluate(async () => { const f = document.getElementById('rk-big').files[0]; const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }), 'base64');
  const pages = (await PDFDocument.load(bytes)).getPageCount();
  if (pages !== 14) throw new Error('pages: ' + pages);
  return { inMB: +inMB.toFixed(1), outMB: +(r.kb / 1024).toFixed(1), pages };
});
await rk.close();

const hp = await ctx.newPage();
await setSettings({ language: 'hi' });
await sw.evaluate(() => chrome.storage.local.remove('rules')); // earlier tests on this host saved a rule for a field named "photo"
await hp.goto('http://localhost:8123/hindi.html');
await hp.waitForTimeout(500);
await check('Hindi: cards are in Hindi, and Hindi help text ("20 KB से 50 KB के बीच") is read correctly', async () => {
  await hp.setInputFiles('#photo', join(FIX, 'medium-photo.jpg'));
  const r = await hp.waitForFunction(() => window.__results.photo && window.__results.photo.kb <= 50, null, { timeout: 20000 }).then(() => hp.evaluate(() => window.__results.photo));
  if (r.kb < 20 || r.type !== 'image/jpeg') throw new Error(JSON.stringify(r));
  const c = hp.locator('uplozo-card .card');
  await c.getByText('इस फ़ील्ड के लिए ठीक हो गई').waitFor({ timeout: 5000 });
  const txt = (await c.innerText()).replace(/\s+/g, ' ');
  if (!txt.includes('पेज पर लिखे निर्देशों से')) throw new Error('chip missing; card says: ' + txt);
  await c.getByRole('button', { name: 'वापस लें' }).waitFor({ timeout: 2000 });
  const lang = await hp.evaluate(() => document.querySelector('uplozo-card').lang);
  if (lang !== 'hi') throw new Error('card lang is ' + lang);
  await c.screenshot({ path: 'tests/e2e/sheet/hindi-card.png' });
  return r;
});
await check('Hindi: "जेपीजी, 20 केबी से कम" makes a signature under 20 KB', async () => {
  await hp.setInputFiles('#sig', join(FIX, 'signature.png'));
  // A 9 KB signature trips the "may be hard to read" check, which waits for the user.
  const use = hp.locator('uplozo-card .card').getByRole('button', { name: 'फिर भी इस्तेमाल करें' });
  await use.waitFor({ timeout: 15000 }).then(() => use.click()).catch(() => {});
  const r = await hp.waitForFunction(() => window.__results.sig, null, { timeout: 20000 }).then(() => hp.evaluate(() => window.__results.sig));
  if (r.kb > 20 || r.type !== 'image/jpeg') throw new Error(JSON.stringify(r));
  return r;
});
await check('Hindi: settings and popup pages switch to Hindi', async () => {
  const pg = await ctx.newPage();
  await pg.goto(`chrome-extension://${extId}/options.html`);
  await pg.getByText('सामान्य').waitFor({ timeout: 3000 });
  const lang = await pg.evaluate(() => document.documentElement.lang);
  await pg.screenshot({ path: 'tests/e2e/sheet/settings-hindi.png', fullPage: true });
  await pg.close();
  if (lang !== 'hi') throw new Error('html lang ' + lang);
  return 'ok';
});
await hp.close();
await setSettings({ language: 'auto', autoHideMs: 1500 });

const ap = await ctx.newPage();
await ap.goto('http://localhost:8123/');
await ap.waitForTimeout(500);
const acard = ap.locator('uplozo-card .card');
const tabId = await sw.evaluate(async () => (await chrome.tabs.query({ url: 'http://localhost:8123/' })).map((t) => t.id));

await check('screen readers: the fix is announced in a live region that stays on the page', async () => {
  await ap.setInputFiles('#photo', join(FIX, 'big-photo.jpg'));
  await acard.getByText('Fixed for this field').waitFor({ timeout: 20000 });
  await ap.waitForTimeout(200);
  const said = await live(ap);
  if (!/Fixed for this field/.test(said) || !/Alt\+Shift\+U/.test(said)) throw new Error('live region: ' + said);
  return said;
});

await check('keyboard: Alt+Shift+U moves focus to the card; the card stays open while focused', async () => {
  await sw.evaluate(async (ids) => { for (const id of ids) await chrome.tabs.sendMessage(id, { type: 'uplozo:focus-card' }).catch(() => {}); }, tabId);
  await ap.waitForTimeout(100);
  const focused = await ap.evaluate(() => { const c = document.querySelector('uplozo-card'); const a = c.shadowRoot.activeElement; return document.activeElement === c && a ? a.textContent.trim() : null; });
  if (!focused) throw new Error('focus did not move into the card');
  await ap.waitForTimeout(2500); // longer than the 1.5 s auto-hide
  if (!(await acard.count())) throw new Error('card hid while it had focus');
  return 'focused "' + focused + '", still open after 2.5 s';
});

await check('keyboard: Escape closes the card and focus goes back to where the user was', async () => {
  await ap.focus('#photo');
  await sw.evaluate(async (ids) => { for (const id of ids) await chrome.tabs.sendMessage(id, { type: 'uplozo:focus-card' }).catch(() => {}); }, tabId);
  await ap.waitForTimeout(100);
  await ap.keyboard.press('Escape');
  await ap.waitForTimeout(100);
  const after = await ap.evaluate(() => ({ cards: document.querySelector('uplozo-card').shadowRoot.querySelectorAll('.card').length, focus: document.activeElement && document.activeElement.id }));
  if (after.cards || after.focus !== 'photo') throw new Error(JSON.stringify(after));
  return after;
});

await check('keyboard: a question card takes focus on "Fix it"; Escape keeps the original', async () => {
  await ap.setInputFiles('#nolimits', join(FIX, 'IMG_2041.HEIC'));
  await acard.getByText('What is this file for?').waitFor({ timeout: 8000 });
  await ap.waitForTimeout(100);
  const f = await ap.evaluate(() => document.querySelector('uplozo-card').shadowRoot.activeElement?.textContent);
  if (f !== 'Fix it') throw new Error('focused: ' + f);
  const v = await axe(ap, true);
  if (v.length) throw new Error('axe on the question card: ' + v.join('; '));
  await ap.keyboard.press('Escape');
  const r = await ap.waitForFunction(() => window.__results.nolimits, null, { timeout: 5000 }).then(() => ap.evaluate(() => window.__results.nolimits));
  if (!/heic/i.test(r.name)) throw new Error('expected the original: ' + JSON.stringify(r));
  return 'focus on Fix it; axe clean; original kept';
});

await check('auto-hide: the fix card hides after the set time when not hovered or focused', async () => {
  await ap.setInputFiles('#photo', []);
  await ap.setInputFiles('#photo', join(FIX, 'big-photo.jpg'));
  await acard.getByText('Fixed for this field').waitFor({ timeout: 20000 });
  await ap.mouse.move(5, 5);
  await ap.waitForTimeout(2300);
  if (await acard.count()) throw new Error('still showing after 2.3 s with a 1.5 s setting');
  return 'hidden';
});

await check('axe (WCAG 2.1 AA): fix card with preview open, warning card, error card', async () => {
  await setSettings({ autoHideMs: 0 });
  await ap.reload(); await ap.waitForTimeout(400);
  const out = [];
  await ap.setInputFiles('#photo', join(FIX, 'big-photo.jpg'));
  await acard.getByText('Fixed for this field').waitFor({ timeout: 20000 });
  await acard.getByRole('button', { name: 'Preview' }).click();
  await ap.waitForTimeout(400);
  out.push(...(await axe(ap, true)).map((x) => 'fixed: ' + x));
  await ap.setInputFiles('#tiny', join(FIX, 'big-photo.jpg'));
  await acard.getByText('This file may look worse').or(acard.getByText('This file will be very small')).waitFor({ timeout: 20000 });
  out.push(...(await axe(ap, true)).map((x) => 'warning: ' + x));
  await acard.getByRole('button', { name: 'Use anyway' }).click();
  await ap.setInputFiles('#cert', join(FIX, 'old-form.doc'));
  await acard.getByText('Got it').waitFor({ timeout: 8000 }).catch(() => {});
  if (await acard.count()) out.push(...(await axe(ap, true)).map((x) => 'error: ' + x));
  if (out.length) throw new Error(out.join(' || '));
  return 'no violations';
});
await check('axe (WCAG 2.1 AA) + keyboard: name-and-date card, English and Hindi, light and dark', async () => {
  await setSettings({ autoHideMs: 0, photoName: '' });
  const pg = await ctx.newPage();
  const sc = pg.locator('uplozo-card .card');
  const out = [];
  for (const [lang, scheme] of [['en', 'light'], ['hi', 'dark']]) {
    await setSettings({ language: lang });
    await pg.emulateMedia({ colorScheme: scheme });
    await pg.goto('http://localhost:8123/portals.html'); await pg.waitForTimeout(400);
    await pg.setInputFiles('#stamp-photo', join(FIX, 'dated-photo.jpg'));
    await sc.locator('input[type=date]').waitFor({ timeout: 15000 });
    await pg.waitForTimeout(300);
    out.push(...(await axe(pg, true)).map((x) => lang + '/' + scheme + ': ' + x));
    // Focus starts in the name field (empty), and the card is a labelled dialog.
    const f = await pg.evaluate(() => { const c = document.querySelector('uplozo-card'); const a = c.shadowRoot.activeElement; const card = c.shadowRoot.querySelector('.card'); return { focused: a && a.dataset.a, role: card.getAttribute('role'), label: card.getAttribute('aria-label') }; });
    if (f.focused !== 'name' || f.role !== 'dialog' || !f.label) out.push(lang + ': focus/role ' + JSON.stringify(f));
    if (lang === 'en') {
      // Pressing "Add and fix" with no name: an error tied to the field, focus moves there, nothing is fixed yet.
      await sc.locator('input[type=text]').fill('');
      await sc.getByRole('button', { name: 'Add and fix' }).click();
      const e = await pg.evaluate(() => { const r = document.querySelector('uplozo-card').shadowRoot; const n = r.querySelector('[data-a=name]'); return { focused: r.activeElement && r.activeElement.dataset.a, invalid: n.getAttribute('aria-invalid'), msg: r.getElementById(n.getAttribute('aria-describedby')).textContent, alert: r.querySelector('[role=alert]').textContent }; });
      if (e.focused !== 'name' || e.invalid !== 'true' || !/Enter your name/.test(e.msg)) out.push('en: empty name ' + JSON.stringify(e));
      out.push(...(await axe(pg, true)).map((x) => 'en/error state: ' + x));
      // Escape = without name and date: the photo goes on as before (this one already fits, so unchanged), no strip.
      await sc.locator('input[type=text]').press('Escape');
      await pg.waitForFunction(() => window.__results['stamp-photo'], null, { timeout: 30000 });
      const got = await pg.evaluate(() => window.__results['stamp-photo']);
      if (!got.accepted || got.name !== 'dated-photo.jpg') out.push('en: after Escape ' + JSON.stringify(got));
    } else {
      const title = await sc.locator('#uz-st').innerText();
      if (!/नाम/.test(title)) out.push('hi: title not in Hindi: ' + title);
    }
  }
  await pg.close();
  await setSettings({ language: 'en' });
  if (out.length) throw new Error(out.join(' || '));
  return 'no violations; focus, errors and Escape work';
});
await check('axe (WCAG 2.1 AA): password card (and its wrong-password state), page choice, add-files card', async () => {
  await setSettings({ autoHideMs: 0 });
  const pg = await ctx.newPage();
  const c = pg.locator('uplozo-card .card');
  const out = [];
  await pg.goto('http://localhost:8123/portals.html'); await pg.waitForTimeout(400);
  await pg.setInputFiles('#aadhaar-jpg', join(FIX, 'e-aadhaar-locked.pdf'));
  await c.getByText('Enter the PDF password').waitFor({ timeout: 15000 });
  const focus = await pg.evaluate(() => document.querySelector('uplozo-card').shadowRoot.activeElement?.dataset.a);
  if (focus !== 'pw') out.push('focus not in the password field: ' + focus);
  out.push(...(await axe(pg, true)).map((x) => 'password: ' + x));
  await c.getByLabel('Password', { exact: true }).fill('wrong');
  await c.getByLabel('Password', { exact: true }).press('Enter');
  await c.getByText('That password didn’t work').waitFor({ timeout: 15000 });
  out.push(...(await axe(pg, true)).map((x) => 'wrong password: ' + x));
  await c.getByLabel('Password', { exact: true }).fill('ASHA1999');
  await c.getByRole('button', { name: 'Unlock and fix' }).click();
  await c.getByText('Which page should be the picture?').waitFor({ timeout: 20000 });
  out.push(...(await axe(pg, true)).map((x) => 'page choice: ' + x));
  await c.getByRole('button', { name: 'Upload original' }).click();
  await pg.setInputFiles('#marks-one', join(FIX, 'marks-10th.pdf'));
  await c.getByText('Add your other documents?').waitFor({ timeout: 15000 });
  out.push(...(await axe(pg, true)).map((x) => 'add files: ' + x));
  await pg.close();
  if (out.length) throw new Error(out.join(' || '));
  return 'no violations';
});
await setSettings({ autoHideMs: 15000 });
await ap.close();

await check('axe (WCAG 2.1 AA): popup, settings and welcome pages, in English and Hindi', async () => {
  const out = [];
  for (const lang of ['en', 'hi']) {
    await setSettings({ language: lang });
    for (const p of ['popup.html', 'options.html', 'welcome.html']) {
      const pg = await ctx.newPage();
      await pg.goto(`chrome-extension://${extId}/${p}`);
      await pg.waitForTimeout(400);
      out.push(...(await axe(pg)).map((x) => lang + ' ' + p + ': ' + x));
      await pg.close();
    }
  }
  await setSettings({ language: 'auto' });
  if (out.length) throw new Error(out.join(' || '));
  return 'no violations';
});

await check('a second copy of the script in the same page does nothing (no double fixing)', async () => {
  const pg = await ctx.newPage();
  await pg.goto('http://localhost:8123/');
  await pg.waitForTimeout(400);
  await sw.evaluate(async () => { const [tb] = await chrome.tabs.query({ url: 'http://localhost:8123/' }); await chrome.scripting.executeScript({ target: { tabId: tb.id }, files: ['content.js'] }); });
  if (!(await pg.evaluate(() => true))) throw new Error('page gone');
  await pg.evaluate(() => { window.__seen = 0; document.getElementById('photo').addEventListener('change', () => window.__seen++); });
  await pg.setInputFiles('#photo', join(FIX, 'big-photo.jpg'));
  await pg.locator('uplozo-card .card').getByText('Fixed for this field').waitFor({ timeout: 20000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(() => ({ seen: window.__seen, cards: document.querySelectorAll('uplozo-card').length, kb: Math.round(document.getElementById('photo').files[0].size / 1024) }));
  await pg.close();
  if (r.seen !== 1 || r.cards !== 1) throw new Error(JSON.stringify(r));
  return r;
});

await check('popup and settings pages open without errors', async () => {
  const errs = [];
  for (const p of ['popup.html', 'options.html', 'welcome.html']) {
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => errs.push(p + ': ' + e.message));
    await pg.goto(`chrome-extension://${extId}/${p}`);
    await pg.waitForTimeout(500);
    await pg.close();
  }
  if (errs.length) throw new Error(errs.join('; '));
  return 'ok';
});

// ---- v0.6: error reports, feedback, community rules ----
const flushNow = () => sw.evaluate(() => self.__uplozo.flush());
const events = () => api.posts.filter((p) => p.path === '/v1/events').flatMap((p) => p.json.events);
const rp = await ctx.newPage();

await check('error report: a failure is reported with its code, file type and size range, and no site name by default', async () => {
  await setSettings({ telemetry: true, shareSites: false, autoHideMs: 15000 });
  await sw.evaluate(() => chrome.storage.local.remove('tq'));
  await rp.goto('http://portal.test:8123/'); await rp.waitForTimeout(400);
  await rp.setInputFiles('#cert', join(FIX, 'old-form.doc'));
  await rp.locator('uplozo-card .card').getByText('Got it').waitFor({ timeout: 8000 });
  await rp.waitForTimeout(300);
  const r = await flushNow();
  const e = events().find((x) => x.code === 'oldOffice');
  if (!r.sent || !e) throw new Error('not sent: ' + JSON.stringify(r) + ' ' + JSON.stringify(events()));
  if (e.host || e.field || e.siteText) throw new Error('site details sent without permission: ' + JSON.stringify(e));
  if (e.class !== 'unsupported' || e.kind !== 'legacy' || e.size !== '0-50 KB') throw new Error(JSON.stringify(e));
  const batch = api.posts[api.posts.length - 1].json;
  if (!batch.version || !batch.browser) throw new Error('no version/browser: ' + JSON.stringify(batch));
  return e;
});

await check('error report: with "include site names" on, the site name and the site\u2019s own error text come along', async () => {
  await setSettings({ shareSites: true });
  // Only reports sent from here on: earlier tests' reports may already have gone out on the 30-second timer.
  const sentBefore = api.posts.length;
  await rp.goto('http://portal.test:8123/errors.html'); await rp.waitForTimeout(400);
  await rp.setInputFiles('#vague', join(FIX, 'medium-photo.jpg'));
  await rp.locator('uplozo-card .card').getByText('The site didn\u2019t accept the file').waitFor({ timeout: 10000 });
  await rp.waitForTimeout(300);
  await flushNow();
  const e = api.posts.slice(sentBefore).filter((p) => p.path === '/v1/events').flatMap((p) => p.json.events).find((x) => x.code === 'siteVague' && x.host);
  if (!e || e.host !== 'portal.test' || e.field !== 'docimg' || !/Invalid file size/.test(e.siteText || '')) throw new Error(JSON.stringify(e));
  return e;
});

await check('rule learning: a limit read from a site\u2019s error is reported for that site and field (only with site names on)', async () => {
  await rp.setInputFiles('#inline', join(FIX, 'medium-photo.jpg'));
  await rp.waitForFunction(() => window.__results.inline && window.__results.inline.accepted, null, { timeout: 20000 });
  await rp.waitForTimeout(300);
  await flushNow();
  const e = events().find((x) => x.type === 'rule' && x.host === 'portal.test');
  if (!e || e.field !== 'photo' || e.rule.sizeKB.min !== 20 || e.rule.sizeKB.max !== 50) throw new Error(JSON.stringify(e));
  return e;
});

await check('reports off: nothing is sent and the queue is emptied', async () => {
  await setSettings({ telemetry: false });
  const before = api.posts.length;
  await rp.goto('http://portal.test:8123/'); await rp.waitForTimeout(400);
  await rp.setInputFiles('#cert', []);
  await rp.setInputFiles('#cert', join(FIX, 'old-form.doc'));
  await rp.locator('uplozo-card .card').getByText('Got it').waitFor({ timeout: 8000 });
  await rp.waitForTimeout(300);
  const r = await flushNow();
  const q = await sw.evaluate(async () => (await chrome.storage.local.get('tq')).tq || []);
  if (api.posts.length !== before || q.length) throw new Error(JSON.stringify({ r, q: q.length, posts: api.posts.length - before }));
  await setSettings({ telemetry: true });
  return 'nothing sent';
});

await check('community rules: limits learned from other users fix a field that shows none, without asking', async () => {
  api.rules = { version: 'test-1', rules: [{ id: 'r42', host: 'portal.test', field: 'attachment', rule: { types: ['image/jpeg'], sizeKB: { min: 20, max: 50 } } }, { id: 'bad', host: 'portal.test', field: 'x', rule: { sizeKB: { min: 900, max: 1 } } }] };
  const sync = await sw.evaluate(() => self.__uplozo.syncRules());
  if (sync.rules !== 1) throw new Error('validation should keep 1 rule: ' + JSON.stringify(sync));
  await rp.goto('http://portal.test:8123/'); await rp.waitForTimeout(500);
  await rp.setInputFiles('#nolimits', join(FIX, 'big-photo.jpg'));
  const c = rp.locator('uplozo-card .card');
  await c.getByText('Learned from other users on this site').waitFor({ timeout: 20000 });
  const r = await rp.evaluate(() => window.__results.nolimits);
  if (!(r.kb >= 20 && r.kb <= 50)) throw new Error(JSON.stringify(r));
  return r;
});

await check('community rules: Undo tells the server this rule may be wrong (rule id only, with site names on)', async () => {
  await rp.locator('uplozo-card .card').getByRole('button', { name: 'Undo' }).click();
  await rp.waitForTimeout(300);
  await flushNow();
  const e = events().find((x) => x.type === 'rule_outcome' && x.ruleId === 'r42');
  if (!e || e.good !== false || e.code !== 'undo') throw new Error(JSON.stringify(events().filter((x) => x.type === 'rule_outcome')));
  return e;
});

await check('"Not right?" on the fix card sends a report with the fix\u2019s numbers, never the file', async () => {
  await rp.setInputFiles('#photo', join(FIX, 'big-photo.jpg'));
  const c = rp.locator('uplozo-card .card');
  await c.getByText('Fixed for this field').waitFor({ timeout: 20000 });
  await c.getByRole('button', { name: 'Not right?' }).click();
  await c.getByLabel('It looks bad or unreadable').check();
  await c.getByLabel(/Anything else/).fill('Face too dark. My roll no 2024001234');
  await c.getByRole('button', { name: 'Send' }).click();
  await c.getByText(/Thanks\. Your report was sent/).waitFor({ timeout: 5000 });
  await rp.waitForTimeout(500);
  const f = api.posts.filter((p) => p.path === '/v1/feedback').pop();
  if (!f) throw new Error('no feedback post');
  const j = f.json;
  if (j.category !== 'looks_bad' || j.host !== 'portal.test' || j.fix.toType !== 'JPG' || !(j.fix.toKB <= 50) || /2024001234/.test(f.raw)) throw new Error(f.raw);
  return { category: j.category, host: j.host, fix: j.fix, text: j.text };
});

await check('"Report a problem" page sends a report (from the toolbar menu link)', async () => {
  const pg = await ctx.newPage();
  await pg.goto(`chrome-extension://${extId}/feedback.html?host=www.portal.test`);
  await pg.waitForTimeout(300);
  if ((await pg.inputValue('#site')) !== 'portal.test') throw new Error('site not prefilled');
  await pg.getByLabel('Uplozo didn\u2019t fix a file it should have').check();
  await pg.fill('#text', 'The signature field on step 4 was not caught.');
  await pg.fill('#email', 'tester@example.com');
  await pg.click('#send');
  await pg.getByText('Sent. Thank you!').waitFor({ timeout: 5000 });
  const v = await axe(pg);
  await pg.close();
  const f = api.posts.filter((p) => p.path === '/v1/feedback').pop().json;
  if (f.category !== 'not_caught' || f.email !== 'tester@example.com' || f.host !== 'portal.test') throw new Error(JSON.stringify(f));
  if (v.length) throw new Error('axe: ' + v.join('; '));
  return { category: f.category, host: f.host };
});

await check('privacy of reports: no file names, no page addresses, no long numbers in anything sent', async () => {
  const all = api.posts.map((p) => p.raw).join('\n');
  const leaks = ['big-photo', 'medium-photo', 'old-form', 'IMG_2041', 'signature.png', 'http://', 'https://', 'localhost:8123', '2024001234', 'C:\\\\', '/home/'].filter((x) => all.includes(x));
  if (leaks.length) throw new Error('found in reports: ' + leaks.join(', '));
  return api.posts.length + ' requests checked';
});
await setSettings({ shareSites: false, autoHideMs: 15000 });
await rp.close();

await check('privacy: the extension made no network requests during the whole run', async () => {
  if (outside.length) throw new Error(outside.slice(0, 5).join(', '));
  return 'none';
});

await page.screenshot({ path: 'tests/e2e/last-page.png', fullPage: true });
await ctx.close();
server.close();
apiServer.close();

let fail = 0;
for (const r of results) {
  if (!r.ok) fail++;
  console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + ' (' + r.ms + ' ms)\n     ' + (typeof r.detail === 'string' ? r.detail : JSON.stringify(r.detail)));
}
console.log(`\n${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
