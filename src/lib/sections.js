// A form's instructions often list several uploads at once ("Photograph: JPG, 20-50 KB ... Signature: 10-20 KB").
// Read from a screenshot or copied text, they arrive as one block. This splits them into one part per upload, so
// the limits of the photo and the signature never get mixed.
import { normalize, parseText } from './parse-text.js';

const hasLimits = (r) => !!(r.sizeKB || r.pixels || r.types.length || r.pages);

// The kind of upload a line names, when it names only one ("Photograph: ..."; not "photo and signature in JPG").
const KINDS = {
  photo: /\bphoto(graph)?s?\b|passport\s*size|\bselfie|\bpicture\b/,
  signature: /\bsignature|\bsign\b/,
  thumb: /thumb\s*(impression|print)|left\s*thumb/,
  document: /certificate|declaration|marksheet|mark\s*sheet|\bdocument|\bproof\b|\bresume\b|\bcv\b|\bid\s*card|aadha?ar|\bpan\s*card/,
};
function lineKind(line) {
  const t = normalize(line);
  const found = Object.keys(KINDS).filter((k) => KINDS[k].test(t));
  return found.length === 1 ? found[0] : null;
}

/**
 * @param {string} text
 * @returns {{kind: string|null, text: string, rule: ReturnType<typeof parseText>}[]} parts that have limits, in order
 */
export function splitByField(text) {
  // (No look-behind in the pattern: the Android screen must also parse on old WebViews.)
  const lines = String(text || '').replace(/([.;])\s+(?=[A-Z\u0900-\u097F])/g, '$1\n').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const parts = [];
  let cur = { kind: null, lines: [] };
  for (const line of lines) {
    const k = lineKind(line);
    // A line naming an upload starts a new part: after general lines (they apply to every part, see below), or
    // after another upload's part once that part has its own limits.
    if (k && k !== cur.kind && (cur.kind ? hasLimits(parseText(cur.lines.join('\n'))) : cur.lines.length > 0)) { parts.push(cur); cur = { kind: k, lines: [] }; }
    // A heading such as "Instructions for uploading documents" names a kind but has no limits: the next named upload wins.
    else if (k && cur.kind && k !== cur.kind) cur.kind = k;
    if (k && !cur.kind) cur.kind = k;
    cur.lines.push(line);
  }
  parts.push(cur);
  // Lines before the first named upload (general rules such as "JPG only") apply to every part.
  const out = parts.map((p) => ({ kind: p.kind, text: p.lines.join('\n') })).map((p) => ({ ...p, rule: parseText(p.text) }));
  const general = out[0] && !out[0].kind && out.length > 1 ? out.shift() : null;
  return out.filter((p) => hasLimits(p.rule) || (general && hasLimits(general.rule)))
    .map((p) => (general ? { ...p, text: general.text + '\n' + p.text, rule: parseText(general.text + '\n' + p.text) } : p))
    .filter((p) => hasLimits(p.rule));
}
