// Pure decisions for the Uplozo API: no database, no network. Unit-tested in test/logic.test.mjs.
// The same privacy filter as the extension runs again here, in case an old or modified client sends more.
import { scrub, scrubStack, cleanHost, cleanField, ruleSummary, classify } from '../../src/lib/telemetry.js';

const TYPES = ['error', 'crash', 'rule', 'rule_outcome', 'counts'];

/** Re-check one event from a client. Returns null if it isn't something we accept. */
export function cleanEvent(e) {
  if (!e || typeof e !== 'object' || !TYPES.includes(e.type)) return null;
  const code = String(e.code || '').replace(/[^\w]/g, '').slice(0, 40) || 'exception';
  const out = {
    type: e.type, code,
    class: e.type === 'error' || e.type === 'crash' ? classify(code) : 'signal',
    stage: e.stage ? String(e.stage).replace(/[^\w]/g, '').slice(0, 20) : null,
    kind: ['image', 'pdf', 'office', 'legacy', 'other'].includes(e.kind) ? e.kind : null,
    fromType: e.fromType ? String(e.fromType).replace(/[^A-Z0-9]/gi, '').slice(0, 8).toUpperCase() : null,
    size: /^(>?\d+(-\d+)? KB)$/.test(e.size || '') ? e.size : null,
    msg: e.msg ? scrub(e.msg, 240) : null,
    stack: e.stack ? scrubStack(e.stack) : null,
    source: e.source ? String(e.source).replace(/[^a-z]/g, '').slice(0, 12) : null,
    rule: e.rule ? ruleSummary(e.rule) : null,
    host: e.host ? cleanHost(e.host) : null,
    field: e.field ? cleanField(e.field) : null,
    siteText: e.siteText ? scrub(e.siteText, 200) : null,
    ruleId: e.ruleId ? String(e.ruleId).slice(0, 40) : null,
    good: e.good === true ? 1 : e.good === false ? 0 : null,
    n: Number.isInteger(e.n) && e.n > 0 ? Math.min(e.n, 1000) : 1,
    forDay: /^\d{4}-\d{2}-\d{2}$/.test(e.forDay || '') ? e.forDay : null,
    counts: null,
  };
  if (out.host === '[ip]') { out.host = null; out.field = null; }
  if (e.type === 'counts' && e.counts && typeof e.counts === 'object') {
    out.counts = {};
    for (const [k, v] of Object.entries(e.counts).slice(0, 40)) if (/^[a-z_:]{1,40}$/.test(k) && Number.isInteger(v) && v >= 0) out.counts[k] = Math.min(v, 100000);
  }
  out.sig = [out.type, out.code, out.stage || '', (out.msg || '').replace(/\d+/g, '#').slice(0, 80)].join('|').slice(0, 200);
  return out;
}

/** The same limits always serialize the same way, so reports can be counted together. */
export function canonicalRule(r) {
  const s = ruleSummary(r) || {};
  const out = {};
  if (s.types && s.types.length) out.types = [...s.types].sort();
  if (s.sizeKB && (s.sizeKB.min != null || s.sizeKB.max != null)) out.sizeKB = { ...(s.sizeKB.min != null ? { min: s.sizeKB.min } : {}), ...(s.sizeKB.max != null ? { max: s.sizeKB.max } : {}) };
  if (s.pixels && s.pixels.width && s.pixels.height) out.pixels = { width: s.pixels.width, height: s.pixels.height, mode: s.pixels.mode || 'exact' };
  if (s.pages) out.pages = s.pages;
  return Object.keys(out).length ? JSON.stringify(out) : null;
}

/**
 * Which community rules to publish, from grouped reports.
 * @param {{host,field,rule,support:number}[]} groups distinct supporters per (host, field, rule)
 * @param {{host,field,rule,status,updated}[]} existing current community_rules rows
 * @param {number} minSupport
 * @returns {{host,field,rule,support,action:'publish'|'update'}[]}
 */
export function decideRules(groups, existing, minSupport) {
  const byField = new Map();
  for (const g of groups) {
    const k = g.host + '\u0000' + g.field;
    if (!byField.has(k)) byField.set(k, []);
    byField.get(k).push(g);
  }
  const out = [];
  for (const [k, list] of byField) {
    list.sort((a, b) => b.support - a.support);
    const [best, second] = list;
    // Enough different people, and clearly ahead of any competing limit for the same field.
    if (best.support < minSupport || (second && best.support < second.support * 2)) continue;
    const cur = existing.find((x) => x.host + '\u0000' + x.field === k);
    if (cur && cur.status === 'manual') continue;                       // a person set this one: leave it
    if (cur && cur.status === 'live' && cur.rule === best.rule) continue; // already live
    // A withdrawn rule comes back only with twice the evidence.
    if (cur && cur.status === 'withdrawn' && cur.rule === best.rule && best.support < minSupport * 2) continue;
    out.push({ host: best.host, field: best.field, rule: best.rule, support: best.support, action: cur ? 'update' : 'publish' });
  }
  return out;
}

/** Take a live community rule down when enough people undid it or the site still rejected the file. */
export function shouldWithdraw(rule, bad, minBad) {
  return rule.status === 'live' && bad >= minBad && bad >= Math.ceil(rule.support / 2);
}

