// Limits written next to the link or button that opened an upload box.
// Some portals (RajKaj e-office, for one) show "Attach File(s) [Max: 50 MB] [Allowed Type: .PDF]" on the form,
// and the file field itself sits in a separate "File Upload" popup with no limits near it. When a field has no
// limits of its own, Uplozo uses the ones written next to what the person clicked just before.
import { parseText } from './parse-text.js';

export const OPENER_MS = 2 * 60 * 1000; // how long a click's limits stay usable for the next pick

const FILE_INPUT = 'input[type=file]';
const CLICKABLE = 'a,button,[role=button],input[type=button],input[type=submit],input[type=image],[onclick]';

/**
 * The limits written around a clicked element, or null.
 * Walks up at most 4 levels while the text stays short, and stops at a block that holds a file field of its own
 * (that field reads its own text when a file is picked, so the click says nothing extra).
 * @param {Element} el the clicked element
 * @returns {{types:string[], sizeKB:object|null, pages:number|null}|null}
 */
export function openerRule(el) {
  if (!el || typeof el.closest !== 'function') return null;
  if (el.closest(FILE_INPUT) || el.closest('label')?.querySelector?.(FILE_INPUT)) return null;
  // Only something meant to be clicked (a link or a button) opens an upload box; clicks on plain text don't count.
  const opener = el.closest(CLICKABLE);
  if (!opener) return null;
  let found = null;
  for (let node = opener, depth = 0; node && depth < 4; depth++, node = node.parentElement) {
    if (node.querySelector && node.querySelector(FILE_INPUT)) break;
    const text = String(node.innerText || node.textContent || '').trim();
    if (text.length > 800) break;
    if (!text) continue;
    const p = parseText(text);
    if (p.sizeKB || p.pages) return pick(p);
    if (!found && p.types.length) found = pick(p);
  }
  return found;
}

const pick = (p) => ({ types: p.types || [], sizeKB: p.sizeKB || null, pages: p.pages || null });

/**
 * The field's rule with the clicked link's limits added, or null when they don't apply:
 * the field already shows limits of its own, the click said nothing, or the file types disagree.
 */
export function withOpener(rule, opener) {
  if (!opener || !rule) return null;
  if (rule.sizeKB || rule.pixels || rule.pages) return null;
  const own = rule.types || [];
  const theirs = opener.types || [];
  if (own.length && theirs.length && !own.some((t) => theirs.includes(t))) return null;
  if (!opener.sizeKB && !opener.pages && !theirs.length) return null;
  return {
    ...rule,
    types: own.length ? own : theirs,
    sizeKB: opener.sizeKB || null,
    pages: opener.pages || null,
  };
}

/** Only plain numbers and MIME types cross between frames: never page text. */
export function cleanOpener(r) {
  if (!r || typeof r !== 'object') return null;
  const num = (v) => (typeof v === 'number' && isFinite(v) && v > 0 ? v : undefined);
  const types = Array.isArray(r.types) ? r.types.filter((t) => typeof t === 'string' && /^[a-z]+\/[\w.+-]+$/i.test(t)).slice(0, 12) : [];
  let sizeKB = null;
  if (r.sizeKB && typeof r.sizeKB === 'object') {
    const min = num(r.sizeKB.min), max = num(r.sizeKB.max);
    if (min != null || max != null) sizeKB = { ...(min != null ? { min } : {}), ...(max != null ? { max } : {}) };
  }
  const pages = num(r.pages) ? Math.floor(r.pages) : null;
  if (!types.length && !sizeKB && !pages) return null;
  return { types, sizeKB, pages };
}
