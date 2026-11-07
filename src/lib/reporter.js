// Background page side of reporting: a small queue in local storage, sent in batches.
// Everything goes through prepare() in telemetry.js first. Nothing is sent when the user turned reports off.
import { prepare, validRules, scrub, cleanHost, ruleSummary } from './telemetry.js';
import { settings } from './store.js';

/* global UPLOZO_API */
export const API = typeof UPLOZO_API === 'string' ? UPLOZO_API : 'https://api.uplozo.globlly.com';
const MAX_QUEUE = 60;
const day = () => new Date().toISOString().slice(0, 10);

function context() {
  const m = chrome.runtime.getManifest();
  const ua = (navigator.userAgentData && navigator.userAgentData.brands) || [];
  const brand = ua.find((b) => /Chrome|Edge|Opera|Brave/i.test(b.brand) && !/Not/i.test(b.brand)) || {};
  return {
    version: m.version,
    build: (m.host_permissions || []).length ? 'all-sites' : 'ask-per-site',
    browser: (brand.brand || 'Chromium').replace(/Google /, '') + ' ' + (brand.version || ''),
    os: (navigator.userAgentData && navigator.userAgentData.platform) || '',
    lang: (navigator.language || '').slice(0, 5),
  };
}

/** Add one event to the queue. Repeats of the same problem on the same day become a count. */
export async function record(raw) {
  const s = await settings();
  if (s.telemetry === false) return;
  const e = prepare(raw, s);
  const { tq = [] } = await chrome.storage.local.get('tq');
  const d = day();
  const same = tq.find((x) => x.sig === e.sig && x.day === d && x.host === e.host && x.field === e.field);
  if (same) same.n = (same.n || 1) + 1;
  else tq.push({ ...e, day: d, n: 1 });
  await chrome.storage.local.set({ tq: tq.slice(-MAX_QUEUE) });
  // Send soon, so a crash right after doesn't lose it. Chrome runs alarms at most every 30 seconds.
  chrome.alarms && chrome.alarms.create('uplozo-flush-soon', { delayInMinutes: 0.5 });
}

/** Daily counts (fixed, undone, retried...), sent once a day. They show whether fixes are working. */
export async function count(name, extra = {}) {
  const s = await settings();
  if (s.telemetry === false) return;
  const { tc = {} } = await chrome.storage.local.get('tc');
  const d = day();
  if (tc.day && tc.day !== d && tc.counts) {
    await record({ type: 'counts', code: 'daily', counts: tc.counts, day: tc.day });
    tc.counts = {};
  }
  tc.day = d;
  tc.counts = tc.counts || {};
  const key = name + (extra.source ? ':' + extra.source : '');
  tc.counts[key] = (tc.counts[key] || 0) + 1;
  await chrome.storage.local.set({ tc });
}

let flushing = null;
/** Send what's queued. Kept for the next try if the network is down. */
export function flush() {
  if (flushing) return flushing;
  flushing = (async () => {
    const s = await settings();
    const { tq = [] } = await chrome.storage.local.get('tq');
    if (s.telemetry === false) { if (tq.length) await chrome.storage.local.remove('tq'); return { sent: 0, off: true }; }
    if (!tq.length) return { sent: 0 };
    try {
      const res = await fetch(API + '/v1/events', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ schema: 1, ...context(), events: tq }), credentials: 'omit', cache: 'no-store' });
      if (!res.ok && res.status !== 400) return { sent: 0, status: res.status };
      // Remove only what we sent; new events may have arrived meanwhile.
      const { tq: now = [] } = await chrome.storage.local.get('tq');
      await chrome.storage.local.set({ tq: now.slice(tq.length) });
      return { sent: tq.length, status: res.status };
    } catch (e) {
      return { sent: 0, error: String(e && e.message) };
    }
  })().finally(() => { flushing = null; });
  return flushing;
}

/** A report the user wrote. Sent right away (it's their explicit action), even if automatic reports are off. */
export async function sendFeedback(f) {
  const s = await settings();
  const body = {
    schema: 1, ...context(),
    category: ['rejected', 'looks_bad', 'wrong_size', 'not_caught', 'idea', 'other'].includes(f.category) ? f.category : 'other',
    text: String(f.text || '').replace(/\d[\d\s-]{7,}\d/g, '[number]').slice(0, 2000),
    email: /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(f.email || '') ? f.email.slice(0, 120) : undefined,
    host: f.includeSite ? cleanHost(f.host) : undefined,
    field: f.includeSite && f.field ? scrub(f.field, 60) : undefined,
    fix: f.fix ? {
      fromType: String(f.fix.fromType || '').slice(0, 8), toType: String(f.fix.toType || '').slice(0, 8),
      fromKB: Math.round((f.fix.fromBytes || 0) / 1024), toKB: Math.round((f.fix.toBytes || 0) / 1024),
      w: f.fix.toW, h: f.fix.toH, ssim: typeof f.fix.ssim === 'number' ? +f.fix.ssim.toFixed(3) : undefined,
      source: f.fix.source, rule: ruleSummary(f.fix.rule),
    } : undefined,
    settings: { language: s.language, autoHideMs: s.autoHideMs },
  };
  try {
    const res = await fetch(API + '/v1/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', cache: 'no-store' });
    return { ok: res.ok, status: res.status };
  } catch (e) {
    // Keep it and try again with the next batch.
    const { fq = [] } = await chrome.storage.local.get('fq');
    await chrome.storage.local.set({ fq: [...fq, body].slice(-10) });
    return { ok: false, queued: true };
  }
}

export async function retryFeedback() {
  const { fq = [] } = await chrome.storage.local.get('fq');
  if (!fq.length) return;
  const left = [];
  for (const body of fq) {
    try { const r = await fetch(API + '/v1/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit' }); if (!r.ok) left.push(body); } catch { left.push(body); }
  }
  await chrome.storage.local.set({ fq: left });
}

/** Download field limits learned from many users. Data only (validated), never code. Sends nothing about the user. */
export async function syncRules() {
  const s = await settings();
  if (s.remoteRules === false) { await chrome.storage.local.remove('communityRules'); return { off: true }; }
  try {
    const res = await fetch(API + '/v1/rules', { credentials: 'omit', cache: 'no-store' });
    if (!res.ok) return { status: res.status };
    const v = validRules(await res.json());
    if (!v) return { invalid: true };
    await chrome.storage.local.set({ communityRules: { ...v, at: Date.now() } });
    return { rules: v.rules.length };
  } catch (e) {
    return { error: String(e && e.message) };
  }
}
