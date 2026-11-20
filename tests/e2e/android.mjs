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
async function open({ mode = 'picker', accept = [], picks = [], lang = 'en', width = 390, preset = null, multiple = false, guideSeen = false, recent = [], extra = {}, sites = [] } = {}) {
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
  await page.addInitScript(({ mode, accept, files, lang, preset, multiple, guideSeen, recent, extra, sites }) => {
    window.__delivered = null; window.__picks = files; window.__recent = recent.slice(); window.__picked = 0;
    if (guideSeen) try { localStorage.setItem('uz.guideSeen', 'true'); } catch {}
    window.UplozoAndroid = {
      launchInfo: () => JSON.stringify({ mode, lang, sdk: 34, app: '0.1.0-test', camera: true, accept, multiple, ...(preset && { preset }), ...extra }),
      openBrowser: (u) => { window.__opened = u; }, recentSites: () => JSON.stringify(sites), clearBrowsing: () => { window.__clearedBrowsing = true; },
      rememberSiteRule: (host, key, rule) => { window.__siteRule = { host, key, rule }; },
      pick: (id, acc, many) => { window.__picked++; window.__pickedMany = many; window.__pickAcc = JSON.parse(acc); setTimeout(() => window.uz.native('picked', { requestId: id, files: window.__picks }), 10); },
      shareMany: (n, m, b) => { window.__sharedMany = JSON.parse(n); },
      takePhoto: (id) => { window.__camera = (window.__camera || 0) + 1; setTimeout(() => window.uz.native('picked', { requestId: id, files: window.__noCameraPhoto ? [] : [{ id: 'big-photo.jpg', name: 'photo-20261110-101500.jpg', size: 6533937, mime: 'image/jpeg' }] }), 10); },
      readScreenshot: (id) => setTimeout(() => window.uz.native('ocrDone', window.__ocrText == null ? { requestId: id, cancelled: true } : { requestId: id, ok: true, text: window.__ocrText }), 30),
      setClipboardCheck: (on) => { window.__clipOn = on; }, pageReady: () => { window.__ready = true; },
      recentAdd: (name, b64) => { const id = 'r' + (100000 + window.__recent.length); window.__recent.unshift({ id, name, size: atob(b64).length, mime: /\.pdf$/i.test(name) ? 'application/pdf' : 'image/jpeg', time: Date.now() }); return id; },
      recentList: () => JSON.stringify(window.__recent),
      recentDelete: (id) => { window.__recent = id === 'all' ? [] : window.__recent.filter((f) => f.id !== id); },
      recentUse: (ids) => { window.__delivered = { recent: JSON.parse(ids) }; },
      recentShare: (ids) => { window.__sharedRecent = JSON.parse(ids); },
      deliver: (names, mimes, b64) => { window.__delivered = { names: JSON.parse(names), mimes: JSON.parse(mimes), b64: JSON.parse(b64) }; },
      deliverOriginals: (ids) => { window.__delivered = { originals: JSON.parse(ids) }; },
      save: (name, mime, b64) => { window.__saved = { name, mime, len: atob(b64).length }; },
      share: () => {}, toast: () => {}, cancel: () => {},
      backToForm: () => { window.__back = true; },
      addTile: () => { window.__tileAsked = (window.__tileAsked || 0) + 1; setTimeout(() => window.uz.native('tileAdded', { ok: !window.__tileRefuse }), 10); },
      keep: (name, mime, b64) => { (window.__kept = window.__kept || []).push({ name, mime, len: atob(b64).length }); setTimeout(() => window.uz.native('kept', { ok: true, where: mime.startsWith('image/') ? 'pictures' : 'downloads' }), 20); },
      nativeFix: () => {},
    };
  }, { mode, accept, files, lang, preset, multiple, guideSeen, recent, extra, sites });
  await page.goto(ORIGIN + '/assets/www/app.html');
  await page.waitForSelector('#go, #use, #share');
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
  await page.click('#go'); await page.waitForSelector('#use', { timeout: 90000 });
  const says = await page.evaluate(() => document.body.innerText);
  ok(/on this phone/.test(says) && !/this computer/.test(says), 'the result says "on this phone", not "on this computer"');
  await page.click('#use');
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

console.log('Quality warning when a picture had to lose detail');
{
  const { page, ctx } = await open({ picks: ['big-photo.jpg'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.click('[data-p="custom"]');
  await page.selectOption('[data-c="fmt"]', 'image/jpeg');
  await page.fill('[data-c="max"]', '6');
  await page.click('#go');
  await page.waitForSelector('#use, .card.err', { timeout: 90000 });
  ok(await page.$('.done .note.warn') !== null, 'warns that the file may look worse or is very small');
  await ctx.close();
}

console.log('Photo switches: white background, name and date');
{
  const { page, ctx } = await open({ picks: ['dated-photo.jpg'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.click('[data-p="photo"]');
  ok(await page.$('#ow') !== null && await page.$('#os') !== null, 'Photo preset shows the two switches');
  await page.click('[data-p="sig"]');
  ok(!(await page.$('#ow')), 'other presets don\'t');
  await page.click('[data-p="photo"]');
  await page.check('#os');
  await page.click('#go');
  await page.waitForSelector('#sn');
  ok(await page.$eval('#sd', (e) => /^\d{4}-\d{2}-\d{2}$/.test(e.value)), 'asks for the name, with the photo\'s date filled in');
  await page.fill('#sn', 'Asha Verma'); await page.click('.sheet #ok');
  await page.waitForSelector('#use', { timeout: 90000 });
  ok((await page.textContent('.done')).toLowerCase().includes('name'), 'result says the name and date were added');
  await page.click('#again');
  await page.click('#pick'); await page.waitForSelector('.files li');
  ok(await page.isChecked('#os'), 'switch remembered');
  await ctx.close();
}

console.log('Several photos at once (app mode)');
{
  const { page, ctx } = await open({ mode: 'app', guideSeen: true, picks: ['big-photo.jpg', 'medium-photo.jpg'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  ok(await page.evaluate(() => window.__pickedMany === true), 'picker allows several files');
  await page.click('[data-p="jpg"]');
  await page.click('#go');
  await page.waitForSelector('#share', { timeout: 90000 });
  ok((await page.$$('.done .item')).length === 2, 'two fixed files shown');
  await page.waitForSelector('#kept b', { timeout: 10000 });
  ok((await page.evaluate(() => window.__kept.length)) === 2, 'both copies kept');
  await page.click('#share');
  ok((await page.evaluate(() => window.__sharedMany || [])).length === 2, 'Share sends both');
  await ctx.close();
}

console.log('Several files that are not pictures and not one PDF');
{
  const { page, ctx } = await open({ mode: 'app', guideSeen: true, picks: ['big-photo.jpg', 'resume-text.docx'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.click('[data-p="small"]');
  await page.click('#go');
  await page.waitForSelector('.card.err');
  ok((await page.textContent('.card.err')).includes('PDF'), 'explains: one file, or PDF');
  await ctx.close();
}

console.log('Recently fixed files');
{
  const { page, ctx } = await open({ accept: ['image/jpeg'], picks: ['big-photo.jpg'] });
  ok(!(await page.$('.recent')), 'nothing listed at first');
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.click('[data-p="photo"]');
  await page.click('#go'); await page.waitForSelector('#use', { timeout: 90000 });
  ok((await page.evaluate(() => window.__recent.length)) === 1, 'fixed file remembered');
  await page.click('#again');
  await page.waitForSelector('.recent li');
  ok((await page.textContent('.recent')).includes('today'), 'listed on the home screen');
  await page.click('[data-ru]');
  ok((await page.evaluate(() => window.__delivered && window.__delivered.recent)).length === 1, 'Use hands it straight to the form');
  await page.click('#rclear');
  ok(!(await page.$('.recent')), 'Clear removes them');
  await ctx.close();
  const p2 = await open({ accept: ['application/pdf'], recent: [{ id: 'r1', name: 'photo.jpg', size: 30000, mime: 'image/jpeg', time: Date.now() }] });
  ok(!(await p2.page.$('.recent')), 'a PDF-only form doesn\'t list photos');
  await p2.ctx.close();
}

console.log('Home-screen shortcut and "Not right?"');
{
  const { page, ctx } = await open({ mode: 'app', preset: 'sig', picks: ['signature-photo.jpg'] });
  await page.waitForSelector('.files li');
  ok(await page.evaluate(() => window.__picked === 1), 'shortcut opens the file picker straight away');
  ok(!(await page.$('.sheet')), 'no guide in the way');
  ok(await page.$eval('[data-p="sig"]', (b) => b.getAttribute('aria-checked') === 'true'), 'Signature preset chosen');
  await page.click('#go'); await page.waitForSelector('#share', { timeout: 90000 });
  const href = await page.$eval('a[href^="mailto:"]', (a) => a.href);
  const body = decodeURIComponent(href.split('body=')[1]);
  ok(href.startsWith('mailto:uplozo@globlly.com') && body.includes('140 × 60'), '"Not right?" email has the limits and result');
  ok(!body.includes('signature-photo'), 'and never the file name');
  // Seen on a phone: switching the language reloads the page, which used to open the file picker again.
  await page.click('#gear'); await page.selectOption('#lg', 'hi');
  await page.waitForSelector('#go, #use, #share'); await page.waitForTimeout(500);
  ok(await page.evaluate(() => window.__picked === 0), 'changing the language does not open the file picker again (the counter starts at 0 on the reloaded page)');
  ok(await page.evaluate(() => /[\u0900-\u097F]/.test(document.body.innerText)), 'and the screen is in Hindi');
  await ctx.close();
}

console.log('Read limits from a screenshot');
{
  const { page, ctx } = await open({ picks: ['big-photo.jpg'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  ok((await page.textContent('#shotmsg')).includes('screenshot'), 'tip says to take a screenshot first');
  await page.evaluate(() => { window.__ocrText = 'Online Application Form\nUpload your photograph\nFormat: JPG only\nSize between 15 KB and 40 KB\nDimensions 350 x 450 pixels'; });
  await page.click('#shot');
  await page.waitForSelector('.parsed b');
  ok((await page.textContent('.parsed')).includes('350 × 450'), 'one upload: limits used straight away');
  await fixAndUse(page);
  ok(JSON.stringify(await jpegSize(page)) === '[350,450]', 'fixed to the screenshot\'s pixels');
  await ctx.close();
}
{
  const { page, ctx } = await open({ picks: ['signature-photo.jpg'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.evaluate(() => { window.__ocrText = 'Instructions for uploading\nPhotograph: JPG, 20 KB to 50 KB, 200 x 230 pixels\nSignature: JPG, 10 KB to 20 KB, 140 x 60 pixels'; });
  await page.click('#shot');
  await page.waitForSelector('.choices');
  ok((await page.$$('.choices [data-ch]')).length === 2, 'photo and signature in one screenshot: asks which');
  await page.click('.choices [data-ch="1"]');
  ok((await page.textContent('.parsed')).includes('140 × 60'), 'signature limits chosen');
  ok(!(await page.$('.choices')), 'question goes away');
  await page.evaluate(() => { window.__ocrText = 'Welcome to the portal. Click here to login.'; });
  await page.click('#shot');
  await page.waitForFunction(() => /No upload limits/.test(document.querySelector('#shotmsg').textContent));
  ok(true, 'screenshot without limits is explained');
  await page.evaluate(() => { window.__ocrText = null; });
  await page.click('#shot');
  await page.waitForFunction(() => !document.querySelector('#shot').disabled);
  ok((await page.textContent('.parsed')).includes('140 × 60'), 'cancelling the picker changes nothing');
  await ctx.close();
}
{
  const { page, ctx } = await open({ accept: ['application/pdf'], picks: ['small-cert.pdf'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.evaluate(() => { window.__ocrText = 'Photograph: JPG, 20 KB to 50 KB\nCaste certificate: PDF only, maximum 300 KB'; });
  await page.click('#shot');
  await page.waitForSelector('.parsed b');
  ok(!(await page.$('.choices')) && (await page.textContent('.parsed')).includes('300 KB'), 'PDF-only form: the PDF part is used without asking');
  await ctx.close();
}

console.log('Copied instructions');
{
  const { page, ctx } = await open({ picks: ['big-photo.jpg'] });
  ok(await page.evaluate(() => window.__ready === true && window.__clipOn === true), 'asks Android to check the clipboard');
  await page.evaluate(() => window.uz.native('clip', { text: 'Your OTP is 482913. Do not share it.' }));
  ok(!(await page.$('.clip')), 'ordinary copied text is ignored');
  await page.evaluate(() => window.uz.native('clip', { text: 'Photo should be in JPG format of size 20 KB to 50 KB and 200 x 230 pixels' }));
  await page.waitForSelector('.clip');
  ok((await page.textContent('.clip')).includes('20–50 KB'), 'offers the copied limits');
  await page.click('.clip [data-cl="0"]');
  ok(!(await page.$('.clip')) && (await page.textContent('.parsed')).includes('200 × 230'), 'Use applies them');
  await page.evaluate(() => window.uz.native('clip', { text: 'Signature 10 KB to 20 KB' }));
  ok(!(await page.$('.clip')), 'not offered again while instructions are already in use');
  await page.click('#gear'); await page.uncheck('#cb');
  ok(await page.evaluate(() => window.__clipOn === false), 'can be turned off in Settings');
  await ctx.close();
}

console.log('My presets');
{
  const { page, ctx } = await open({ picks: ['big-photo.jpg'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  await page.click('[data-p="custom"]');
  await page.selectOption('[data-c="fmt"]', 'image/jpeg');
  await page.fill('[data-c="min"]', '30'); await page.fill('[data-c="max"]', '60');
  await page.fill('[data-c="w"]', '300'); await page.fill('[data-c="h"]', '400');
  await page.click('#savep'); await page.fill('#pn', 'SSC photo'); await page.click('.sheet #ok');
  await page.waitForSelector('.chip.mine');
  ok(await page.$eval('.chip.mine', (b) => b.getAttribute('aria-checked') === 'true' && b.textContent.includes('SSC photo') && b.textContent.includes('300 × 400')), 'saved and selected');
  await page.reload(); await page.waitForSelector('#go');
  ok(await page.$eval('.chip.mine', (b) => b.getAttribute('aria-checked') === 'true'), 'still there next time');
  await page.click('#pick'); await page.waitForSelector('.files li');
  await fixAndUse(page);
  ok(JSON.stringify(await jpegSize(page)) === '[300,400]', 'fixes with my preset');
  await page.click('#gear');
  await page.click('[data-mp]');
  await page.click('#cx');
  ok(!(await page.$('.chip.mine')), 'removed in Settings');
  await ctx.close();
  const p2 = await open({ accept: ['application/pdf'] });
  await p2.page.evaluate(() => localStorage.setItem('uz.myPresets', JSON.stringify([{ id: 'a', name: 'SSC photo', rule: { types: ['image/jpeg'], sizeKB: { max: 50 } } }])));
  await p2.page.reload(); await p2.page.waitForSelector('#go');
  ok(!(await p2.page.$('.chip.mine')), 'a photo preset is hidden on a PDF-only form');
  await p2.ctx.close();
}

console.log('Uplozo browser: the page script reads the tapped field\'s limits');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { window.UplozoPage = { field: (j) => { (window.__fields = window.__fields || []).push(JSON.parse(j)); } }; });
  await page.addInitScript({ path: 'android/app/src/main/assets/inject/page.js' });
  await page.route('https://forms.example.in/**', (r) => r.fulfill({ contentType: 'text/html', body: readFileSync('site/try/index.html') }));
  await page.goto('https://forms.example.in/apply');
  page.on('filechooser', (fc) => fc.setFiles([]).catch(() => {}));
  await page.click('#photo');
  await page.waitForFunction(() => window.__fields && window.__fields.length === 1);
  const f1 = await page.evaluate(() => window.__fields[0]);
  ok(f1.host === 'forms.example.in' && f1.key === 'photo', 'reports the site and the field');
  ok(f1.rule.sizeKB && f1.rule.sizeKB.min === 20 && f1.rule.sizeKB.max === 50 && f1.rule.pixels && f1.rule.pixels.width === 200, 'reads 20–50 KB and 200 × 230 from the help text');
  await page.click('label[for="aadhaar"]');
  await page.waitForFunction(() => window.__fields.length === 2);
  const f2 = await page.evaluate(() => window.__fields[1]);
  ok(f2.key === 'aadhaar' && f2.rule.types.includes('application/pdf') && f2.rule.sizeKB.max === 500, 'tapping the label works too (PDF, 500 KB)');
  await page.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/png'; i.name = 'hidden-upload'; document.body.append(i); i.style.display = 'none'; document.body.insertAdjacentHTML('beforeend', '<button id="fancy">Upload</button>'); document.getElementById('fancy').onclick = () => i.click(); });
  await page.click('#fancy');
  await page.waitForFunction(() => window.__fields.length === 3);
  ok((await page.evaluate(() => window.__fields[2].key)) === 'hidden-upload', 'a styled button that opens a hidden field is caught');
  await ctx.close();
}

console.log('Uplozo browser: the field\'s limits are used automatically');
{
  const field = { host: 'forms.example.in', key: 'photo', label: 'Photograph', rule: { types: ['image/jpeg'], sizeKB: { min: 20, max: 50 }, pixels: { width: 200, height: 230, mode: 'exact' }, kind: 'photo' }, confidence: 0.6, source: 'text' };
  const { page, ctx } = await open({ accept: ['image/jpeg'], picks: ['big-photo.jpg'], extra: { site: 'forms.example.in', field } });
  await page.waitForSelector('#use', { timeout: 90000 });
  ok(await page.evaluate(() => window.__picked === 1), 'opens the phone\'s file picker straight away');
  ok(true, 'fixes the picked file without any tap');
  await page.click('#use');
  const n = await deliveredBytes(page);
  ok(n >= 20 * 1024 && n <= 50 * 1024 && JSON.stringify(await jpegSize(page)) === '[200,230]', 'the form gets 20–50 KB at 200 × 230');
  ok(!(await page.evaluate(() => window.__siteRule)), 'nothing to remember when the page\'s limits were used');
  await ctx.close();
}
{
  const field = { host: 'forms.example.in', key: 'sign', rule: { types: ['image/jpeg'] }, confidence: 0.4 };
  const { page, ctx } = await open({ accept: ['image/jpeg'], picks: ['signature-photo.jpg'], extra: { site: 'forms.example.in', field } });
  await page.waitForSelector('.files li');
  ok((await page.textContent('.pagefrom')).includes('doesn’t say'), 'a field without stated limits: says so and asks');
  ok(!(await page.$('#use')), 'and doesn\'t fix on its own');
  await page.click('[data-p="sig"]'); await page.click('#go');
  await page.waitForSelector('#use', { timeout: 90000 }); await page.click('#use');
  const saved = await page.evaluate(() => window.__siteRule);
  ok(saved && saved.host === 'forms.example.in' && saved.key === 'sign' && JSON.parse(saved.rule).pixels.width === 140, 'the chosen limits are remembered for this site\'s field');
  await ctx.close();
}
{
  const field = { host: 'forms.example.in', key: 'sign', rule: { types: ['image/jpeg'] }, confidence: 0.4 };
  const { page, ctx } = await open({ accept: ['image/jpeg'], picks: ['signature-photo.jpg'], extra: { site: 'forms.example.in', field, saved: { types: ['image/jpeg'], sizeKB: { min: 10, max: 20 }, pixels: { width: 140, height: 60, mode: 'exact' }, kind: 'signature' } } });
  await page.waitForSelector('#use', { timeout: 90000 });
  ok((await page.textContent('.done')).length > 0 && JSON.stringify(await (async () => { await page.click('#use'); return jpegSize(page); })()) === '[140,60]', 'next time: fixed automatically with the remembered limits');
  await ctx.close();
}

console.log('Home screen: open a form\'s website');
{
  const { page, ctx } = await open({ mode: 'app', guideSeen: true, sites: [{ url: 'https://ssc.gov.in/login', host: 'ssc.gov.in', title: 'SSC', time: Date.now() }] });
  ok(await page.$('#openurl') !== null, 'address box on the home screen');
  await page.fill('#openurl', 'upsconline.nic.in'); await page.click('#opengo');
  ok((await page.evaluate(() => window.__opened)) === 'upsconline.nic.in', 'Open starts Uplozo\'s browser with it');
  await page.click('[data-site]');
  ok((await page.evaluate(() => window.__opened)) === 'https://ssc.gov.in/login', 'sites opened before are one tap away');
  await page.click('#gear'); await page.click('#clrs');
  ok(await page.evaluate(() => window.__clearedBrowsing === true), 'Settings can sign out of all sites');
  await ctx.close();
}

console.log('Take photo');
{
  const { page, ctx } = await open({ accept: ['image/jpeg'], picks: [] });
  ok(await page.$('#cam') !== null, 'Take photo next to Choose file');
  await page.click('#cam');
  await page.waitForSelector('.files li');
  ok((await page.textContent('.files')).includes('photo-20261110'), 'the camera photo becomes the file');
  ok(!(await page.$('#cam')), 'hidden once a picture is chosen (Change replaces it)');
  await page.click('[data-p="photo"]');
  await fixAndUse(page);
  ok(JSON.stringify(await jpegSize(page)) === '[200,230]', 'fixed like any photo');
  await ctx.close();
}
{
  const { page, ctx } = await open({ accept: ['application/pdf'], picks: ['small-cert.pdf'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  ok((await page.textContent('#cam')).includes('Add a photo'), 'PDF field: photograph more pages');
  await page.click('#cam');
  await page.waitForFunction(() => document.querySelectorAll('.files li').length === 2);
  ok(true, 'the photo is added to the PDF\'s files');
  await ctx.close();
}
{
  const { page, ctx } = await open({ accept: ['image/*'], extra: { capture: true } });
  await page.waitForSelector('.files li');
  ok(await page.evaluate(() => window.__camera === 1), 'a field that asks for the camera opens it straight away');
  await ctx.close();
}
{
  const { page, ctx } = await open({ accept: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'] });
  ok(!(await page.$('#cam')), 'no camera for a Word-only field');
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

console.log('Picker offers files Uplozo can convert (seen on a OnePlus Nord CE 2: HEIC greyed in a JPG field, Word greyed in a PDF field)');
{
  const { page, ctx } = await open({ accept: ['image/jpeg'], picks: ['medium-photo.jpg'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  const acc = await page.evaluate(() => window.__pickAcc);
  ok(acc.includes('image/*') && acc.includes('application/pdf'), 'a JPG-only field lets the picker show any photo (PNG, HEIC) and PDFs: ' + JSON.stringify(acc));
  await ctx.close();
}
{
  const { page, ctx } = await open({ accept: ['application/pdf'], picks: ['marks-10th.pdf'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  const acc = await page.evaluate(() => window.__pickAcc);
  ok(acc.includes('application/pdf') && acc.includes('image/*') && acc.some((m) => /wordprocessingml/.test(m)), 'a PDF field lets the picker show photos and Word files: ' + JSON.stringify(acc));
  await ctx.close();
}
{
  const { page, ctx } = await open({ accept: ['image/*'], picks: ['medium-photo.jpg'] });
  await page.click('#pick'); await page.waitForSelector('.files li');
  const acc = await page.evaluate(() => window.__pickAcc);
  ok(JSON.stringify(acc) === '["image/*"]', 'a field taking any image type does not offer PDFs (nothing to turn them into): ' + JSON.stringify(acc));
  await ctx.close();
}

console.log('Quick settings button: fix a file for a form open in Chrome');
{
  const { page, ctx } = await open({ mode: 'app', picks: ['medium-photo.jpg'], extra: { tile: true, canAddTile: true } });
  await page.waitForSelector('.files li');
  ok(await page.evaluate(() => window.__picked === 1), 'the tile opens the file list straight away');
  ok(!(await page.$('.sheet')), 'no first-run guide in the middle of a form');
  ok(!(await page.$('.tilecard')), 'no "add to quick settings" card when it came from there');
  await page.click('[data-p="photo"]'); await page.click('#go'); await page.waitForSelector('#back', { timeout: 60000 });
  ok(!(await page.$('#save')), 'the result offers Back to the form (and Share), not Save somewhere else');
  await page.waitForFunction(() => (window.__kept || []).length === 1, null, { timeout: 5000 });
  ok(await page.evaluate(() => /newest photo/.test(document.getElementById('kept').innerText)), 'it says the fixed photo is the newest one in the form');
  await page.click('#back');
  await page.waitForFunction(() => window.__back === true, null, { timeout: 5000 });
  ok(true, 'Back to the form closes Uplozo, after the copy is saved');
  await ctx.close();
}
{
  const { page, ctx } = await open({ mode: 'app', guideSeen: true, picks: [], extra: { canAddTile: true } });
  ok(await page.$('.tilecard'), 'home screen offers to add Uplozo to quick settings');
  ok(/Share/.test(await page.$eval('.card.open', (e) => e.innerText)), 'and says how to send a form from Chrome to Uplozo');
  await page.click('#tileadd');
  await page.waitForFunction(() => !document.querySelector('.tilecard'), null, { timeout: 5000 });
  ok(await page.evaluate(() => window.__tileAsked === 1), 'Add asks Android once, and the card goes away when it is added');
  await ctx.close();
}
{
  const { page, ctx } = await open({ mode: 'app', guideSeen: true, picks: [], extra: { canAddTile: false } });
  ok(/pencil/.test(await page.$eval('.tilecard', (e) => e.innerText)), 'older Android: the card gives the steps instead');
  await page.click('#tilelater');
  ok(!(await page.$('.tilecard')), 'and Got it hides it for good');
  await ctx.close();
}

await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
