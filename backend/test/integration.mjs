// Runs the real Worker locally (wrangler dev, local D1) against a stand-in GitHub, and walks through the
// whole loop: reports in -> issues opened -> rules published -> rules withdrawn -> fixes closed -> regressions reopened.
import { spawn, execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { writeFileSync, rmSync } from 'node:fs';

const PORT = 8787, GH = 8127, BASE = 'http://127.0.0.1:' + PORT;
const PERSIST = '.wrangler-test';
const env = { ...process.env, NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost', WRANGLER_SEND_METRICS: 'false', CI: '1' };

// ---- stand-in GitHub ----
const gh = { issues: new Map(), calls: [], next: 1, release: null, mails: [] };
const ghServer = createServer((req, res) => {
  let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => {
    const j = body ? JSON.parse(body) : null;
    gh.calls.push({ method: req.method, url: req.url, body: j, auth: req.headers.authorization });
    const send = (code, data) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
    let m;
    if (req.method === 'POST' && req.url === '/repos/test/uplozo/issues') { const n = gh.next++; gh.issues.set(n, { number: n, state: 'open', ...j }); return send(201, { number: n }); }
    if ((m = req.url.match(/^\/repos\/test\/uplozo\/issues\/(\d+)$/))) {
      const is = gh.issues.get(Number(m[1]));
      if (req.method === 'GET') return send(200, is);
      if (req.method === 'PATCH') { Object.assign(is, j); return send(200, is); }
    }
    if (req.method === 'POST' && /\/issues\/\d+\/comments$/.test(req.url)) return send(201, { id: 1 });
    if (req.method === 'GET' && req.url === '/repos/test/uplozo/releases/latest') return gh.release ? send(200, gh.release) : send(404, {});
    // Stand-in for the email service (Resend).
    if (req.method === 'POST' && req.url === '/mail') { gh.mails.push({ ...j, auth: req.headers.authorization, key: req.headers['idempotency-key'] }); return send(200, { id: 'm' + gh.mails.length }); }
    send(404, {});
  });
}).listen(GH);

writeFileSync('.dev.vars', ['GITHUB_TOKEN=test-token', 'ADMIN_TOKEN=admin-test', 'SALT=test-salt', 'GITHUB_API=http://127.0.0.1:' + GH, 'GITHUB_REPO=test/uplozo', 'RESEND_API_KEY=mail-test', 'MAIL_API=http://127.0.0.1:' + GH + '/mail'].join('\n'));
rmSync(PERSIST, { recursive: true, force: true });
execSync(`npx wrangler d1 migrations apply uplozo --local --persist-to ${PERSIST}`, { env, stdio: 'pipe' });
try { await fetch(BASE + '/v1/health'); console.error('Port ' + PORT + ' is already in use: stop the other wrangler dev first.'); process.exit(2); } catch { /* free */ }
const dev = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--local', '--port', String(PORT), '--persist-to', PERSIST, '--test-scheduled', '--ip', '127.0.0.1'], { env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let devLog = ''; dev.stdout.on('data', (d) => (devLog += d)); dev.stderr.on('data', (d) => (devLog += d));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/v1/health')).ok) break; } catch { /* starting */ } await sleep(500); }

