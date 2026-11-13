import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../../src/rules/portals.json', import.meta.url), 'utf8'));
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const verified = data.portals.filter(p => p.verified);

test('every verified portal entry is complete and sane', () => {
  for (const p of verified) {
    assert.match(p.sourceUrl, /^https:\/\//, p.host);
    assert.match(p.verifiedAt, /^\d{4}-\d{2}-\d{2}$/, p.host);
    for (const t of p.rule.types) assert.ok(ALLOWED.includes(t), `${p.host} type ${t}`);
    const s = p.rule.sizeKB;
    if (s) assert.ok(s.min >= 1 && s.max <= 10240 && s.min <= s.max, `${p.host} size`);
    const px = p.rule.pixels;
    if (px) for (const v of [px.width, px.height]) assert.ok(v >= 16 && v <= 5000, `${p.host} pixels`);
  }
});

test('unverified entries carry no verification date', () => {
  for (const p of data.portals.filter(x => !x.verified)) assert.equal(p.verifiedAt, null);
});

test('IBPS: photo, signature, thumb and declaration from the official RRB XV notice', () => {
  const want = { photo: [20, 50, 200, 230], signature: [10, 20, 140, 60], thumb: [20, 50, 240, 240], declaration: [50, 100, 800, 400] };
  for (const [k, [min, max, w, h]] of Object.entries(want)) {
    const e = verified.find(p => p.host === 'ibpsonline.ibps.in' && p.match.labelIncludes === k);
    assert.ok(e, k);
    assert.deepEqual(e.rule.types, ['image/jpeg']);
    assert.deepEqual(e.rule.sizeKB, { min, max });
    assert.deepEqual([e.rule.pixels.width, e.rule.pixels.height], [w, h]);
    assert.match(e.sourceUrl, /^https:\/\/www\.ibps\.in\//);
  }
});
