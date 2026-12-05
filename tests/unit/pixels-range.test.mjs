import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseText } from '../../src/lib/parse-text.js';
import { plan } from '../../src/lib/image.js';

const px = (t) => parseText(t).pixels;

test('a min and max size together become one range', () => {
  assert.deepEqual(px('The photo must be square, minimum 350 x 350 and maximum 1000 x 1000 pixels.'),
    { width: 1000, height: 1000, mode: 'max', minWidth: 350, minHeight: 350, square: true });
  assert.deepEqual(px('between 350 x 350 and 1000 x 1000 pixels'), { width: 1000, height: 1000, mode: 'max', minWidth: 350, minHeight: 350 });
  assert.deepEqual(px('350 x 350 to 1000 x 1000 px'), { width: 1000, height: 1000, mode: 'max', minWidth: 350, minHeight: 350 });
});

test('single sizes keep their old meaning', () => {
  assert.deepEqual(px('JPG/JPEG, 20 KB to 50 KB, 240 x 240 pixels (200 DPI).'), { width: 240, height: 240, mode: 'exact' });
  assert.deepEqual(px('max 1600 x 1600 px'), { width: 1600, height: 1600, mode: 'max' });
  assert.deepEqual(px('(JPG/JPEG, Min 30 KB, Max 49 KB, minimum 140 x 60 pixels)'), { width: 140, height: 60, mode: 'min' });
  assert.deepEqual(px('square photo, minimum 600 x 600 px'), { width: 600, height: 600, mode: 'min', square: true });
});

test('plan: a square range crops a portrait photo to a square inside the range', () => {
  const p = plan(3024, 4032, { width: 1000, height: 1000, mode: 'max', minWidth: 350, minHeight: 350, square: true });
  assert.equal(p.w, p.h); assert.ok(p.w <= 1000 && p.w >= 350);
  assert.equal(p.sw, 3024); assert.equal(p.sh, 3024);
  assert.ok(p.sy > 0 && p.sy < (4032 - 3024) / 2, 'crop sits a little above centre');
});

test('plan: a small image is enlarged up to the minimum of a range', () => {
  const p = plan(200, 200, { width: 1000, height: 1000, mode: 'max', minWidth: 350, minHeight: 350 });
  assert.deepEqual([p.w, p.h], [350, 350]);
});

test('"at least 600 pixels wide and 750 pixels tall" is a minimum size', () => {
  assert.deepEqual(px('Your digital photo must be at least 600 pixels wide and 750 pixels tall, and at least 50KB and no more than 10MB.'),
    { width: 600, height: 750, mode: 'min' });
  assert.deepEqual(px('Minimum 400 px wide by 500 px high'), { width: 400, height: 500, mode: 'min' });
  assert.deepEqual(px('The photo should be 413 pixels wide and 531 pixels tall.'), { width: 413, height: 531, mode: 'exact' });
});
