// The ask-per-site build (node build.mjs --ask --test): no access to any site until the user allows it.
// Chrome's permission prompt can't be clicked by automation, so this checks the "before" side and the
// manifest; the allow flow itself is a manual check (see TESTING in the README).
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, mkdtempSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = resolve('tests/test-site'), FIX = resolve('tests/fixtures'), EXT = resolve('dist-ask-test');
if (!existsSync(EXT)) throw new Error('Run: node build.mjs --ask --test');
const server = createServer((q, s) => { try { const b = readFileSync(join(ROOT, q.url === '/' ? 'index.html' : q.url.split('?')[0])); s.writeHead(200, { 'content-type': 'text/html' }); s.end(b); } catch { s.writeHead(404); s.end(); } }).listen(8124);
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'uplozo-ask-')), { headless: true, channel: 'chromium', args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const extId = sw.url().split('/')[2];
const results = [];
async function check(name, fn) { const t0 = Date.now(); try { const detail = await fn(); results.push({ name, ok: true, ms: Date.now() - t0, detail }); } catch (e) { results.push({ name, ok: false, ms: Date.now() - t0, detail: String(e.message || e).split('\n')[0] }); } }

await check('manifest asks for no site access up front', async () => {
  const m = await sw.evaluate(() => chrome.runtime.getManifest());
  if (m.host_permissions || m.content_scripts) throw new Error(JSON.stringify({ hp: m.host_permissions, cs: !!m.content_scripts }));
  if (!(m.optional_host_permissions || []).includes('<all_urls>')) throw new Error('no optional hosts');
  const p = await sw.evaluate(() => chrome.permissions.getAll());
  if (p.origins.length) throw new Error('already has ' + p.origins);
  return { permissions: m.permissions, optional: m.optional_host_permissions };
});

await check('before allowing: Uplozo does not touch a site’s upload field', async () => {
  const pg = await ctx.newPage();
  await pg.goto('http://localhost:8124/');
  await pg.waitForTimeout(400);
  await pg.setInputFiles('#photo', join(FIX, 'big-photo.jpg'));
  await pg.waitForTimeout(2500);
  const r = await pg.evaluate(() => ({ card: !!document.querySelector('uplozo-card'), got: window.__results.photo }));
  await pg.close();
  if (r.card || !r.got || r.got.name !== 'big-photo.jpg') throw new Error(JSON.stringify(r));
  return r.got;
});

await check('welcome page practice field still fixes a pick (needs no site access)', async () => {
  const pg = await ctx.newPage();
  await pg.goto(`chrome-extension://${extId}/welcome.html`);
  await pg.waitForTimeout(500);
  await pg.setInputFiles('#practice', join(FIX, 'big-photo.jpg'));
  await pg.locator('#result').filter({ hasText: /^Accepted/ }).waitFor({ timeout: 20000 });
  const txt = await pg.locator('#result').innerText();
  await pg.close();
  return txt;
});

await check('settings show the "Sites you allowed" list (empty)', async () => {
  const pg = await ctx.newPage();
  await pg.goto(`chrome-extension://${extId}/options.html`);
  await pg.getByText('Sites you allowed').waitFor({ timeout: 3000 });
  const t = await pg.locator('#allowed').innerText();
  await pg.close();
  if (!/None yet/.test(t)) throw new Error(t);
  return t;
});

await ctx.close(); server.close();
let fail = 0;
for (const r of results) { if (!r.ok) fail++; console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + ' (' + r.ms + ' ms)\n     ' + (typeof r.detail === 'string' ? r.detail : JSON.stringify(r.detail))); }
console.log('\n' + (results.length - fail) + '/' + results.length + ' passed');
process.exit(fail ? 1 : 0);
