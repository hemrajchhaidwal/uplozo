// Helpers for the daily SEO run (scripts/seo/daily.mjs). No dependencies: Node 22's fetch and crypto only.
import { createSign } from 'node:crypto';

export const ORIGIN = process.env.SITE_ORIGIN || 'https://uplozo.globlly.com';
export const UA = 'UplozoSEOCheck/1.0 (+https://uplozo.globlly.com/about/)';

export async function get(url, opts = {}) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { redirect: 'follow', ...opts, headers: { 'user-agent': UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(opts.timeout || 30000) });
    const text = opts.binary ? (await r.body?.cancel().catch(() => {}), '') : await r.text();
    return { ok: r.ok, status: r.status, url: r.url, text, ms: Date.now() - t0, headers: r.headers };
  } catch (e) { return { ok: false, status: 0, error: String(e.message || e), text: '', ms: Date.now() - t0 }; }
}

// ---- reading a page's head (simple and good enough for pages we build ourselves) ----
const attr = (tag, name) => { const m = tag.match(new RegExp('\\s' + name + '\\s*=\\s*"([^"]*)"', 'i')) || tag.match(new RegExp('\\s' + name + "\\s*=\\s*'([^']*)'", 'i')); return m ? m[1] : null; };
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
export function readHead(html) {
  const tags = (re) => [...html.matchAll(re)].map((m) => m[0]);
  const metas = tags(/<meta\b[^>]*>/gi), links = tags(/<link\b[^>]*>/gi);
  const meta = (n) => { const t = metas.find((x) => (attr(x, 'name') || attr(x, 'property') || '').toLowerCase() === n); return t ? decode(attr(t, 'content') || '') : null; };
  return {
    title: decode(((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim()),
    description: meta('description'),
    robots: meta('robots'),
    canonical: (links.find((x) => (attr(x, 'rel') || '').toLowerCase() === 'canonical') || '').match(/href="([^"]+)"/)?.[1] || null,
    hreflang: links.filter((x) => attr(x, 'hreflang')).map((x) => [attr(x, 'hreflang'), attr(x, 'href')]),
    h1: (html.match(/<h1[\s>]/gi) || []).length,
    jsonld: [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]),
    links: [...html.matchAll(/<a\b[^>]*href="([^"#]+)/gi)].map((m) => m[1]),
  };
}

// ---- Google Search Console (service account, read-only) ----
const b64url = (b) => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const tokens = {};
export const READ = 'https://www.googleapis.com/auth/webmasters.readonly';
export const WRITE = 'https://www.googleapis.com/auth/webmasters'; // only used to (re)submit the sitemap
export async function googleToken(saJson, scope = READ) {
  if (tokens[scope]) return tokens[scope];
  const sa = JSON.parse(saJson);
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64url(JSON.stringify({ iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = createSign('RSA-SHA256').update(unsigned).sign(sa.private_key);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + unsigned + '.' + b64url(sig) });
  const j = await r.json();
  if (!j.access_token) throw new Error('Google sign-in failed: ' + (j.error_description || j.error || r.status));
  tokens[scope] = j.access_token;
  return tokens[scope];
}
export async function gapi(saJson, url, body, { method, scope } = {}) {
  const t = await googleToken(saJson, scope);
  const r = await fetch(url, { method: method || (body ? 'POST' : 'GET'), headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || 'HTTP ' + r.status);
  return j;
}
export const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

// Typical click-through rate by position (rounded from public studies); a page far below it has a weak title.
export const EXPECTED_CTR = [0, 0.28, 0.15, 0.1, 0.07, 0.05, 0.04, 0.03, 0.025, 0.02, 0.018];
