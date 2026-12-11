// Built-in portal limits (src/rules/portals.json): only from official notices, and only used when verified.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../../src/rules/portals.json', import.meta.url), 'utf8'));
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const verified = data.portals.filter((p) => p.verified);

test('every verified portal entry is complete and sane', () => {
  assert.ok(verified.length > 0);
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
  for (const p of data.portals.filter((x) => !x.verified)) assert.equal(p.verifiedAt, null);
});

test('SSC signature: JPEG 10-20 KB from the official 2026 notice', () => {
  const e = verified.find((p) => p.host === 'ssc.gov.in' && p.match.labelIncludes === 'signature');
  assert.ok(e);
  assert.deepEqual(e.rule.types, ['image/jpeg']);
  assert.deepEqual(e.rule.sizeKB, { min: 10, max: 20 });
  assert.match(e.sourceUrl, /^https:\/\/ssc\.gov\.in\//);
});

test('IBPS: photo, signature, thumb and declaration from the official RRB XV notice', () => {
  const want = { photo: [20, 50, 200, 230], signature: [10, 20, 140, 60], thumb: [20, 50, 240, 240], declaration: [50, 100, 800, 400] };
  for (const [k, [min, max, w, h]] of Object.entries(want)) {
    const e = verified.find((p) => p.host === 'ibpsonline.ibps.in' && p.match.labelIncludes === k);
    assert.ok(e, k);
    assert.deepEqual(e.rule.types, ['image/jpeg']);
    assert.deepEqual(e.rule.sizeKB, { min, max });
    assert.deepEqual([e.rule.pixels.width, e.rule.pixels.height], [w, h]);
    assert.match(e.sourceUrl, /^https:\/\/www\.ibps\.in\//);
  }
});

test('NEET UG: photo, signature and category certificate from the 2026 bulletin; thumb stays unverified', () => {
  const want = { photo: ['image/jpeg', 10, 200], signature: ['image/jpeg', 10, 100], category: ['application/pdf', 50, 300] };
  for (const [k, [type, min, max]] of Object.entries(want)) {
    const e = verified.find((p) => p.host === 'exams.nta.ac.in' && p.path === '/NEET-UG' && p.match.labelIncludes === k);
    assert.ok(e, k);
    assert.deepEqual(e.rule.types, [type]);
    assert.deepEqual(e.rule.sizeKB, { min, max });
    assert.equal(e.rule.pixels, null);
    assert.match(e.sourceUrl, /^https:\/\/cdnbbsr\.s3waas\.gov\.in\/.*\.pdf$/);
  }
  const thumb = data.portals.find((p) => p.host === 'exams.nta.ac.in' && p.match.labelIncludes === 'thumb');
  assert.equal(thumb.verified, false);
});

test('JEE Main 2027 bulletin: photo, signature and PDF documents', () => {
  const want = { photo: ['image/jpeg', 10, 200], signature: ['image/jpeg', 10, 100], certificate: ['application/pdf', 50, 300], passport: ['application/pdf', 50, 300] };
  for (const [k, [type, min, max]] of Object.entries(want)) {
    const e = verified.find((p) => p.host === 'jeemain.nta.nic.in' && p.match.labelIncludes === k);
    assert.ok(e, k);
    assert.deepEqual(e.rule.types, [type]);
    assert.deepEqual(e.rule.sizeKB, { min, max });
    assert.equal(e.rule.pixels, null);
    assert.match(e.sourceUrl, /^https:\/\/cdnbbsr\.s3waas\.gov\.in\/.*\.pdf$/);
  }
});

test('NTA CUET UG: photo, signature, certificate and identity proof from the 2026 bulletin', () => {
  const want = { photo: ['image/jpeg', 10, 200], signature: ['image/jpeg', 10, 50], certificate: ['application/pdf', 50, 300], identity: ['image/jpeg', 10, 200] };
  for (const [k, [type, min, max]] of Object.entries(want)) {
    const e = verified.find((p) => p.host === 'cuet.nta.nic.in' && p.match.labelIncludes === k);
    assert.ok(e, k);
    assert.deepEqual(e.rule.types, [type]);
    assert.deepEqual(e.rule.sizeKB, { min, max });
    assert.equal(e.rule.pixels, null);
    assert.match(e.sourceUrl, /^https:\/\/cdnbbsr\.s3waas\.gov\.in\/.*\.pdf$/);
  }
});

test('SBI PO: photo, signature, thumb and declaration from the official June 2026 notice', () => {
  const want = { photo: [20, 50, 200, 230], signature: [10, 20, 140, 60], thumb: [20, 50, 240, 240], declaration: [50, 100, 800, 400] };
  for (const [k, [min, max, w, h]] of Object.entries(want)) {
    const e = verified.find((p) => p.path === '/sbipojun26' && p.match.labelIncludes === k);
    assert.ok(e, k);
    assert.equal(e.host, 'ibpsonline.ibps.in');
    assert.deepEqual(e.rule.types, ['image/jpeg']);
    assert.deepEqual(e.rule.sizeKB, { min, max });
    assert.deepEqual([e.rule.pixels.width, e.rule.pixels.height], [w, h]);
    assert.equal(e.verifiedAt, '2026-11-24');
    assert.match(e.sourceUrl, /^https:\/\/ibpsreg\.ibps\.in\/sbipojun26\//);
  }
});

test('UPSC: photo 20-200 KB and signature 20-100 KB from the official upload instructions', () => {
  const want = { photo: [20, 200], signature: [20, 100] };
  for (const [k, [min, max]] of Object.entries(want)) {
    const e = verified.find((p) => p.host === 'upsconline.nic.in' && p.match.labelIncludes === k);
    assert.ok(e, k);
    assert.deepEqual(e.rule.types, ['image/jpeg']);
    assert.deepEqual(e.rule.sizeKB, { min, max });
    assert.equal(e.rule.pixels, null);
    assert.match(e.sourceUrl, /^https:\/\/upsconline\.nic\.in\/.*\.pdf$/);
  }
});

test('GATE 2027: photo and signature from the official GATE 2027 page', () => {
  const want = { photo: [5, 600, 530, 690, 200, 260], signature: [3, 300, 580, 180, 250, 80] };
  for (const [k, [min, max, w, h, minW, minH]] of Object.entries(want)) {
    const e = verified.find((p) => p.host === 'gate2027.iitm.ac.in' && p.match.labelIncludes === k);
    assert.ok(e, k);
    assert.deepEqual(e.rule.types, ['image/jpeg']);
    assert.deepEqual(e.rule.sizeKB, { min, max });
    assert.deepEqual([e.rule.pixels.width, e.rule.pixels.height, e.rule.pixels.minWidth, e.rule.pixels.minHeight, e.rule.pixels.mode], [w, h, minW, minH, 'max']);
    assert.equal(e.sourceUrl, 'https://gate2027.iitm.ac.in/photograph_and_signature');
  }
});

test('National Scholarship Portal: bank passbook PDF or JPEG up to 200 KB from the official SOP', () => {
  const e = verified.find((p) => p.host === 'scholarships.gov.in' && p.match.labelIncludes === 'passbook');
  assert.ok(e);
  assert.deepEqual(e.rule.types, ['application/pdf', 'image/jpeg']);
  assert.equal(e.rule.sizeKB.max, 200);
  assert.equal(e.rule.pixels, null);
  assert.match(e.sourceUrl, /^https:\/\/scholarships\.gov\.in\//);
});

test('UPPSC: photo under 50 KB (5x6 cm) and signature under 30 KB (6x3 cm) at 200 DPI from the official guideline', () => {
  const want = { photo: [50, 394, 472], signature: [30, 472, 236] };
  for (const [k, [max, w, h]] of Object.entries(want)) {
    const e = verified.find((p) => p.host === 'uppsc.up.nic.in' && p.match.labelIncludes === k);
    assert.ok(e, k);
    assert.equal(e.rule.sizeKB.max, max);
    assert.deepEqual([e.rule.pixels.width, e.rule.pixels.height, e.rule.pixels.mode], [w, h, 'max']);
    assert.equal(e.sourceUrl, 'https://uppsc.up.nic.in/CMS/OTR_DOC/OTR_PHOTO_INSTRUCTION.pdf');
  }
});
