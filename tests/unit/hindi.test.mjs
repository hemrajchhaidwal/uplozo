import test from 'node:test';
import assert from 'node:assert/strict';
import { parseText } from '../../src/lib/parse-text.js';
import { looksLikeLimitError } from '../../src/lib/errwatch.js';
import { DICTS, t, setLang, resolveLang } from '../../src/lib/i18n.js';

const cases = [
  ['फ़ोटो का आकार 20 KB से 50 KB के बीच होना चाहिए', { min: 20, max: 50 }],
  ['फोटो 20 से 50 केबी', { min: 20, max: 50 }],
  ['हस्ताक्षर 10 केबी से 20 केबी तक', { min: 10, max: 20 }],
  ['फ़ाइल 200 KB से कम होनी चाहिए', { max: 200 }],
  ['अधिकतम 2 एमबी', { max: 2048 }],
  ['फ़ाइल का आकार ५० केबी से अधिक नहीं होना चाहिए', { max: 50 }],
  ['न्यूनतम 10 KB', { min: 10 }],
  ['फ़ाइल 10 KB से कम नहीं होनी चाहिए', { min: 10 }],
  ['100 केबी या उससे कम', { max: 100 }],
  ['केवल JPG · 10 KB से 20 KB · 140 × 60 पिक्सेल', { min: 10, max: 20 }],
];
for (const [text, size] of cases) {
  test('Hindi size: ' + text, () => assert.deepEqual(parseText(text).sizeKB, size));
}

test('Hindi types, pixels, pages, kind', () => {
  const a = parseText('केवल जेपीजी फ़ॉर्मेट, 140 × 60 पिक्सेल');
  assert.deepEqual(a.types, ['image/jpeg']);
  assert.equal(a.pixels.width, 140);
  assert.equal(a.pixels.height, 60);
  assert.deepEqual(parseText('सिर्फ़ पीडीएफ, अधिकतम 1 एमबी').types, ['application/pdf']);
  assert.equal(parseText('पीडीएफ अधिकतम 3 पेज').pages, 3);
  assert.equal(parseText('हस्ताक्षर अपलोड करें').kind, 'signature');
});

test('Hindi error text counts as a limit error; ordinary Hindi does not', () => {
  assert.ok(looksLikeLimitError('फ़ाइल का आकार 50 KB से कम होना चाहिए'));
  assert.ok(looksLikeLimitError('अमान्य फ़ाइल आकार'));
  assert.ok(!looksLikeLimitError('फ़ॉर्म सफलतापूर्वक जमा हो गया'));
});

test('English text is unchanged by the Hindi reader', () => {
  assert.deepEqual(parseText('JPG only, 20 KB to 50 KB').sizeKB, { min: 20, max: 50 });
  assert.deepEqual(parseText('not more than 200 KB').sizeKB, { max: 200 });
});

test('every English word has a Hindi version, with the same slots', () => {
  const slots = (v) => (typeof v === 'string' ? [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',') : 'fn');
  for (const [k, v] of Object.entries(DICTS.en)) {
    assert.ok(k in DICTS.hi, 'missing Hindi: ' + k);
    assert.equal(slots(DICTS.hi[k]), slots(v), 'slots differ: ' + k);
  }
});

test('language choice: setting wins, else the browser language', () => {
  assert.equal(resolveLang('hi', ['en-US']), 'hi');
  assert.equal(resolveLang('en', ['hi-IN']), 'en');
  assert.equal(resolveLang('auto', ['hi-IN', 'en']), 'hi');
  assert.equal(resolveLang('auto', ['en-IN', 'hi']), 'en');
  setLang('hi'); assert.equal(t('keepUpTo', { n: 2 }), 'ज़्यादा से ज़्यादा 2 पेज रखें');
  setLang('en'); assert.equal(t('keepUpTo', { n: 1 }), 'Keep up to 1 page');
});
