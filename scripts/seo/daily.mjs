// The daily SEO run (.github/workflows/seo-daily.yml). Writes into DATA_DIR (the seo-data branch):
//   health/latest.json, gsc/<date>.json, notices.json, indexnow.json, reports/<date>.md and reports/latest.md,
//   season.json (exam windows already warned about), findings.json (read by the weekly Claude run) and alert.md when
//   something is broken or an exam form season is 3 weeks away.
// Each part works on its own: a missing secret or an unreachable service is reported, never fatal.
//   GSC_SA_JSON   Search Console service account key (read-only). Without it the Search Console part is skipped.
//   PSI_KEY       optional PageSpeed Insights API key (works without one, with a small daily quota).
//   INDEXNOW_KEY  optional; otherwise read from site/<key>.txt.
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ORIGIN, get, readHead, gapi, day, EXPECTED_CTR, WRITE } from './lib.mjs';
import { EXAMS } from '../../site/content/exams.mjs';
import { TOOLS } from '../../site/content/tools.mjs';
import { SEASONS } from '../../site/content/seasons.mjs';
import { seasonStatus, seasonReport, LOOKAHEAD } from './season.mjs';

const DATA = process.env.DATA_DIR || 'seo-data';
const TODAY = day(0);
for (const d of ['health', 'gsc', 'reports']) mkdirSync(join(DATA, d), { recursive: true });
const readJson = (f, d) => { try { return JSON.parse(readFileSync(join(DATA, f), 'utf8')); } catch { return d; } };
const saveJson = (f, o) => writeFileSync(join(DATA, f), JSON.stringify(o, null, 1));
const out = []; // report lines
const alerts = [];
const findings = { date: TODAY };
const md = (s) => out.push(s);
const n = (x) => Number(x).toLocaleString('en-IN');

// ---- Exam season: form windows open or coming up (site/content/seasons.mjs) ----------------------------------------------
md('## Exam season (next ' + LOOKAHEAD + ' days)');
const warned = readJson('season.json', {});
const season = seasonStatus(SEASONS, EXAMS, TODAY, warned);
const seasonOut = seasonReport(season, ORIGIN);
seasonOut.lines.forEach(md);
for (const r of season) if (r.warn) warned[r.key] = TODAY; // warn once per window
saveJson('season.json', warned);
alerts.push(...seasonOut.alerts);
findings.season = season.filter((r) => r.state !== 'later').map(({ basis, key, warn, ...r }) => r);
md('');

