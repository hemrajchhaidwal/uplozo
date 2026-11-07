// The DEV test copy (node build.mjs --dev): its test hooks answer only on the W3Schools Try-it page, and a live
// test run puts the owner's own data back afterwards. This is what makes it safe in an everyday Chrome profile.
// Pages are served by Playwright's router, so nothing goes to the real sites.
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, mkdtempSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');

const EXT = resolve('dist-dev');
if (!existsSync(EXT)) throw new Error('Run: node build.mjs --dev');
const TEST_PAGE = 'https://www.w3schools.com/tags/tryit.asp?filename=tryhtml5_input_type_file';
const PAGE = '<!doctype html><title>t</title><input type=file id=f><iframe id=fr srcdoc="<p>frame</p>"></iframe>';

const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'uplozo-dev-')), { headless: true, channel: 'chromium', args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
await ctx.route(/^https:\/\/(www\.w3schools\.com|shop\.example|evil\.example)\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: PAGE }));
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });

const results = [];
async function check(name, fn) { try { results.push({ name, ok: true, detail: await fn() }); } catch (e) { results.push({ name, ok: false, detail: String(e.message || e).split('\n')[0] }); } }
// The same call the live tester's helpers.js makes.
const dev = (pg, cmd, patch) => pg.evaluate(([cmd, patch]) => new Promise((resolve) => {
  addEventListener('message', function h(e) { if (e.data && e.data.__uplozoDevReply === cmd) { removeEventListener('message', h); resolve(e.data); } });
  postMessage({ __uplozoDev: cmd, patch }, '*');
  setTimeout(() => resolve({ ok: false, timeout: true }), 2000);
}), [cmd, patch]);
const open = async (url) => { const pg = await ctx.newPage(); await pg.goto(url); await pg.waitForTimeout(400); return pg; };
const store = () => sw.evaluate(() => chrome.storage.local.get(null));

await check('other sites: no test hooks and no sign that this is a test copy', async () => {
  const pg = await open('https://shop.example/upload');
  const r = { attr: await pg.evaluate(() => document.documentElement.dataset.uplozoDev || null), reply: await dev(pg, 'status') };
  await pg.close();
  if (r.attr || !r.reply.timeout) throw new Error(JSON.stringify(r));
  return r;
});

await check('a look-alike address (w3schools.com.evil.example, other paths) gets nothing', async () => {
  const out = [];
  for (const url of ['https://evil.example/www.w3schools.com/tags/tryit.asp', 'https://www.w3schools.com/tags/tag_input.asp']) {
    const pg = await open(url); out.push((await dev(pg, 'status')).timeout === true); await pg.close();
  }
  if (out.includes(false)) throw new Error(JSON.stringify(out));
  return 'ignored';
});

await check('the background refuses commands that do not come from the test page', async () => {
  // Sent from one of Uplozo's own pages (the settings page): it passes the "is it ours" check, so this shows the
  // background also checks where it came from, and that nothing was cleared.
  await sw.evaluate(() => chrome.storage.local.set({ keepMe: 1 }));
  const id = sw.url().split('/')[2];
  const pg = await open(`chrome-extension://${id}/options.html`);
  const r = await pg.evaluate(() => chrome.runtime.sendMessage({ type: 'uplozo:dev', cmd: 'reset' }));
  await pg.close();
  const kept = (await store()).keepMe === 1;
  await sw.evaluate(() => chrome.storage.local.remove('keepMe'));
  if (!r || r.ok !== false || r.error !== 'not the test page' || !kept) throw new Error(JSON.stringify({ r, kept }));
  return r.error;
});

await check('test page: status answers with the version', async () => {
  const pg = await open(TEST_PAGE);
  const r = await dev(pg, 'status');
  const attr = await pg.evaluate(() => document.documentElement.dataset.uplozoDev);
  await pg.close();
  if (!r.ok || !r.version || attr !== r.version) throw new Error(JSON.stringify({ r, attr }));
  return r.version;
});

await check('a live test run leaves the owner’s settings and learned limits as they were', async () => {
  const pg = await open(TEST_PAGE);
  // The owner's own data, before the test.
  await dev(pg, 'settings', { position: 'left', autoHideMs: 30000 });
  await sw.evaluate(() => chrome.storage.local.set({ ownerMarker: { 'ssc.gov.in|photo': { sizeKB: { max: 50 } } } }));
  const before = await store();
  // What the checklist does.
  const b1 = await dev(pg, 'backup');
  const r = await dev(pg, 'reset');
  if (r.settings.position !== 'right' || (await store()).ownerMarker) throw new Error('reset did not clear: ' + JSON.stringify(r.settings));
  await dev(pg, 'settings', { autoHideMs: 0, language: 'hi' });
  const b2 = await dev(pg, 'backup'); // a second backup must not replace the owner's copy with test data
  const done = await dev(pg, 'restore');
  const after = await store();
  await pg.close();
  if (!b1.backup || b2.backup.at !== b1.backup.at) throw new Error('backup replaced');
  if (JSON.stringify(after) !== JSON.stringify(before)) throw new Error(JSON.stringify({ before, after }));
  if (done.backup !== null) throw new Error('backup not removed');
  return { restored: Object.keys(after), settings: done.settings.position + ', ' + done.settings.autoHideMs + ' ms' };
});

await check('restore with no backup does nothing', async () => {
  const pg = await open(TEST_PAGE);
  const before = await store();
  const r = await dev(pg, 'restore');
  const after = await store();
  await pg.close();
  if (r.ok || r.error !== 'no backup' || JSON.stringify(before) !== JSON.stringify(after)) throw new Error(JSON.stringify(r));
  return r.error;
});

await check('the published build contains none of the test hooks', async () => {
  const dir = resolve('dist');
  if (!existsSync(dir)) return 'skipped (no dist build)';
  const hits = readdirSync(dir).filter((f) => f.endsWith('.js')).filter((f) => /__uplozoDev|uplozo:dev|__devBackup|tryit\\\.asp/.test(readFileSync(join(dir, f), 'utf8')));
  if (hits.length) throw new Error('found in ' + hits.join(', '));
  return 'clean';
});

await ctx.close();
let fail = 0;
for (const r of results) { if (!r.ok) fail++; console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + '\n     ' + (typeof r.detail === 'string' ? r.detail : JSON.stringify(r.detail))); }
console.log(`\n${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