/** "0.10.2" > "0.9.9" */
export function cmpVersion(a, b) {
  const pa = String(a || '0').split('.').map(Number), pb = String(b || '0').split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d > 0 ? 1 : -1; }
  return 0;
}

/**
 * What to do with GitHub for one error group.
 * @returns {'open'|'comment'|'reopen'|null}
 */
export function issueAction(g, now, opts) {
  const min = g.class === 'failure' ? opts.minFailure : g.class === 'cannot_fit' ? opts.minCannotFit : Infinity;
  if (!g.issue_number) return g.total >= min && g.who_total >= Math.min(2, min) ? 'open' : null;
  if (g.issue_state === 'closed') {
    // Fixed, but it happened again in a version newer than the one it was closed in: a regression.
    // (People still on the old version keep reporting it until they update; that's not a regression.)
    return g.closed_version && g.last_seen > (g.issue_synced_at || 0) && cmpVersion(g.last_version, g.closed_version) > 0 ? 'reopen' : null;
  }
  // Open issue: a daily update when there are new reports.
  return g.total > (g.issue_total_at_sync || 0) && now - (g.issue_synced_at || 0) > 20 * 3600 * 1000 ? 'comment' : null;
}

const fence = (s) => '```\n' + String(s || '').replace(/```/g, "'''") + '\n```';

export function issueForError(g) {
  const sample = safeJson(g.sample) || {};
  const labels = ['auto-report', g.class === 'failure' ? 'auto-fix' : 'improve', 'kind:' + (g.kind || 'other')];
  const title = '[auto] ' + g.code + (g.stage ? ' in ' + g.stage : '') + (g.msg ? ': ' + g.msg.slice(0, 80) : '');
  const body = [
    '**Automatic report from Uplozo users.** No files, file names or page addresses are ever included.',
    '',
    '| | |', '|---|---|',
    '| Code | `' + g.code + '` (' + g.class + ') |',
    '| Stage | ' + (g.stage || '-') + ' |',
    '| File kind | ' + (g.kind || '-') + (sample.fromType ? ' (' + sample.fromType + ', ' + (sample.size || '?') + ')' : '') + ' |',
    '| Reports | ' + g.total + ' from about ' + (g.who_total || '?') + ' people |',
    '| First / last seen | ' + iso(g.first_seen) + ' / ' + iso(g.last_seen) + ' |',
    '| Versions | ' + safeJson(g.versions, []).join(', ') + ' |',
    '| Browsers | ' + safeJson(g.browsers, []).slice(0, 5).join(', ') + ' |',
    '',
    g.msg ? '**Message**\n' + fence(g.msg) : '',
    g.stack ? '**Stack (Uplozo files only)**\n' + fence(g.stack) : '',
    sample.rule ? '**Field limits when it happened**\n' + fence(JSON.stringify(sample.rule, null, 1)) : '',
    '',
    '### For the fixing agent',
    '1. Reproduce: add a failing case to `tests/unit` or `tests/e2e/run.mjs` using a fixture that matches the file kind, type and size above.',
    '2. Fix the cause in `src/`. Keep the privacy rules in `src/lib/telemetry.js`.',
    '3. `npm test` and `npm run e2e` must pass. Bump the patch version in `src/static/manifest.json` and add a CHANGELOG line.',
    '',
    '<!-- uplozo-sig: ' + g.sig.replace(/-->/g, '') + ' -->',
  ].filter((x) => x !== '').join('\n');
  return { title: title.slice(0, 200), body, labels };
}

export function issueForFeedback(f) {
  const fix = safeJson(f.fix);
  const needsTriage = ['rejected', 'wrong_size', 'looks_bad', 'not_caught'].includes(f.category);
  const title = '[feedback] ' + f.category.replace(/_/g, ' ') + (f.host ? ' on ' + f.host : '') + (f.text ? ': ' + f.text.slice(0, 60) : '');
  const body = [
    '**A user wrote this report.**' + (f.email ? ' They left an email for a reply (in the database, not here: `/admin/feedback/' + f.id + '`).' : ''),
    '',
    '| | |', '|---|---|',
    '| Category | ' + f.category + ' |',
    '| Site | ' + (f.host || 'not shared') + (f.field ? ' (field `' + f.field + '`)' : '') + ' |',
    '| Version | ' + (f.version || '?') + ' · ' + (f.browser || '') + ' · ' + (f.lang || '') + ' |',
    '',
    f.text ? '**What they said**\n> ' + String(f.text).replace(/\n/g, '\n> ') : '',
    fix ? '**The fix they were looking at**\n' + fence(JSON.stringify(fix, null, 1)) : '',
    '',
    '<!-- uplozo-feedback: ' + f.id + ' -->',
  ].filter((x) => x !== '').join('\n');
  return { title: title.slice(0, 200), body, labels: ['feedback', 'cat:' + f.category, ...(needsTriage ? ['triage'] : [])] };
}

export function safeJson(s, fallback = null) { try { return typeof s === 'string' ? JSON.parse(s) : s ?? fallback; } catch { return fallback; } }
const iso = (t) => (t ? new Date(t).toISOString().slice(0, 16).replace('T', ' ') : '-');
export const dayOf = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);

/** sha256(ip + day + salt), shortened. Lets us count different people per day without keeping who they are. */
export async function whoHash(ip, day, salt) {
  const data = new TextEncoder().encode(String(ip || '') + '|' + day + '|' + String(salt || ''));
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return [...h.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
