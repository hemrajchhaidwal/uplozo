// The monthly SEO summary (.github/workflows/seo-monthly.yml), for the calendar month that just ended. Writes
// monthly.md (posted as an issue) and DATA_DIR/reports/month-YYYY-MM.md, DATA_DIR/ai/YYYY-MM.json.
//   GSC_SA_JSON       Search Console (same key as the daily run). Without it, only the other parts run.
//   MERGED_JSON       optional file: SEO pull requests merged last month (from `gh pr list`)
//   PPLX_KEY          optional Perplexity API key   } "Do AI assistants mention Uplozo?" Each runs ~10 questions,
//   OPENAI_API_KEY    optional OpenAI API key       } a few cents a month. Skipped without a key.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ORIGIN, gapi } from './lib.mjs';
import { EXAMS } from '../../site/content/exams.mjs';

const DATA = process.env.DATA_DIR || 'seo-data';
for (const d of ['reports', 'ai']) mkdirSync(join(DATA, d), { recursive: true });
const n = (x) => Number(x).toLocaleString('en-IN');
const pct = (a, b) => (b ? (a >= b ? '+' : '') + Math.round(((a - b) / b) * 100) + '%' : a ? 'new' : '–');
const ym = (d) => d.toISOString().slice(0, 7);
const now = process.env.MONTH ? new Date(process.env.MONTH + '-15T00:00:00Z') : new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 1, 15));
const M = ym(now);
const first = (y, m) => new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
const last = (y, m) => new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
const Y = now.getUTCFullYear(), Mo = now.getUTCMonth();
const monthName = now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const out = [];
const md = (s) => out.push(s);
md('# SEO month: ' + monthName + '\n');

