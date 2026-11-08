// Works out what an upload field wants, from five sources, most trusted first.
// Runs in the content script (needs the DOM).
import { parseText, TYPE_WORDS } from './parse-text.js';
import PORTALS from '../rules/portals.json';

export const PRESETS = {
  photo: { kind: 'photo', types: ['image/jpeg'], sizeKB: { min: 20, max: 50 }, pixels: null, label: 'Photo' },
  signature: { kind: 'signature', types: ['image/jpeg'], sizeKB: { min: 10, max: 20 }, pixels: null, label: 'Signature' },
  document: { kind: 'document', types: ['application/pdf'], sizeKB: { max: 1024 }, pixels: null, label: 'Document' },
};

// Used only when nothing at all is known and the file is big or in a format the field won't take.
export const FALLBACK = { types: ['image/jpeg'], sizeKB: { max: 500 }, pixels: { width: 1600, height: 1600, mode: 'max' }, fallback: true };

/** A verified built-in rule for this site and field, if any. Unverified entries are never used. */
export function builtinRule(host, path, input) {
  const label = (nearbyText(input) || '').toLowerCase();
  const id = ((input.name || '') + ' ' + (input.id || '')).toLowerCase();
  for (const p of PORTALS.portals || []) {
    if (!p.verified || p.host !== host.replace(/^www\./, '') || (p.path && !path.startsWith(p.path))) continue;
    const m = p.match || {};
    if ((m.name && id.includes(m.name.toLowerCase())) || (m.labelIncludes && label.includes(m.labelIncludes.toLowerCase()))) {
      const r = p.rule || {};
      return { types: r.types || [], sizeKB: r.sizeKB || null, pixels: r.pixels || null, pages: r.pages || null, kind: r.kind || null };
    }
  }
  return null;
}

/** A stable key for a field on a site: its name, id, or label words. */
export function fieldKey(input) {
  return input.name || input.id || (labelText(input) || '').trim().slice(0, 60).toLowerCase() || 'file';
}

function labelText(input) {
  if (input.labels && input.labels.length) return [...input.labels].map((l) => l.innerText || l.textContent).join(' ');
  const wrap = input.closest('label');
  return wrap ? wrap.innerText || wrap.textContent : '';
}

/** The `accept` attribute, as MIME types. */
export function typesFromAccept(accept) {
  if (!accept) return [];
  const out = new Set();
  for (let part of accept.split(',')) {
    part = part.trim().toLowerCase();
    if (!part) continue;
    if (part.startsWith('.')) {
      const t = TYPE_WORDS[part.slice(1)];
      if (t) out.add(t);
    } else if (part === 'image/*') {
      ['image/jpeg', 'image/png', 'image/webp'].forEach((x) => out.add(x));
    } else if (part === 'image/jpg') {
      out.add('image/jpeg');
    } else {
      out.add(part);
    }
  }
  return [...out];
}

/** Settings left in the page by common upload plugins and form builders. */
export function fromPluginAttributes(input) {
  const rule = {};
  const els = [input, input.closest('[data-max-size],[data-max-file-size],[data-maxsize],[data-allowed-types],[data-max-filesize],.dz-clickable,.filepond--root')].filter(Boolean);
  for (const el of els) {
    const d = el.dataset || {};
    const raw = d.maxSize || d.maxFileSize || d.maxsize || d.maxFilesize;
    if (raw) {
      const parsed = parseText('max ' + (/[a-z]/i.test(raw) ? raw : raw + (Number(raw) > 10000 ? '' : ' kb')));
      if (/^\d+$/.test(raw) && Number(raw) > 10000) rule.sizeKB = { max: Math.round(Number(raw) / 1024) };
      else if (parsed.sizeKB) rule.sizeKB = parsed.sizeKB;
    }
    if (d.allowedTypes || d.extensions) rule.types = typesFromAccept(String(d.allowedTypes || d.extensions).split(/[ ,|]+/).map((x) => (x.includes('/') || x.startsWith('.') ? x : '.' + x)).join(','));
  }
  // Contact Form 7: limit:2mb filetypes:jpg|png sit in the class list of the wrapper's input.
  const cls = input.className || '';
  const lim = cls.match(/limit[-:](\d+(?:kb|mb)?)/i);
  if (lim && !rule.sizeKB) rule.sizeKB = parseText('max ' + lim[1]).sizeKB;
  return rule;
}

