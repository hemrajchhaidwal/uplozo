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

test('NEET UG: photo, signature and category certificate from the 2026 bulletin; thumb stays unverified', () => {
  const want = { photo: ['image/jpeg', 10, 200], signature: ['image/jpeg', 10, 100], category: ['application/pdf', 50, 300] };
  for (const [k, [type, min, max]] of Object.entries(want)) {
    const e = verified.find(p => p.host === 'exams.nta.ac.in' && p.path === '/NEET-UG' && p.match.labelIncludes === k);
    assert.ok(e, k);
    assert.deepEqual(e.rule.types, [type]);
    assert.deepEqual(e.rule.sizeKB, { min, max });
    assert.equal(e.rule.pixels, null);
    assert.match(e.sourceUrl, /^https:\/\/cdnbbsr\.s3waas\.gov\.in\/.*\.pdf$/);
    assert.equal(e.verifiedAt, '2026-11-14');
  }
  const thumb = data.portals.find(p => p.host === 'exams.nta.ac.in' && p.match.labelIncludes === 'thumb');
  assert.equal(thumb.verified, false);
});
