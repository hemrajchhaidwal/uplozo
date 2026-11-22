// Uplozo API on Cloudflare Workers.
//   POST /v1/events     batched error reports and signals from the extension
//   POST /v1/feedback   a report a person wrote
//   GET  /v1/rules      community rules every install downloads (data only)
//   GET  /v1/health
//   GET  /admin/summary, /admin/feedback/:id, POST /admin/rules   (Bearer ADMIN_TOKEN)
// Hourly cron: publish/withdraw community rules, open/update/reopen GitHub issues, email people whose reported
// problem is fixed in a published version (only if they left an email), delete old data.
import { cleanEvent, canonicalRule, decideRules, shouldWithdraw, issueAction, issueForError, issueForFeedback, fixedNotice, fixedEmail, safeJson, dayOf, whoHash, cmpVersion } from './logic.js';
import { cleanHost, cleanField, scrub } from '../../src/lib/telemetry.js';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, authorization', 'access-control-max-age': '86400' };
const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS, ...extra } });
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);

async function readJson(req, max) {
  const text = await req.text();
  if (text.length > max) throw Object.assign(new Error('too large'), { status: 413 });
  try { return JSON.parse(text); } catch { throw Object.assign(new Error('bad json'), { status: 400 }); }
}

async function limited(req, env) {
  if (!env.LIMITER) return false;
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  const { success } = await env.LIMITER.limit({ key: ip });
  return !success;
}

const isAdmin = (req, env) => !!env.ADMIN_TOKEN && req.headers.get('authorization') === 'Bearer ' + env.ADMIN_TOKEN;
const clientInfo = (b) => ({
  version: /^\d+(\.\d+){1,3}$/.test(b.version || '') ? b.version : '0',
  browser: scrub(b.browser || '', 40),
  lang: String(b.lang || '').replace(/[^\w-]/g, '').slice(0, 8),
});