/** Text a person would read next to the field: label, description, and nearby help lines. */
export function nearbyText(input) {
  const bits = [];
  bits.push(labelText(input));
  const desc = input.getAttribute('aria-describedby');
  if (desc) desc.split(/\s+/).forEach((id) => { const el = input.ownerDocument.getElementById(id); if (el) bits.push(el.innerText || el.textContent); });
  if (input.title) bits.push(input.title);
  // Walk up while the container holds only this one file field, so we never read a neighbour's rules.
  let el = input.parentElement, child = input;
  for (let depth = 0; el && depth < 5; depth++, child = el, el = el.parentElement) {
    if (el.querySelectorAll('input[type=file]').length > 1) { bits.push(ownSiblings(input, child)); break; }
    const txt = (el.innerText || el.textContent || '').trim();
    if (txt.length > 800) break;
    bits.push(txt);
  }
  return bits.filter(Boolean).join(' \n ');
}

// In a container with several file fields ("Left thumb" label, help, field, "Declaration" label, help, field),
// this field's text is the run of siblings between the previous field and the next one. Another field's
// <label for> ends the run on the way forward, so the next field's name and limits are never read.
// Only loose pieces (labels, paragraphs, hints) count: a whole group such as a fieldset, table row or section is
// another field's block, and scripts and headings are never help text.
const GROUP = 'fieldset,section,form,table,tr,tbody,ul,ol,li,article,h1,h2,h3,h4,h5,h6,hr';
const SKIP = 'script,style,template,noscript';
function ownSiblings(input, child) {
  if (child !== input && child.matches(GROUP)) return '';
  const other = (n) => n.nodeType === 1 && (n.matches('input[type=file]') || n.matches(GROUP) || n.querySelector('input[type=file]')
    || (n.matches('label[for]') && n.htmlFor !== input.id));
  const text = (n) => (n.nodeType === 3 ? n.textContent : n.innerText || n.textContent || '').trim();
  const out = [];
  let len = 0;
  // Backwards, nearest first: stop at the previous field, or once this field's own label is read.
  for (let n = child.previousSibling; n && len < 400; n = n.previousSibling) {
    if (n.nodeType === 1 && n.matches(SKIP)) continue;
    if (n.nodeType === 1 && (n.matches('input[type=file]') || n.matches(GROUP) || n.querySelector('input[type=file]'))) break;
    const t = text(n); if (t) { out.push(t); len += t.length; }
    if (n.nodeType === 1 && input.id && n.matches('label[for]') && n.htmlFor === input.id) break;
  }
  for (let n = child.nextSibling; n && len < 600; n = n.nextSibling) {
    if (n.nodeType === 1 && n.matches(SKIP)) continue;
    if (other(n)) break;
    const t = text(n); if (t) { out.push(t); len += t.length; }
  }
  return out.join(' ');
}

function merge(into, from, conf, source, sources) {
  let used = false;
  for (const k of ['types', 'sizeKB', 'pixels', 'pages', 'kind', 'dpi', 'look']) {
    const v = from[k];
    const empty = v == null || (Array.isArray(v) && !v.length);
    if (empty || into[k] != null) continue;
    into[k] = v;
    into._conf[k] = conf;
    into._src[k] = source;
    used = true;
  }
  if (used) sources.push(source);
}

/** A rule learned from many users for this site and field (downloaded, validated data). */
export function communityRule(host, input, community) {
  if (!community || !Array.isArray(community.rules)) return null;
  const h = (host || '').toLowerCase().replace(/^www\./, '');
  const k = fieldKey(input).toLowerCase();
  return community.rules.find((r) => r.host === h && r.field === k) || null;
}

/**
 * @param {HTMLInputElement} input
 * @param {object|null} saved a rule saved earlier for this site and field
 * @param {{rules:Array}|null} [community] limits learned from many users
 * @returns {{rule:object, confidence:number, source:string, ruleId?:string}}
 */
export function detectRule(input, saved, community) {
  const rule = { _conf: {}, _src: {} };
  const sources = [];
  if (saved) merge(rule, saved, 0.95, 'saved', sources);
  const built = builtinRule(location.hostname || '', location.pathname || '/', input);
  if (built) merge(rule, built, 0.95, 'builtin', sources);
  const comm = communityRule(location.hostname || '', input, community);
  if (comm) merge(rule, comm.rule, 0.9, 'community', sources);
  merge(rule, { types: typesFromAccept(input.getAttribute('accept')) }, 0.9, 'accept', sources);
  merge(rule, fromPluginAttributes(input), 0.8, 'plugin', sources);
  merge(rule, parseText(nearbyText(input)), 0.6, 'text', sources);

  const c = rule._conf, src = rule._src;
  delete rule._conf;
  delete rule._src;
  // How sure are we about the limits that matter for fixing a file?
  const limits = [c.sizeKB, c.pixels].filter(Boolean);
  const confidence = limits.length ? Math.max(...limits) : c.types ? 0.4 : 0;
  // Name the source of the limit that matters (size first, then pixels), so the card tells the truth.
  const source = src.sizeKB || src.pixels || src.types || 'none';
  return { rule, confidence, source, ruleId: source === 'community' ? comm.id : undefined };
}

export function presetFor(kind) {
  return PRESETS[kind] || PRESETS.photo;
}
