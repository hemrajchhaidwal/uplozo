import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitByField } from '../../src/lib/sections.js';

test('one upload: one part', () => {
  const p = splitByField('Upload photograph in JPG format\nSize: 20 KB to 50 KB\nDimensions 200 x 230 pixels');
  assert.equal(p.length, 1);
  assert.deepEqual(p[0].rule.sizeKB, { min: 20, max: 50 });
  assert.equal(p[0].rule.pixels.width, 200);
});

test('photo and signature on separate lines stay apart', () => {
  const p = splitByField('Instructions for uploading\nPhotograph: JPG, 20 KB to 50 KB, 200 x 230 pixels\nSignature: JPG, 10 KB to 20 KB, 140 x 60 pixels');
  assert.equal(p.length, 2);
  assert.equal(p[0].kind, 'photo'); assert.deepEqual(p[0].rule.sizeKB, { min: 20, max: 50 }); assert.equal(p[0].rule.pixels.height, 230);
  assert.equal(p[1].kind, 'signature'); assert.deepEqual(p[1].rule.sizeKB, { min: 10, max: 20 }); assert.equal(p[1].rule.pixels.width, 140);
});

test('headings with limits on the lines below, and a general line first', () => {
  const p = splitByField('All files must be in JPG/JPEG format only\nSpecifications for Photograph\n- File size: 20kb to 50kb\n- Dimension: 3.5 cm x 4.5 cm\nSpecifications for Signature\n- File size: 10kb to 20kb');
  assert.equal(p.length, 2);
  assert.deepEqual(p[0].rule.types, ['image/jpeg']);
  assert.deepEqual(p[1].rule.types, ['image/jpeg']);
  assert.deepEqual(p[1].rule.sizeKB, { min: 10, max: 20 });
  assert.ok(!p[1].rule.pixels);
});

test('a line naming both does not split', () => {
  const p = splitByField('Photo and signature must be in JPG format, maximum 100 KB each');
  assert.equal(p.length, 1);
  assert.deepEqual(p[0].rule.sizeKB, { max: 100 });
});

test('Hindi', () => {
  const p = splitByField('फोटो: 20 से 50 kb के बीच, केवल जेपीजी\nहस्ताक्षर: 10 से 20 kb के बीच');
  assert.equal(p.length, 2);
  assert.deepEqual(p[0].rule.sizeKB, { min: 20, max: 50 });
  assert.deepEqual(p[1].rule.sizeKB, { min: 10, max: 20 });
});

test('text with no limits: nothing', () => {
  assert.equal(splitByField('Your OTP is 482913. Do not share it.').length, 0);
  assert.equal(splitByField('').length, 0);
});

test('a heading that names a kind without limits does not swallow the next upload', () => {
  const p = splitByField('Instructions for uploading documents\nPhotograph: JPG only, 20 KB to 50 KB\nSignature: JPG only, 10 KB to 20 KB');
  assert.equal(p.length, 2);
  assert.equal(p[0].kind, 'photo'); assert.deepEqual(p[0].rule.sizeKB, { min: 20, max: 50 });
  assert.equal(p[1].kind, 'signature');
});