export async function ingestEvents(env, body, who, now = Date.now()) {
  if (!body || body.schema !== 1 || !Array.isArray(body.events)) return { accepted: 0 };
  const info = clientInfo(body);
  const day = dayOf(now);
  const stmts = [];
  let accepted = 0;
  const events = body.events.slice(0, 60).map(cleanEvent).filter(Boolean);
  // The newest version seen per problem, compared as version numbers (0.10.0 is newer than 0.9.9).
  const sigs = [...new Set(events.filter((e) => e.type === 'error' || e.type === 'crash').map((e) => e.sig))];
  const known = new Map();
  if (sigs.length) {
    const { results } = await env.DB.prepare('SELECT sig, last_version FROM error_groups WHERE sig IN (' + sigs.map((_, i) => '?' + (i + 1)).join(',') + ')').bind(...sigs).all();
    for (const r of results) known.set(r.sig, r.last_version);
  }
  for (const e of events) {
    accepted++;
    if (e.type === 'error' || e.type === 'crash') {
      const sample = JSON.stringify({ fromType: e.fromType, size: e.size, kind: e.kind, rule: e.rule, source: e.source });
      const prev = known.get(e.sig);
      const newest = prev && cmpVersion(prev, info.version) > 0 ? prev : info.version;
      known.set(e.sig, newest);
      stmts.push(env.DB.prepare(
        `INSERT INTO error_groups (sig, type, code, class, stage, kind, msg, stack, sample, first_seen, last_seen, total, versions, browsers, last_version)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, ?11, json_array(?12), json_array(?13), ?14)
         ON CONFLICT(sig) DO UPDATE SET last_seen = ?10, total = total + ?11, stack = COALESCE(stack, ?8),
           versions = CASE WHEN EXISTS (SELECT 1 FROM json_each(versions) WHERE value = ?12) THEN versions ELSE json_insert(versions, '$[#]', ?12) END,
           browsers = CASE WHEN EXISTS (SELECT 1 FROM json_each(browsers) WHERE value = ?13) THEN browsers ELSE json_insert(browsers, '$[#]', ?13) END,
           last_version = ?14`
      ).bind(e.sig, e.type, e.code, e.class, e.stage, e.kind, e.msg, e.stack, sample, now, e.n, info.version, info.browser, newest));
      stmts.push(env.DB.prepare('INSERT INTO error_daily (sig, day, n) VALUES (?1, ?2, ?3) ON CONFLICT(sig, day) DO UPDATE SET n = n + ?3').bind(e.sig, day, e.n));
      stmts.push(env.DB.prepare('INSERT OR IGNORE INTO error_who (sig, day, who) VALUES (?1, ?2, ?3)').bind(e.sig, day, who));
      if (e.host && (e.class === 'site' || e.class === 'cannot_fit')) {
        stmts.push(env.DB.prepare('INSERT INTO site_errors (host, field, day, code, n, sample_text) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(host, field, day, code) DO UPDATE SET n = n + ?5').bind(e.host, e.field || '', day, e.code, e.n, e.siteText));
      }
    } else if (e.type === 'rule' && e.host && e.field) {
      const rule = canonicalRule(e.rule);
      if (rule) stmts.push(env.DB.prepare('INSERT OR IGNORE INTO rule_reports (host, field, rule, day, who, created) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(e.host, e.field, rule, day, who, now));
    } else if (e.type === 'rule_outcome' && e.ruleId) {
      stmts.push(env.DB.prepare('INSERT OR IGNORE INTO rule_outcomes (rule_id, day, who, code, good, created) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(e.ruleId, day, who, e.code, e.good ?? 0, now));
    } else if (e.type === 'counts' && e.counts) {
      for (const [k, v] of Object.entries(e.counts)) stmts.push(env.DB.prepare('INSERT INTO counts_daily (day, key, version, n) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(day, key, version) DO UPDATE SET n = n + ?4').bind(e.forDay || day, k, info.version, v));
    }
  }
  if (stmts.length) await env.DB.batch(stmts);
  return { accepted };
}

export async function ingestFeedback(env, b, now = Date.now()) {
  const info = clientInfo(b || {});
  const cat = ['rejected', 'looks_bad', 'wrong_size', 'not_caught', 'idea', 'other'].includes(b.category) ? b.category : 'other';
  const text = String(b.text || '').replace(/\d[\d\s-]{7,}\d/g, '[number]').slice(0, 2000);
  const email = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(b.email || '') ? String(b.email).slice(0, 120) : null;
  const host = b.host ? cleanHost(b.host) : null;
  const fix = b.fix && typeof b.fix === 'object' ? JSON.stringify({
    fromType: scrub(b.fix.fromType, 8), toType: scrub(b.fix.toType, 8), fromKB: num(b.fix.fromKB, null), toKB: num(b.fix.toKB, null),
    w: num(b.fix.w, null), h: num(b.fix.h, null), ssim: num(b.fix.ssim, null), source: scrub(b.fix.source, 12), rule: safeJson(canonicalRule(b.fix.rule)),
  }) : null;
  const r = await env.DB.prepare('INSERT INTO feedback (created, category, text, email, host, field, fix, version, browser, lang) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10) RETURNING id')
    .bind(now, cat, text, email, host === '[ip]' ? null : host, b.field ? cleanField(b.field) : null, fix, info.version, info.browser, info.lang).first();
  return { id: r && r.id };
}

export async function rulesPayload(env) {
  const { results } = await env.DB.prepare("SELECT id, host, field, rule, updated FROM community_rules WHERE status IN ('live', 'manual') ORDER BY host, field").all();
  const version = results.reduce((m, r) => Math.max(m, r.updated), 0);
  return { version: 'c' + version, rules: results.map((r) => ({ id: r.id, host: r.host, field: r.field, rule: safeJson(r.rule) })) };
}

async function ruleId(host, field) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(host + '|' + field)));
  return 'r' + [...h.slice(0, 5)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---- GitHub ----------------------------------------------------------------------

async function gh(env, method, path, body) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO || env.GITHUB_REPO.startsWith('OWNER/')) return { skipped: true };
  const res = await fetch((env.GITHUB_API || 'https://api.github.com') + '/repos/' + env.GITHUB_REPO + path, {
    method,
    headers: { authorization: 'Bearer ' + env.GITHUB_TOKEN, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'uplozo-api', 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error('GitHub ' + method + ' ' + path + ': ' + res.status + ' ' + (await res.text()).slice(0, 200));
  return res.status === 204 ? {} : res.json();
}

// ---- Email (Resend) ----------------------------------------------------------------
// Only used for the one-time "your problem is fixed" email. Without RESEND_API_KEY nothing is sent.

async function sendMail(env, to, { subject, text }, key) {
  const res = await fetch(env.MAIL_API || 'https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json', 'idempotency-key': key, 'user-agent': 'uplozo-api' },
    body: JSON.stringify({ from: env.MAIL_FROM || 'Uplozo <uplozo@globlly.com>', to: [to], reply_to: env.MAIL_REPLY_TO || 'uplozo@globlly.com', subject, text }),
  });
  if (!res.ok) throw new Error('mail: ' + res.status + ' ' + (await res.text()).slice(0, 200));
}

// ---- Hourly job -------------------------------------------------------------------

export async function hourly(env, now = Date.now()) {
  const log = { published: 0, withdrawn: 0, opened: 0, commented: 0, reopened: 0, feedback: 0, toldFixed: 0, errors: [] };
  const minSupport = num(env.RULE_MIN_SUPPORT, 3), minBad = num(env.RULE_WITHDRAW_BAD, 3);

  // 1. Community rules: publish limits that enough different people's sites stated.
  const since = now - 60 * 86400 * 1000;
  const { results: groups } = await env.DB.prepare('SELECT host, field, rule, COUNT(DISTINCT day || who) AS support FROM rule_reports WHERE created > ?1 GROUP BY host, field, rule').bind(since).all();
  const { results: existing } = await env.DB.prepare('SELECT * FROM community_rules').all();
  for (const d of decideRules(groups, existing, minSupport)) {
    const id = await ruleId(d.host, d.field);
    await env.DB.prepare(`INSERT INTO community_rules (id, host, field, rule, support, status, reason, created, updated) VALUES (?1, ?2, ?3, ?4, ?5, 'live', 'auto: ' || ?5 || ' reports', ?6, ?6)
      ON CONFLICT(host, field) DO UPDATE SET rule = ?4, support = ?5, status = 'live', reason = 'auto: ' || ?5 || ' reports', updated = ?6`).bind(id, d.host, d.field, d.rule, d.support, now).run();
    // Outcomes recorded against the old rule don't count against the new one.
    await env.DB.prepare('DELETE FROM rule_outcomes WHERE rule_id = ?1').bind(id).run();
    log.published++;
  }

  // 2. Take down rules people keep undoing or that sites still reject.
  const { results: live } = await env.DB.prepare("SELECT * FROM community_rules WHERE status = 'live'").all();
  for (const r of live) {
    const bad = await env.DB.prepare('SELECT COUNT(DISTINCT day || who) AS n FROM rule_outcomes WHERE rule_id = ?1 AND good = 0 AND created >= ?2').bind(r.id, r.updated).first();
    if (shouldWithdraw(r, bad.n, minBad)) {
      await env.DB.prepare("UPDATE community_rules SET status = 'withdrawn', reason = ?2, updated = ?3 WHERE id = ?1").bind(r.id, 'auto: ' + bad.n + ' undo/rejected after use', now).run();
      log.withdrawn++;
      try {
        await gh(env, 'POST', '/issues', { title: '[rules] withdrew community rule for ' + r.host + ' / ' + r.field, labels: ['rules'], body: 'Withdrawn automatically: ' + bad.n + ' people undid it or the site still rejected the file.\n\n```\n' + r.rule + '\n```\nIf the site changed its limits, new reports will publish the new rule on their own.' });
      } catch (e) { log.errors.push(String(e.message)); }
    }
  }

  // 3. GitHub issues for errors: open, daily update, reopen on regression.
  const { results: errs } = await env.DB.prepare(`SELECT g.*, (SELECT COUNT(*) FROM error_who w WHERE w.sig = g.sig) AS who_total FROM error_groups g
    WHERE g.class IN ('failure', 'cannot_fit') AND g.last_seen > ?1 ORDER BY g.total DESC LIMIT 30`).bind(now - 30 * 86400 * 1000).all();
  const opts = { minFailure: num(env.ISSUE_MIN_FAILURE, 2), minCannotFit: num(env.ISSUE_MIN_CANNOT_FIT, 5) };
  for (const g of errs) {
    try {
      // Pick up state changes made on GitHub (closed by a fix PR, reopened by hand).
      if (g.issue_number && now - (g.issue_synced_at || 0) > 6 * 3600 * 1000) {
        const is = await gh(env, 'GET', '/issues/' + g.issue_number);
        if (is && is.state && is.state !== g.issue_state) {
          g.closed_version = is.state === 'closed' ? g.last_version : null;
          g.issue_state = is.state;
          await env.DB.prepare('UPDATE error_groups SET issue_state = ?2, closed_version = ?3, issue_synced_at = ?4 WHERE sig = ?1').bind(g.sig, is.state, g.closed_version, now).run();
          g.issue_synced_at = now;
        }
      }
      const act = issueAction(g, now, opts);
      if (env.DEBUG_HOURLY) (log.decisions ||= []).push({ sig: g.sig.slice(0, 40), total: g.total, who: g.who_total, act, min: opts.minFailure });
      if (act === 'open') {
        const i = issueForError(g);
        const r = await gh(env, 'POST', '/issues', i);
        if (r.number) { await env.DB.prepare("UPDATE error_groups SET issue_number = ?2, issue_state = 'open', issue_synced_at = ?3, issue_total_at_sync = total WHERE sig = ?1").bind(g.sig, r.number, now).run(); log.opened++; }
      } else if (act === 'comment') {
        await gh(env, 'POST', '/issues/' + g.issue_number + '/comments', { body: 'Still happening: ' + g.total + ' reports in total (' + (g.total - (g.issue_total_at_sync || 0)) + ' new), latest in version ' + g.last_version + '.' });
        await env.DB.prepare('UPDATE error_groups SET issue_synced_at = ?2, issue_total_at_sync = total WHERE sig = ?1').bind(g.sig, now).run();
        log.commented++;
      } else if (act === 'reopen') {
        await gh(env, 'PATCH', '/issues/' + g.issue_number, { state: 'open', labels: ['auto-report', 'regression', g.class === 'failure' ? 'auto-fix' : 'improve'] });
        await gh(env, 'POST', '/issues/' + g.issue_number + '/comments', { body: 'Reopened automatically: this came back in version ' + g.last_version + ' (closed in ' + g.closed_version + ').' });
        await env.DB.prepare("UPDATE error_groups SET issue_state = 'open', issue_synced_at = ?2, issue_total_at_sync = total WHERE sig = ?1").bind(g.sig, now).run();
        log.reopened++;
      }
    } catch (e) { log.errors.push(String(e.message)); }
  }

  // 4. Every written report becomes an issue (without the email).
  const { results: fb } = await env.DB.prepare('SELECT * FROM feedback WHERE issue_number IS NULL ORDER BY id LIMIT 20').all();
  for (const f of fb) {
    try {
      const r = await gh(env, 'POST', '/issues', issueForFeedback(f));
      if (r.number) { await env.DB.prepare('UPDATE feedback SET issue_number = ?2 WHERE id = ?1').bind(f.id, r.number).run(); log.feedback++; }
      else if (r.skipped) break;
    } catch (e) { log.errors.push(String(e.message)); break; }
  }

  // 4b. People who left an email get one "it's fixed" email once the fix is in a published version.
  if (env.RESEND_API_KEY) {
    const { results: waiting } = await env.DB.prepare(`SELECT * FROM feedback WHERE email IS NOT NULL AND issue_number IS NOT NULL AND notify_state IS NULL
      ORDER BY COALESCE(notify_checked, 0), id LIMIT 10`).all();
    let release = null;
    if (waiting.length) {
      try { release = await gh(env, 'GET', '/releases/latest'); } catch (e) { log.errors.push(String(e.message)); }
    }
    for (const f of release && !release.skipped ? waiting : []) {
      try {
        const issue = await gh(env, 'GET', '/issues/' + f.issue_number);
        const act = fixedNotice(f, issue, release, now);
        if (act === 'send') {
          const version = release.tag_name.replace(/^v/, '');
          await sendMail(env, f.email, fixedEmail(f, version), 'uplozo-fixed-' + f.id);
          await env.DB.prepare("UPDATE feedback SET notify_state = 'sent', notified_version = ?2, notify_checked = ?3 WHERE id = ?1").bind(f.id, version, now).run();
          await gh(env, 'POST', '/issues/' + f.issue_number + '/comments', { body: 'The person who wrote this report was emailed that it is fixed in ' + version + ' (their email stays in the database, not here).' }).catch(() => {});
          log.toldFixed++;
        } else {
          await env.DB.prepare('UPDATE feedback SET notify_state = ?2, notify_checked = ?3 WHERE id = ?1').bind(f.id, act === 'skip' ? 'skipped' : null, now).run();
        }
      } catch (e) { log.errors.push(String(e.message)); }
    }
  }

  // 5. Keep only what's needed.
  const old = (d) => dayOf(now - d * 86400 * 1000);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM error_who WHERE day < ?1').bind(old(30)),
    env.DB.prepare('DELETE FROM error_daily WHERE day < ?1').bind(old(180)),
    env.DB.prepare('DELETE FROM rule_reports WHERE created < ?1').bind(now - 180 * 86400 * 1000),
    env.DB.prepare('DELETE FROM rule_outcomes WHERE created < ?1').bind(now - 180 * 86400 * 1000),
    env.DB.prepare('DELETE FROM site_errors WHERE day < ?1').bind(old(180)),
    env.DB.prepare('UPDATE feedback SET email = NULL WHERE created < ?1').bind(now - 365 * 86400 * 1000),
    env.DB.prepare("INSERT INTO meta (k, v) VALUES ('last_hourly', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(JSON.stringify({ at: now, ...log })),
  ]);
  return log;
}

// ---- Admin ------------------------------------------------------------------------

async function summary(env, now = Date.now()) {
  const week = now - 7 * 86400 * 1000;
  const top = await env.DB.prepare('SELECT sig, code, class, stage, msg, total, last_version, issue_number, issue_state FROM error_groups WHERE last_seen > ?1 ORDER BY total DESC LIMIT 20').bind(week).all();
  const counts = await env.DB.prepare('SELECT version, key, SUM(n) AS n FROM counts_daily WHERE day >= ?1 GROUP BY version, key ORDER BY version DESC').bind(dayOf(week)).all();
  const rules = await env.DB.prepare('SELECT status, COUNT(*) AS n FROM community_rules GROUP BY status').all();
  const sites = await env.DB.prepare('SELECT host, field, code, SUM(n) AS n FROM site_errors WHERE day >= ?1 GROUP BY host, field, code ORDER BY n DESC LIMIT 20').bind(dayOf(week)).all();
  const fb = await env.DB.prepare('SELECT category, COUNT(*) AS n FROM feedback WHERE created > ?1 GROUP BY category').bind(week).all();
  const last = await env.DB.prepare("SELECT v FROM meta WHERE k = 'last_hourly'").first();
  // Per version: how often people undo or the site still rejects (lower is better).
  const byVersion = {};
  for (const r of counts.results) { const v = (byVersion[r.version] ||= {}); const k = r.key.split(':')[0]; v[k] = (v[k] || 0) + r.n; }
  for (const v of Object.values(byVersion)) { v.undoRate = v.fixed ? +((v.undo || 0) / v.fixed).toFixed(3) : null; v.retryRate = v.fixed ? +((v.retry || 0) / v.fixed).toFixed(3) : null; }
  return { week: { topErrors: top.results, byVersion, sitesWithProblems: sites.results, feedback: fb.results }, communityRules: rules.results, lastHourly: safeJson(last && last.v) };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    try {
      if (url.pathname === '/v1/health') return json({ ok: true });
      if (url.pathname === '/v1/rules' && req.method === 'GET') return json(await rulesPayload(env), 200, { 'cache-control': 'public, max-age=3600' });
      if ((url.pathname === '/v1/events' || url.pathname === '/v1/feedback') && req.method === 'POST') {
        if (await limited(req, env)) return json({ ok: false, error: 'slow down' }, 429);
        const who = await whoHash(req.headers.get('cf-connecting-ip') || 'local', dayOf(), env.SALT || '');
        if (url.pathname === '/v1/events') return json({ ok: true, ...(await ingestEvents(env, await readJson(req, 64 * 1024), who)) }, 202);
        return json({ ok: true, ...(await ingestFeedback(env, await readJson(req, 16 * 1024))) }, 202);
      }
      if (url.pathname.startsWith('/admin/')) {
        if (!isAdmin(req, env)) return json({ ok: false }, 401);
        if (url.pathname === '/admin/summary') return json(await summary(env));
        const m = url.pathname.match(/^\/admin\/feedback\/(\d+)$/);
        if (m) return json(await env.DB.prepare('SELECT * FROM feedback WHERE id = ?1').bind(Number(m[1])).first());
        if (url.pathname === '/admin/rules' && req.method === 'POST') {
          // { host, field, rule, status: 'manual' | 'withdrawn' }: set or take down a rule by hand.
          const b = await readJson(req, 8 * 1024);
          const host = cleanHost(b.host), field = cleanField(b.field || ''), rule = canonicalRule(b.rule);
          if (!host || !field || (!rule && b.status !== 'withdrawn')) return json({ ok: false, error: 'host, field and rule needed' }, 400);
          const id = await ruleId(host, field), now = Date.now();
          await env.DB.prepare(`INSERT INTO community_rules (id, host, field, rule, support, status, reason, created, updated) VALUES (?1, ?2, ?3, ?4, 0, ?5, 'admin', ?6, ?6)
            ON CONFLICT(host, field) DO UPDATE SET rule = COALESCE(?4, rule), status = ?5, reason = 'admin', updated = ?6`).bind(id, host, field, rule || '{}', b.status === 'withdrawn' ? 'withdrawn' : 'manual', now).run();
          return json({ ok: true, id });
        }
        if (url.pathname === '/admin/run-hourly' && req.method === 'POST') {
          // ?minFailure=1 lets the setup check open an issue from a single test report.
          const mf = url.searchParams.get('minFailure');
          // (Object.create keeps bindings and secrets, which a {...env} copy would drop.)
          return json(await hourly(mf ? Object.assign(Object.create(env), { ISSUE_MIN_FAILURE: mf, DEBUG_HOURLY: url.searchParams.get('debug') }) : env));
        }
      }
      return json({ ok: false, error: 'not found' }, 404);
    } catch (e) {
      return json({ ok: false, error: e.status ? e.message : 'server error' }, e.status || 500);
    }
  },
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(hourly(env, controller.scheduledTime || Date.now()));
  },
};

export { cmpVersion };