// ---- Google Search ------------------------------------------------------------------------------------------------------
const SA = process.env.GSC_SA_JSON;
md('## Google Search');
if (!SA) md('Search Console is not connected (run `bash scripts/setup-seo.sh`).');
else {
  try {
    const sites = (await gapi(SA, 'https://www.googleapis.com/webmasters/v3/sites')).siteEntry || [];
    const site = process.env.GSC_SITE || (sites.find((s) => s.siteUrl === ORIGIN + '/') || sites.find((s) => /^sc-domain:(uplozo\.)?globlly\.com$/.test(s.siteUrl)) || {}).siteUrl;
    if (!site) throw new Error('the robot account has no access to the site');
    const api = 'https://www.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(site) + '/searchAnalytics/query';
    const q = (a, b, dims) => gapi(SA, api, { startDate: a, endDate: b, dimensions: dims, rowLimit: 1000 }).then((j) => j.rows || []);
    const cur = [first(Y, Mo), last(Y, Mo)], prev = [first(Y, Mo - 1), last(Y, Mo - 1)];
    const sum = (rs) => rs.reduce((a, r) => ({ c: a.c + r.clicks, i: a.i + r.impressions }), { c: 0, i: 0 });
    const [pc, pp, qc, qp] = await Promise.all([q(...cur, ['page']), q(...prev, ['page']), q(...cur, ['query']), q(...prev, ['query'])]);
    const img = (a, b) => gapi(SA, api, { startDate: a, endDate: b, rowLimit: 1, type: 'image' }).then((j) => (j.rows || [])[0] || { clicks: 0, impressions: 0 }).catch(() => ({ clicks: 0, impressions: 0 }));
    const [ic, ip] = await Promise.all([img(...cur), img(...prev)]);
    const t = sum(pc), tp = sum(pp);
    md('**' + n(t.c) + ' clicks** (' + pct(t.c, tp.c) + ' on the month before), shown ' + n(t.i) + ' times (' + pct(t.i, tp.i) + '), click rate ' + (t.i ? ((t.c / t.i) * 100).toFixed(1) : '0') + '%.\n');
    md('Google Images: ' + n(ic.clicks) + ' clicks (' + pct(ic.clicks, ip.clicks) + '), shown ' + n(ic.impressions) + ' times (' + pct(ic.impressions, ip.impressions) + ').\n');
    const before = Object.fromEntries(pp.map((r) => [r.keys[0], r.clicks]));
    const pages = pc.map((r) => ({ page: r.keys[0].replace(ORIGIN, ''), clicks: r.clicks, imp: r.impressions, pos: r.position, was: before[r.keys[0]] || 0 })).sort((a, b) => b.clicks - a.clicks || b.imp - a.imp);
    md('**Top pages**\n\n| Page | Clicks | Change | Shown | Avg position |\n|---|---|---|---|---|');
    pages.slice(0, 10).forEach((p) => md('| ' + p.page + ' | ' + n(p.clicks) + ' | ' + pct(p.clicks, p.was) + ' | ' + n(p.imp) + ' | ' + p.pos.toFixed(1) + ' |'));
    if (!pages.length) md('| _no data yet_ | | | | |');
    const prevQ = new Set(qp.map((r) => r.keys[0]));
    const queries = qc.sort((a, b) => b.impressions - a.impressions);
    const cell = (s) => '`' + String(s).replace(/[`|]/g, ' ').slice(0, 70) + '`';
    md('\n**Top searches**: ' + (queries.slice(0, 10).map((r) => cell(r.keys[0]) + ' (' + n(r.impressions) + ')').join(', ') || '_none yet_'));
    const fresh = queries.filter((r) => !prevQ.has(r.keys[0])).slice(0, 10);
    if (fresh.length) md('\n**New searches this month**: ' + fresh.map((r) => cell(r.keys[0])).join(', '));
    const up = pages.filter((p) => p.clicks - p.was >= 5).sort((a, b) => (b.clicks - b.was) - (a.clicks - a.was)).slice(0, 5);
    const down = pages.filter((p) => p.was - p.clicks >= 5).sort((a, b) => (b.was - b.clicks) - (a.was - a.clicks)).slice(0, 5);
    if (up.length) md('\n**Rising**: ' + up.map((p) => p.page + ' ' + p.was + ' → ' + p.clicks).join('; '));
    if (down.length) md('\n**Falling**: ' + down.map((p) => p.page + ' ' + p.was + ' → ' + p.clicks).join('; '));
  } catch (e) { md('Search Console could not be read: ' + e.message); }
}

// ---- What the automation changed ------------------------------------------------------------------------------------------
md('\n## Changes that went live');
let merged = [];
try { merged = JSON.parse(readFileSync(process.env.MERGED_JSON || 'merged.json', 'utf8')); } catch {}
md(merged.length ? merged.map((p) => '- [' + p.title + '](' + p.url + ') (' + String(p.mergedAt || '').slice(0, 10) + ')').join('\n') : 'No SEO pull requests were merged this month.');

// ---- Do AI assistants mention Uplozo? ------------------------------------------------------------------------------------
const exam = (s) => (EXAMS.find((e) => e.slug === s) || {}).name || s;
const QUESTIONS = [
  'How do I resize my photo to 20–50 KB for an online form?',
  'How to reduce signature size to 10–20 KB for ' + exam('ssc-cgl') + ' form?',
  exam('ibps-po') + ' photo and signature size and how to resize them online',
  exam('neet-ug') + ' photo size requirement and free tool to resize',
  'How to compress a PDF to under 200 KB for a government form?',
  'How to remove the password from Aadhaar PDF before uploading?',
  'Free tool to convert JPG to PDF under 100 KB',
  exam('upsc-cse') + ' signature three times upload size',
  'Website that fixes photo size automatically for any Indian exam form',
  'How to resize photo to 200 x 230 pixels for bank exam?',
];
const engines = [];
if (process.env.PPLX_KEY) engines.push({ name: 'Perplexity', ask: (q) => fetch(process.env.PPLX_URL || 'https://api.perplexity.ai/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + process.env.PPLX_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.PPLX_MODEL || 'sonar', messages: [{ role: 'user', content: q }] }), signal: AbortSignal.timeout(90000) }) });
if (process.env.OPENAI_API_KEY) engines.push({ name: 'ChatGPT', ask: (q) => fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { authorization: 'Bearer ' + process.env.OPENAI_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4.1-mini', tools: [{ type: 'web_search' }], input: q }), signal: AbortSignal.timeout(120000) }) });
md('\n## Do AI assistants mention Uplozo?');
if (!engines.length) md('Not set up (optional): add a `PPLX_KEY` and/or `OPENAI_API_KEY` secret to ask ' + QUESTIONS.length + ' real questions each month and see whether Uplozo is named or linked. About $1–3 a month.');
else {
  const res = { month: M, engines: {} };
  for (const e of engines) {
    const rows = [], cited = {};
    for (const q of QUESTIONS) {
      try {
        const r = await e.ask(q); const txt = await r.text();
        if (!r.ok) { rows.push({ q, error: 'HTTP ' + r.status + ' ' + txt.slice(0, 120) }); continue; }
        const hosts = new Set();
        for (const u of txt.match(/https?:\/\/[^\s"'\\)\]]+/g) || []) { try { hosts.add(new URL(u).hostname.replace(/^www\./, '')); } catch {} }
        for (const h of hosts) cited[h] = (cited[h] || 0) + 1; // answers citing each site
        rows.push({ q, mentioned: /uplozo/i.test(txt), linked: /uplozo\.globlly\.com/i.test(txt) });
      } catch (err) { rows.push({ q, error: String(err.message || err) }); }
    }
    res.engines[e.name] = { rows, cited };
    const ok = rows.filter((r) => !r.error);
    const prevFile = join(DATA, 'ai', ym(new Date(Date.UTC(Y, Mo - 1, 15))) + '.json');
    const was = existsSync(prevFile) ? (JSON.parse(readFileSync(prevFile, 'utf8')).engines[e.name]?.rows || []).filter((r) => r.mentioned).length : null;
    md('**' + e.name + '**: Uplozo named in ' + ok.filter((r) => r.mentioned).length + ' of ' + ok.length + ' answers' + (was != null ? ' (last month ' + was + ')' : '') + ', linked in ' + ok.filter((r) => r.linked).length + '.' + (rows.length > ok.length ? ' ' + (rows.length - ok.length) + ' question(s) failed: ' + rows.find((r) => r.error).error : ''));
    const top = Object.entries(cited).filter(([h]) => !/uplozo/.test(h)).sort((a, b) => b[1] - a[1]).slice(0, 8);
    if (top.length) md('Sites it cites most instead (answers citing them): ' + top.map(([h, c]) => h + ' (' + c + ')').join(', ') + '. These are the sites worth getting a mention or link on.');
  }
  writeFileSync(join(DATA, 'ai', M + '.json'), JSON.stringify(res, null, 1));
}

const text = out.join('\n') + '\n';
writeFileSync(join(DATA, 'reports', 'month-' + M + '.md'), text);
writeFileSync('monthly.md', text);
console.log(text);
