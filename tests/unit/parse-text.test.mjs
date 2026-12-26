// Synthetic help texts written to look like real Indian and international upload instructions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseText, parseSize, normalize } from '../../src/lib/parse-text.js';

const size = (s) => parseSize(normalize(s));

const SIZE_CASES = [
  ["Child's photo (100 KB, Only .jpg/.jpeg/.png files)", { max: 100 }],
  ['Upload documents for the reserved category (500 KB, Only .pdf file)', { max: 500 }],
  ['JPG/JPEG only, 20 KB to 50 KB', { min: 20, max: 50 }],
  ['Size: 20kb-50kb', { min: 20, max: 50 }],
  ['File size 20 – 50 KB', { min: 20, max: 50 }],
  ['between 10 KB and 20 KB', { min: 10, max: 20 }],
  ['Signature 10 to 20kb', { min: 10, max: 20 }],
  ['between 10 and 20 kb', { min: 10, max: 20 }],
  ['Max 2MB', { max: 2048 }],
  ['Maximum file size: 1 MB', { max: 1024 }],
  ['Max. size 500 KB', { max: 500 }],
  ['should not exceed 100 KB', { max: 100 }],
  ['Size of the file should not be exceeding 500 KB', { max: 500 }],
  ['file size should not be more than 200 KB', { max: 200 }],
  ['File must be less than 300kb', { max: 300 }],
  ['Upload up to 5 MB', { max: 5120 }],
  ['not more than 200 KB', { max: 200 }],
  ['size limit: 2 MB', { max: 2048 }],
  ['Minimum 10 KB', { min: 10 }],
  ['at least 4 kb and maximum 30 kb', { min: 4, max: 30 }],
  ['Size should be 1 MB', { max: 1024 }],
  ['under 1.5 MB', { max: 1536 }],
  ['File size: 50 KB', { max: 50 }],
  ['between 50kb to 100kb', { min: 50, max: 100 }],
  ['3 KB - 20 KB', { min: 3, max: 20 }],
  ['(4kb–12kb)', { min: 4, max: 12 }],
  ['less than 1,024 KB', { max: 1024 }],
  ['within 300 KB', { max: 300 }],
  ['must not exceed 2 MB', { max: 2048 }],
];

for (const [text, want] of SIZE_CASES) {
  test('size: ' + text, () => assert.deepEqual(size(text), want));
}

test('size: no size mentioned', () => assert.equal(size('Upload your photograph'), null));
test('size: a pixel spec alone is not a size', () => assert.equal(size('200 x 230 pixels'), null));

const FULL_CASES = [
  ['JPG/JPEG only · 20 KB to 50 KB · 200 × 230 pixels', { types: ['image/jpeg'], sizeKB: { min: 20, max: 50 }, pixels: { width: 200, height: 230, mode: 'exact' } }],
  ['Photograph (JPG, 200x230 px, 20-50kb)', { types: ['image/jpeg'], sizeKB: { min: 20, max: 50 }, pixels: { width: 200, height: 230, mode: 'exact' }, kind: 'photo' }],
  ['Signature: 140 x 60 pixels, 10-20 KB, jpeg', { types: ['image/jpeg'], sizeKB: { min: 10, max: 20 }, pixels: { width: 140, height: 60, mode: 'exact' }, kind: 'signature' }],
  ['Width 200 pixels, height 230 pixels', { pixels: { width: 200, height: 230, mode: 'exact' } }],
  ['height 230 px and width 200 px', { pixels: { width: 200, height: 230, mode: 'exact' } }],
  ['Maximum dimension 1200 x 1200 px', { pixels: { width: 1200, height: 1200, mode: 'max' } }],
  ['Minimum resolution: 600x600 pixels', { pixels: { width: 600, height: 600, mode: 'min' } }],
  ['Upload PDF only, max 2MB, up to 5 pages', { types: ['application/pdf'], sizeKB: { max: 2048 }, pages: 5 }],
  ['Certificate in PDF format (single page)', { types: ['application/pdf'], pages: 1, kind: 'document' }],
  ['Allowed: .jpg, .png, .pdf', { types: ['image/jpeg', 'image/png', 'application/pdf'] }],
  ['Resume (doc, docx or pdf), max 1 MB', { types: ['application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/pdf'], sizeKB: { max: 1024 }, kind: 'document' }],
  ['Left thumb impression, JPG, 20-50KB', { kind: 'thumb' }],
  ['Passport size photo', { kind: 'photo' }],
  ['Upload Aadhaar card (PDF, max 500kb)', { kind: 'document', sizeKB: { max: 500 } }],
];

for (const [text, want] of FULL_CASES) {
  test('full: ' + text, () => {
    const got = parseText(text);
    for (const k of Object.keys(want)) {
      if (k === 'pixels') {
        for (const pk of Object.keys(want.pixels)) assert.equal(got.pixels?.[pk], want.pixels[pk], k + '.' + pk);
      } else {
        assert.deepEqual(got[k], want[k], k);
      }
    }
  });
}

test('physical: 3.5 cm x 4.5 cm at the default 200 dpi', () => {
  const p = parseText('Photo size 3.5 cm x 4.5 cm').pixels;
  assert.equal(p.width, 276);
  assert.equal(p.height, 354);
  assert.equal(p.guessedDpi, true);
});

test('physical: 35mm x 45mm at 300 dpi', () => {
  const p = parseText('35mm x 45mm, 300 dpi').pixels;
  assert.equal(p.width, 413);
  assert.equal(p.height, 531);
});

test('pixels: a bare "3 x 4" with no pixel word is ignored', () => {
  assert.equal(parseText('Answer 3 x 4 questions').pixels, null);
});

test('types: words inside other words do not count', () => {
  assert.deepEqual(parseText('Upload your passport photograph').types, []);
});