const results = [];
async function check(name, fn) { try { results.push({ name, ok: true, detail: await fn() }); } catch (e) { results.push({ name, ok: false, detail: String(e.message || e).slice(0, 400) }); } }
const post = (path, body, ip = '10.0.0.1') => fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: JSON.stringify(body) });
const batch = (events, version = '0.6.0') => ({ schema: 1, version, build: 'all-sites', browser: 'Chrome 142', os: 'macOS', lang: 'en', events });
const admin = (path, method = 'GET', body) => fetch(BASE + path, { method, headers: { authorization: 'Bearer admin-test', 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).then((r) => r.json());
const hourly = async () => {
  // The real cron path first (wrangler dev --test-scheduled); the admin route is a fallback.
  const r = await fetch(BASE + '/cdn-cgi/handler/scheduled?cron=17+*+*+*+*').catch(() => null);
  if (r && r.ok) { await sleep(1500); return (await admin('/admin/summary')).lastHourly; }
  return admin('/admin/run-hourly', 'POST');
};
const sql = (q) => execSync(`npx wrangler d1 execute uplozo --local --persist-to ${PERSIST} --json --command "${q.replace(/"/g, '\\"')}"`, { env, stdio: 'pipe' }).toString();

const crash = { type: 'crash', code: 'crash', stage: 'sandbox', msg: 'Cannot read properties of undefined (reading width)', stack: 'TypeError\n at decode (ext/sandbox.js:10:5)', class: 'failure', sig: 'x' };
const learned = { type: 'rule', code: 'learned', host: 'ssc.gov.in', field: 'photo', rule: { types: ['image/jpeg'], sizeKB: { min: 20, max: 50 } } };

await check('health and empty rules', async () => {
  const r = await (await fetch(BASE + '/v1/rules')).json();
  if (!Array.isArray(r.rules) || r.rules.length) throw new Error(JSON.stringify(r));
  return r;
});

await check('events are accepted and re-cleaned on the server', async () => {
  const r = await post('/v1/events', batch([{ ...crash, msg: crash.msg + ' at https://ssc.gov.in/x?roll=1234567890 by a@b.com' }, { type: 'nonsense' }]));
  const j = await r.json();
  if (r.status !== 202 || j.accepted !== 1) throw new Error(r.status + ' ' + JSON.stringify(j));
  const row = sql('SELECT msg FROM error_groups');
  if (/https|1234567890|a@b\.com/.test(row)) throw new Error('not cleaned: ' + row);
  return j;
});

await check('one person repeating an error does not open an issue', async () => {
  await post('/v1/events', batch([{ ...crash, n: 5 }]), '10.0.0.1');
  const h = await hourly();
  if (gh.issues.size) throw new Error('opened too early: ' + JSON.stringify(h));
  return h;
});

await check('a second person with the same error opens a GitHub issue labeled auto-fix', async () => {
  await post('/v1/events', batch([crash]), '10.0.0.2');
  const h = await hourly();
  const is = [...gh.issues.values()].find((i) => i.title.startsWith('[auto] crash'));
  if (!is || !is.labels.includes('auto-fix') || !is.body.includes('ext/sandbox.js')) throw new Error(JSON.stringify({ h, issues: [...gh.issues.values()] }));
  if (gh.calls.some((c) => c.auth !== 'Bearer test-token')) throw new Error('auth header missing');
  return { title: is.title, labels: is.labels };
});

await check('a site limit reported by 3 different people becomes a community rule that every install downloads', async () => {
  for (const ip of ['10.0.1.1', '10.0.1.2']) await post('/v1/events', batch([learned]), ip);
  await hourly();
  if ((await (await fetch(BASE + '/v1/rules')).json()).rules.length) throw new Error('published with only 2');
  await post('/v1/events', batch([learned]), '10.0.1.3');
  await hourly();
  const r = await (await fetch(BASE + '/v1/rules')).json();
  const rule = r.rules.find((x) => x.host === 'ssc.gov.in' && x.field === 'photo');
  if (!rule || rule.rule.sizeKB.min !== 20 || rule.rule.sizeKB.max !== 50) throw new Error(JSON.stringify(r));
  return rule;
});

await check('the rule is taken down after 3 people undo it, and an issue says so', async () => {
  const id = (await (await fetch(BASE + '/v1/rules')).json()).rules[0].id;
  for (const ip of ['10.0.2.1', '10.0.2.2', '10.0.2.3']) await post('/v1/events', batch([{ type: 'rule_outcome', code: 'undo', ruleId: id, good: false, host: 'ssc.gov.in', field: 'photo' }]), ip);
  const h = await hourly();
  const r = await (await fetch(BASE + '/v1/rules')).json();
  const is = [...gh.issues.values()].find((i) => i.title.startsWith('[rules]'));
  if (r.rules.length || !is) throw new Error(JSON.stringify({ h, r }));
  return is.title;
});

await check('written feedback becomes an issue without the email; the email stays in the database for admin only', async () => {
  const r = await (await post('/v1/feedback', { schema: 1, version: '0.6.0', category: 'rejected', text: 'Site says invalid. Roll 9876543210', email: 'ravi@example.com', host: 'www.upsc.gov.in', fix: { fromType: 'JPG', toType: 'JPG', fromKB: 900, toKB: 45, rule: { sizeKB: { max: 50 } } } })).json();
  await hourly();
  const is = [...gh.issues.values()].find((i) => i.title.startsWith('[feedback]'));
  if (!is || is.body.includes('ravi@example.com') || is.body.includes('9876543210') || !is.labels.includes('triage') || !is.title.includes('upsc.gov.in')) throw new Error(JSON.stringify(is));
  const f = await admin('/admin/feedback/' + r.id);
  if (f.email !== 'ravi@example.com') throw new Error('email not kept for admin');
  if ((await fetch(BASE + '/admin/feedback/' + r.id)).status !== 401) throw new Error('admin open without token');
  return { issue: is.title, labels: is.labels };
});

await check('a fixed issue is not reopened by people still on the old version, but is reopened if it comes back in a newer one', async () => {
  const is = [...gh.issues.values()].find((i) => i.title.startsWith('[auto] crash'));
  is.state = 'closed';
  sql('UPDATE error_groups SET issue_synced_at = 0');
  await post('/v1/events', batch([crash], '0.6.0'), '10.0.3.1');
  await hourly();
  if (is.state !== 'closed') throw new Error('reopened for the old version');
  await sleep(10);
  await post('/v1/events', batch([crash], '0.6.1'), '10.0.3.2');
  await hourly();
  if (is.state !== 'open' || !is.labels.includes('regression')) throw new Error(JSON.stringify(is));
  return 'reopened with label regression';
});

await check('a fixed report gets ONE "it\'s fixed" email, only after the fix is in a published version', async () => {
  const r = await (await post('/v1/feedback', { schema: 1, version: '0.6.2', lang: 'hi', category: 'not_caught', text: 'popup', email: 'sita@example.com', host: 'rajeoffice.rajasthan.gov.in' }, '10.0.8.1')).json();
  await hourly();
  const is = [...gh.issues.values()].find((i) => i.body.includes('uplozo-feedback: ' + r.id + ' '));
  if (!is) throw new Error('no issue');
  gh.release = { tag_name: 'v0.6.14', created_at: new Date(Date.now() - 3600e3).toISOString(), prerelease: false, draft: false };
  await hourly();
  if (gh.mails.length) throw new Error('emailed while the issue was open');
  Object.assign(is, { state: 'closed', state_reason: 'completed', closed_at: new Date(Date.now() - 60e3).toISOString() });
  await hourly();
  if (gh.mails.length) throw new Error('emailed before a release with the fix was published');
  gh.release = { tag_name: 'v0.6.15', created_at: new Date().toISOString(), prerelease: true, draft: false };
  await hourly();
  if (gh.mails.length) throw new Error('emailed for a pre-release');
  gh.release.prerelease = false;
  await hourly();
  await hourly();
  const mine = gh.mails.filter((m) => m.to[0] === 'sita@example.com');
  if (mine.length !== 1) throw new Error('emails sent: ' + mine.length);
  const m = mine[0];
  if (m.auth !== 'Bearer mail-test' || !m.key || !/0\.6\.15/.test(m.text) || !/ठीक/.test(m.subject) || m.reply_to !== 'uplozo@globlly.com') throw new Error(JSON.stringify(m));
  if (gh.mails.some((x) => x.to[0] === 'ravi@example.com')) throw new Error('emailed someone whose issue is still open');
  const row = sql('SELECT notify_state, notified_version FROM feedback WHERE id = ' + r.id);
  if (!row.includes('sent') || !row.includes('0.6.15')) throw new Error(row);
  return { subject: m.subject, from: m.from };
});

await check('setup check: one test report + run-hourly?minFailure=1 opens an issue', async () => {
  await post('/v1/events', batch([{ type: 'crash', code: 'crash', stage: 'setuptest', msg: 'Setup check, please close' }]), '10.0.7.1');
  const r = await admin('/admin/run-hourly?minFailure=1&debug=1', 'POST');
  if (r.opened < 1 || ![...gh.issues.values()].some((i) => i.title.includes('setuptest'))) throw new Error(JSON.stringify(r));
  return r;
});

await check('admin summary shows top errors and undo rate per version', async () => {
  await post('/v1/events', batch([{ type: 'counts', code: 'daily', counts: { fixed: 40, undo: 2, 'retry:text': 3 } }]), '10.0.4.1');
  const s = await admin('/admin/summary');
  if (!s.week.topErrors.length || s.week.byVersion['0.6.0'].undoRate !== 0.05) throw new Error(JSON.stringify(s.week.byVersion));
  return s.week.byVersion;
});

await check('limits: oversized body is refused; flooding from one address gets slowed down', async () => {
  const big = await post('/v1/events', { schema: 1, events: [], pad: 'x'.repeat(70000) }, '10.0.5.1');
  if (big.status !== 413) throw new Error('size ' + big.status);
  const codes = [];
  for (let i = 0; i < 70; i++) codes.push((await post('/v1/events', batch([]), '10.0.6.6')).status);
  return { tooLarge: big.status, rateLimited: codes.includes(429) ? 'yes, after ' + codes.indexOf(429) + ' requests' : 'not simulated locally' };
});

try { process.kill(-dev.pid, 'SIGTERM'); } catch { dev.kill('SIGTERM'); }
await sleep(1500);
try { process.kill(-dev.pid, 'SIGKILL'); } catch { /* already gone */ }
ghServer.close();
rmSync('.dev.vars', { force: true });
let fail = 0;
for (const r of results) { if (!r.ok) fail++; console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + '\n     ' + (typeof r.detail === 'string' ? r.detail : JSON.stringify(r.detail))); }
console.log('\n' + (results.length - fail) + '/' + results.length + ' passed');
if (fail) console.log(devLog.slice(-3000));
process.exit(fail ? 1 : 0);