// ---- 1. Site health ----------------------------------------------------------------------------------------------------
md('## 1. Site health');
const sm = await get(ORIGIN + '/sitemap.xml');
const urls = sm.ok ? [...sm.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]) : [];
const lastmods = sm.ok ? Object.fromEntries([...sm.text.matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1], m[2]])) : {};
if (!sm.ok) alerts.push('The sitemap could not be read (' + (sm.status || sm.error) + ').');
const robots = await get(ORIGIN + '/robots.txt');
if (!robots.ok || !/Sitemap:\s*https:\/\/uplozo\.globlly\.com\/sitemap\.xml/i.test(robots.text)) alerts.push('robots.txt is missing or does not point to the sitemap.');
if (/^Disallow:\s*\/\s*$/im.test(robots.text)) alerts.push('robots.txt blocks the whole site (Disallow: /).');
const problems = [], slow = [], seen = new Set(urls);
const titles = new Map();
const linksFrom = new Map(); // link → first page that has it
const imagesFrom = new Map(); // image or share image → first page that uses it
const noAlt = [];
for (const u of urls) {
  const r = await get(u);
  if (!r.ok) { problems.push(u + ': HTTP ' + (r.status || r.error)); continue; }
  if (r.ms > 2500) slow.push(u + ' (' + r.ms + ' ms)');
  const h = readHead(r.text);
  const path = u.replace(ORIGIN, '');
  for (const m of r.text.matchAll(/<img\b[^>]*>/gi)) {
    const src = (m[0].match(/\ssrc="([^"]+)"/) || [])[1];
    if (src && !src.startsWith('data:')) { const abs = new URL(src, u).href; if (!imagesFrom.has(abs)) imagesFrom.set(abs, path); }
    if (!/\salt="[^"]+"/.test(m[0]) && !/aria-hidden="true"/.test(m[0])) noAlt.push(path);
  }
  const og = (r.text.match(/property="og:image" content="([^"]+)"/) || [])[1];
  if (!og) problems.push(path + ': no share image (og:image)'); else if (!imagesFrom.has(og)) imagesFrom.set(og, path + ' (share image)');
  for (const l of h.links) { if (/^(mailto|tel|javascript):/i.test(l)) continue; let abs; try { abs = new URL(l, u).href.replace(/#.*$/, ''); } catch { continue; } if (!linksFrom.has(abs)) linksFrom.set(abs, path); }
  if (!h.title || h.title.length < 20) problems.push(path + ': title missing or too short');
  if (titles.has(h.title)) problems.push(path + ': same title as ' + titles.get(h.title)); titles.set(h.title, path);
  if (!h.description || h.description.length < 70) problems.push(path + ': description missing or too short');
  if (h.robots && /noindex/i.test(h.robots)) problems.push(path + ': marked noindex, so Google will drop it');
  if (!h.canonical || h.canonical.replace(/\/$/, '') !== u.replace(/\/$/, '')) problems.push(path + ': canonical is ' + (h.canonical || 'missing'));
  if (h.h1 !== 1) problems.push(path + ': ' + h.h1 + ' main headings (h1)');
  for (const j of h.jsonld) { try { JSON.parse(j); } catch { problems.push(path + ': structured data is not valid JSON'); } }
  for (const [, href] of h.hreflang) if (!seen.has(href) && href !== u) problems.push(path + ': language link to a page not in the sitemap: ' + href);
}
saveJson('health/latest.json', { date: TODAY, pages: urls.length, problems, slow });
md(urls.length + ' pages in the sitemap checked: ' + (problems.length ? '**' + problems.length + ' problem(s)**' : 'all fine') + '.');
problems.slice(0, 30).forEach((p) => md('- ' + p));
if (slow.length) md('Slow to load (over 2.5 s from GitHub’s servers): ' + slow.join(', '));
if (problems.length) alerts.push(problems.length + ' page problem(s): ' + problems.slice(0, 10).join('; '));

// Images: every photo, screenshot and share image must load as an image, and photos need alt text (Google Images).
const badImg = [];
for (const [src, from] of imagesFrom) {
  const r = await get(src, { timeout: 20000, binary: true });
  const type = (r.headers && r.headers.get('content-type')) || '';
  if (!r.ok || !/^image\//.test(type)) badImg.push(src.replace(ORIGIN, '') + ' (on ' + from + ', ' + (r.ok ? type || 'not an image' : 'HTTP ' + (r.status || r.error)) + ')');
}
md('Images: ' + imagesFrom.size + ' photos, screenshots and share images checked' + (badImg.length || noAlt.length ? '.' : ', all load and have alt text.'));
badImg.forEach((b) => md('- Image not loading: ' + b));
if (noAlt.length) md('- Image without alt text on: ' + [...new Set(noAlt)].join(', '));
if (badImg.length) alerts.push(badImg.length + ' image(s) not loading: ' + badImg.slice(0, 4).join('; '));

// Links on the pages: every internal link must work; official exam pages that are gone (404/410) need a new link.
const internal = [...linksFrom.keys()].filter((l) => l.startsWith(ORIGIN + '/') && !seen.has(l) && !/\.(png|jpe?g|webp|mp4|pdf|zip|crx)$/i.test(l));
const external = [...linksFrom.keys()].filter((l) => /^https?:/.test(l) && !l.startsWith(ORIGIN)).slice(0, 80);
const broken = [], gone = [], noAnswer = [];
for (const l of internal) { const r = await get(l, { timeout: 20000 }); if (!r.ok) broken.push(l.replace(ORIGIN, '') + ' (on ' + linksFrom.get(l) + ', HTTP ' + (r.status || r.error) + ')'); }
for (const l of external) {
  const r = await get(l, { timeout: 25000 });
  if (r.status === 404 || r.status === 410) gone.push(l + ' (on ' + linksFrom.get(l) + ')'); else if (!r.ok) noAnswer.push(new URL(l).hostname);
}
md('Links: ' + internal.length + ' other internal and ' + external.length + ' outside links checked' + (broken.length || gone.length ? '.' : ', all fine.'));
broken.forEach((b) => md('- Broken internal link: ' + b));
gone.forEach((g) => md('- Outside page gone: ' + g));
if (noAnswer.length) md('Did not answer GitHub’s servers today (often normal for government sites): ' + [...new Set(noAnswer)].join(', ') + '.');
if (broken.length) alerts.push(broken.length + ' broken internal link(s): ' + broken.slice(0, 5).join('; '));
if (gone.length) alerts.push(gone.length + ' linked outside page(s) are gone (404): ' + gone.slice(0, 5).join('; ') + '. Update the link in site/content.');

// Speed and quality scores from Google's PageSpeed Insights (mobile), for the most important pages.
const psiPages = ['/', '/tools/resize-photo-in-kb/', '/exams/ibps-po/'];
const psi = [];
for (const p of psiPages) {
  const q = new URLSearchParams({ url: ORIGIN + p, strategy: 'mobile' });
  for (const c of ['performance', 'seo', 'accessibility']) q.append('category', c);
  if (process.env.PSI_KEY) q.set('key', process.env.PSI_KEY);
  const r = await get('https://www.googleapis.com/pagespeedonline/v5/runPagespeed?' + q, { timeout: 90000 });
  if (!r.ok) {
    let why = ''; try { why = JSON.parse(r.text).error.message; } catch { why = r.error || ''; }
    psi.push({ page: p, error: r.status === 429 ? 'daily quota used (add a PSI_KEY secret)' : 'HTTP ' + (r.status || '') + (why ? ': ' + why.slice(0, 120) : '') });
    continue;
  }
  const j = JSON.parse(r.text), cats = j.lighthouseResult?.categories || {}, a = j.lighthouseResult?.audits || {}, field = j.loadingExperience?.metrics || {};
  psi.push({
    page: p, performance: Math.round((cats.performance?.score || 0) * 100), seo: Math.round((cats.seo?.score || 0) * 100), accessibility: Math.round((cats.accessibility?.score || 0) * 100),
    lcp: a['largest-contentful-paint']?.displayValue, cls: a['cumulative-layout-shift']?.displayValue, tbt: a['total-blocking-time']?.displayValue,
    fieldINP: field.INTERACTION_TO_NEXT_PAINT?.percentile, fieldLCP: field.LARGEST_CONTENTFUL_PAINT_MS?.percentile,
  });
}
md('\n**Mobile scores (PageSpeed Insights)**\n\n| Page | Speed | SEO | Accessibility | LCP | CLS | Real-user INP |\n|---|---|---|---|---|---|---|');
for (const s of psi) md(s.error ? '| ' + s.page + ' | ' + s.error + ' | | | | | |' : '| ' + s.page + ' | ' + s.performance + ' | ' + s.seo + ' | ' + s.accessibility + ' | ' + (s.lcp || '') + ' | ' + (s.cls || '') + ' | ' + (s.fieldINP != null ? s.fieldINP + ' ms' : 'not enough visits yet') + ' |');
const weak = psi.filter((s) => !s.error && (s.performance < 70 || s.seo < 90 || s.accessibility < 90));
if (weak.length) alerts.push('Low mobile scores: ' + weak.map((s) => s.page + ' (speed ' + s.performance + ', SEO ' + s.seo + ', accessibility ' + s.accessibility + ')').join('; '));
findings.health = { problems, psi, brokenLinks: broken, goneLinks: gone, badImages: badImg, noAlt: [...new Set(noAlt)] };

// ---- 2. Search Console ------------------------------------------------------------------------------------------------
md('\n## 2. Google Search');
const SA = process.env.GSC_SA_JSON;
if (!SA) md('Not connected yet: run `bash scripts/setup-seo.sh` once (adds the read-only Search Console key).');
else {
  try {
    const sites = (await gapi(SA, 'https://www.googleapis.com/webmasters/v3/sites')).siteEntry || [];
    const site = process.env.GSC_SITE || (sites.find((s) => s.siteUrl === ORIGIN + '/') || sites.find((s) => /^sc-domain:(uplozo\.)?globlly\.com$/.test(s.siteUrl)) || {}).siteUrl;
    if (!site) throw new Error('the service account has no access to the site yet: add it as a user in Search Console (' + sites.map((s) => s.siteUrl).join(', ') + ')');
    const api = 'https://www.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(site) + '/searchAnalytics/query';
    const q = (startDate, endDate, dimensions, extra = {}) => gapi(SA, api, { startDate, endDate, dimensions, rowLimit: 5000, dataState: 'final', ...extra }).then((j) => j.rows || []);
    const end = day(-3); // Search Console data is final after about 3 days
    const rows = (await q(day(-30), end, ['query', 'page'])).map((r) => ({ query: r.keys[0], page: r.keys[1].replace(ORIGIN, ''), clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position }));
    const thisWeek = await q(day(-9), end, ['page']), lastWeek = await q(day(-16), day(-10), ['page']);
    const totals = (rs) => rs.reduce((a, r) => ({ clicks: a.clicks + r.clicks, impressions: a.impressions + r.impressions }), { clicks: 0, impressions: 0 });
    const tw = totals(thisWeek), lw = totals(lastWeek);
    writeFileSync(join(DATA, 'gsc', TODAY + '.json'), JSON.stringify({ site, from: day(-30), to: end, rows }, null, 0));
    md('Search Console property: `' + site + '`.');

    // Sitemap: (re)submit when it has pages newer than Google's last download, and report Google's errors on it.
    try {
      const smApi = 'https://www.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(site) + '/sitemaps/';
      const feed = ORIGIN + '/sitemap.xml';
      const list = (await gapi(SA, smApi)).sitemap || [];
      const mine = list.find((x) => x.path === feed);
      const newest = Object.values(lastmods).sort().pop() || '';
      if (!mine || (mine.lastSubmitted || '').slice(0, 10) < newest) {
        await gapi(SA, smApi + encodeURIComponent(feed), null, { method: 'PUT', scope: WRITE });
        md('Sitemap ' + (mine ? 're-submitted (pages changed since Google last read it)' : 'submitted to Google for the first time') + '.');
      } else md('Sitemap: Google last read it ' + (mine.lastDownloaded || '').slice(0, 10) + (Number(mine.errors) || Number(mine.warnings) ? ', **' + (mine.errors || 0) + ' error(s), ' + (mine.warnings || 0) + ' warning(s)**' : ', no errors') + '.');
      if (mine && Number(mine.errors)) alerts.push('Search Console reports ' + mine.errors + ' error(s) in the sitemap.');
    } catch (e) { md('Sitemap could not be submitted: ' + e.message + ' (the robot account needs the Full permission in Search Console).'); }
    md('Last 7 days: **' + n(tw.clicks) + ' clicks**, ' + n(tw.impressions) + ' times shown (week before: ' + n(lw.clicks) + ' clicks, ' + n(lw.impressions) + ' shown).');

    // Google Images: people who find the pages through a photo, size diagram or screenshot.
    const imgRows = await q(day(-30), end, ['query', 'page'], { type: 'image' }).catch(() => []);
    const imgTot = imgRows.reduce((a, r) => ({ clicks: a.clicks + r.clicks, impressions: a.impressions + r.impressions }), { clicks: 0, impressions: 0 });
    const imgTop = imgRows.sort((a, b) => b.impressions - a.impressions).slice(0, 8).map((r) => ({ query: r.keys[0], page: r.keys[1].replace(ORIGIN, ''), impressions: r.impressions, clicks: r.clicks }));
    const striking = rows.filter((r) => r.position >= 8 && r.position <= 20 && r.impressions >= 20).sort((a, b) => b.impressions - a.impressions).slice(0, 12);
    const lowCtr = rows.filter((r) => r.position <= 6 && r.impressions >= 50 && r.ctr < EXPECTED_CTR[Math.max(1, Math.round(r.position))] * 0.5).sort((a, b) => b.impressions - a.impressions).slice(0, 12);
    const known = new RegExp('\\b(' + EXAMS.map((e) => e.slug.split('-')[0]).concat(['ibps', 'sbi', 'neet', 'jee', 'upsc', 'ssc', 'cgl', 'chsl']).join('|') + ')\\b', 'i');
    const gaps = Object.values(rows.filter((r) => /photo|signature|sign|thumb|size|kb|pdf|document|upload/i.test(r.query) && !known.test(r.query) && !r.page.startsWith('/tools/') && !r.page.startsWith('/hi/tools/'))
      .reduce((a, r) => { (a[r.query] = a[r.query] || { query: r.query, impressions: 0, page: r.page }).impressions += r.impressions; return a; }, {})).sort((a, b) => b.impressions - a.impressions).slice(0, 12);
    const prev = Object.fromEntries(lastWeek.map((r) => [r.keys[0], r.clicks]));
    const drops = thisWeek.map((r) => ({ page: r.keys[0].replace(ORIGIN, ''), now: r.clicks, before: prev[r.keys[0]] || 0 })).filter((d) => d.before >= 10 && d.now < d.before * 0.6);
    for (const [u, c] of Object.entries(prev)) if (c >= 10 && !thisWeek.some((r) => r.keys[0] === u)) drops.push({ page: u.replace(ORIGIN, ''), now: 0, before: c });
    const top = rows.reduce((a, r) => { (a[r.query] = a[r.query] || { query: r.query, clicks: 0, impressions: 0 }); a[r.query].clicks += r.clicks; a[r.query].impressions += r.impressions; return a; }, {});
    const topQ = Object.values(top).sort((a, b) => b.impressions - a.impressions).slice(0, 15);

    const tbl = (list, cols) => list.length ? '| ' + cols.map((c) => c[0]).join(' | ') + ' |\n|' + cols.map(() => '---').join('|') + '|\n' + list.map((r) => '| ' + cols.map((c) => c[1](r)).join(' | ') + ' |').join('\n') : '_none yet_';
    const qcell = (r) => '`' + String(r.query).replace(/[`|]/g, ' ').slice(0, 80) + '`';
    md('\n**Top searches (30 days)**\n\n' + tbl(topQ, [['Search', qcell], ['Shown', (r) => n(r.impressions)], ['Clicks', (r) => n(r.clicks)]]));
    md('\n**Almost on page 1 (position 8–20)**: a better title, a direct answer or more internal links can lift these.\n\n' + tbl(striking, [['Search', qcell], ['Page', (r) => r.page], ['Position', (r) => r.position.toFixed(1)], ['Shown', (r) => n(r.impressions)]]));
    md('\n**Shown often, rarely clicked**: rewrite the title and description.\n\n' + tbl(lowCtr, [['Search', qcell], ['Page', (r) => r.page], ['Position', (r) => r.position.toFixed(1)], ['CTR', (r) => (r.ctr * 100).toFixed(1) + '%']]));
    md('\n**Google Images (30 days)**: ' + n(imgTot.clicks) + ' clicks, shown ' + n(imgTot.impressions) + ' times' + (imgTop.length ? '. Top: ' + imgTop.map((r) => '`' + String(r.query).replace(/[`|]/g, ' ').slice(0, 60) + '` (' + r.page + ', ' + n(r.impressions) + ')').join(', ') : '.'));
    md('\n**Searches with no matching page yet** (possible new exam guides or tools):\n\n' + tbl(gaps, [['Search', qcell], ['Shown', (r) => n(r.impressions)], ['Lands on', (r) => r.page]]));
    if (drops.length) { md('\n**Drops this week**: ' + drops.map((d) => d.page + ' ' + d.before + ' → ' + d.now + ' clicks').join('; ')); alerts.push('Clicks dropped: ' + drops.map((d) => d.page + ' ' + d.before + '→' + d.now).join('; ')); }

    // Which pages Google has indexed (URL Inspection API; 2,000 checks a day are allowed, we use a few dozen).
    const notIndexed = [];
    for (const u of urls.slice(0, 60)) {
      try {
        const r = await gapi(SA, 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { inspectionUrl: u, siteUrl: site });
        const s = r.inspectionResult?.indexStatusResult || {};
        if (s.verdict !== 'PASS') notIndexed.push({ page: u.replace(ORIGIN, ''), state: s.coverageState || s.verdict || 'unknown' });
      } catch (e) { notIndexed.push({ page: u.replace(ORIGIN, ''), state: 'check failed: ' + e.message }); break; }
    }
    // Group by reason, so 28 new pages read as one line, not 28.
    const byState = notIndexed.reduce((m, x) => ((m[x.state] = m[x.state] || []).push(x.page), m), {});
    md('\n**Not in Google yet**: ' + (notIndexed.length ? notIndexed.length + ' of ' + urls.length + ' pages\n\n' + Object.entries(byState).map(([st, ps]) => '- **' + st + '** (' + ps.length + '): ' + (ps.length > 8 ? ps.slice(0, 8).join(', ') + ' and ' + (ps.length - 8) + ' more' : ps.join(', '))).join('\n') +
      (byState['URL is unknown to Google'] ? '\n\nGoogle has not found these yet: in Search Console, submit `sitemap.xml` and use URL inspection → Request indexing for the most important ones.' : '') : 'every page is indexed.'));
    Object.assign(findings, { gsc: { site, week: tw, weekBefore: lw, topQueries: topQ, striking, lowCtr, gaps, drops, notIndexed, images: { ...imgTot, top: imgTop } } });
  } catch (e) { md('Search Console could not be read: ' + e.message); }
}

// ---- 3. Official notices ----------------------------------------------------------------------------------------------
md('\n## 3. Official exam notices');
const notices = readJson('notices.json', {});
const fresh = [], unreachable = [];
for (const e of EXAMS) {
  for (const w of e.watch || [e.official]) {
    const r = await get(w, { timeout: 45000 });
    if (!r.ok) { unreachable.push(e.name); continue; }
    const abs = (h) => { try { return new URL(h, r.url || w).href; } catch { return null; } }; // skips javascript:, broken links
    const links = [...r.text.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)]
      .map((m) => ({ href: abs(m[1]), text: m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() })).filter((l) => l.href && /^https?:/.test(l.href))
      .filter((l) => /notif|advt|advertis|recruit|bulletin|prospectus|crp|vacanc|examination|information/i.test(l.text + ' ' + l.href) && l.text.length > 3);
    const key = e.slug + '|' + w, before = new Set(notices[key] || []);
    const now = [...new Set(links.map((l) => l.href))];
    if (notices[key]) for (const l of links) if (!before.has(l.href) && !fresh.some((f) => f.href === l.href)) fresh.push({ exam: e.name, slug: e.slug, ...l });
    notices[key] = now.slice(0, 400);
  }
}
saveJson('notices.json', notices);
md(fresh.length ? '**New on the official sites** (check whether upload limits changed, then update `site/content/exams.mjs`):\n\n' + fresh.slice(0, 25).map((f) => '- ' + f.exam + ': [' + f.text.slice(0, 120).replace(/[[\]]/g, '') + '](' + f.href + ')').join('\n') : 'Nothing new since the last check.');
if (unreachable.length) md('Could not reach today: ' + [...new Set(unreachable)].join(', ') + ' (some government sites are slow or block servers outside India, where GitHub runs this; it is tried again tomorrow. If one never answers, check it yourself before its form season).');
if (fresh.length) alerts.push('New links on official exam sites: ' + [...new Set(fresh.map((f) => f.exam))].join(', ') + '. Check the limits on their guides.');
findings.notices = fresh;

// ---- 4. Tell Bing (and AI assistants that use it) about changed pages ---------------------------------------------------
md('\n## 4. Bing / IndexNow');
const key = process.env.INDEXNOW_KEY || (readdirSync('site').find((f) => /^[a-f0-9]{32}\.txt$/.test(f)) || '').replace('.txt', '');
const pinged = readJson('indexnow.json', {});
const changed = urls.filter((u) => (lastmods[u] || '') !== pinged[u]);
if (!key) md('No IndexNow key file in site/.');
else if (!changed.length) md('No changed pages to send.');
else {
  const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(ORIGIN).host, key, keyLocation: ORIGIN + '/' + key + '.txt', urlList: changed.slice(0, 10000) }) }).catch((e) => ({ ok: false, status: e.message }));
  if (r.ok || r.status === 202) { for (const u of changed) pinged[u] = lastmods[u] || TODAY; saveJson('indexnow.json', pinged); md('Sent ' + changed.length + ' changed page(s) to Bing, Yandex and other IndexNow engines.'); }
  else md('IndexNow answered ' + r.status + ' (sent again tomorrow).');
}

// ---- 5. Not automated: the weekly to-do ----------------------------------------------------------------------------------
md('\n## 5. This week, by hand');
md('- One YouTube Short or Instagram Reel answering a search above (Hindi or English).');
md('- Answer one real question on Quora, Reddit or a Telegram exam group, linking the matching guide or tool.');
md('- Ask one coaching site or education blog to link a guide that helps their students.');

// ---- write ----
const report = '# SEO report ' + TODAY + '\n\n' + (alerts.length ? '> **Needs attention:** ' + alerts.join(' · ') + '\n\n' : '') + out.join('\n') + '\n';
writeFileSync(join(DATA, 'reports', TODAY + '.md'), report);
writeFileSync(join(DATA, 'reports', 'latest.md'), report);
findings.alerts = alerts;
findings.pages = { tools: TOOLS.map((t) => t.slug), exams: EXAMS.map((e) => e.slug) };
saveJson('findings.json', findings);
if (alerts.length) writeFileSync('alert.md', '### ' + TODAY + '\n\n' + alerts.map((a) => '- ' + a).join('\n') + '\n\nFull report: reports/' + TODAY + '.md on the `seo-data` branch.\n');
console.log(report);
