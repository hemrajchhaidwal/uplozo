import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoFor, scenesFor, fill, SCENES } from '../../scripts/seo/reels.mjs';
import { parseResult } from '../../scripts/seo/capture.mjs';
import { speakLines, estimate } from '../../scripts/seo/voice.mjs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('a demo Reel shows a photo or signature preset of its page', () => {
  assert.deepEqual(demoFor('/exams/ibps-po/', 'sign'), { id: 'sign', kind: 'signature', limit: '10–20 KB', fixture: 'tests/fixtures/signature-photo.jpg' });
  assert.equal(demoFor('/exams/jee-main/').kind, 'photo');
  assert.equal(demoFor('/tools/resize-photo-in-kb/').limit, '20–50 KB');
  assert.equal(demoFor('/hi/tools/signature-resize/').kind, 'signature');
  assert.equal(demoFor('/exams/jee-main/', 'class10'), null, 'a PDF preset becomes a slideshow');
  assert.equal(demoFor('/tools/compress-pdf/'), null);
  assert.equal(demoFor('/exams/nope/'), null);
});

test('plain lines get the demo scenes in order, ending on the ask', () => {
  for (let n = 1; n <= 9; n++) {
    const s = scenesFor(n);
    assert.equal(s.length, n); assert.equal(s[s.length - 1], 'end');
    assert.ok(s.every((x) => SCENES.includes(x)));
  }
  assert.deepEqual(scenesFor(5), ['stake', 'preset', 'fix', 'result', 'end']);
});

test('result numbers come from the real fix, never from the script', () => {
  const r = parseResult('✓ Ready 355 KB → 20 KB · 746 × 358 px Download x.jpgFix another file');
  assert.deepEqual(r, { before: '355 KB', after: '20 KB', px: '746 × 358 px' });
  assert.equal(parseResult('1.2 MB → 45KB').after, '45 KB');
  assert.equal(fill('{before} se {after}, {px}. Limit {limit}', { ...r, limit: '10–100 KB' }), '355 KB se 20 KB, 746 × 358 px. Limit 10–100 KB');
  assert.equal(fill('{{name}}', r), '{{name}}');
});

test('without a voice key the beats still get speaking time and the run says why', async () => {
  const old = process.env.ELEVENLABS_API_KEY; delete process.env.ELEVENLABS_API_KEY;
  const v = await speakLines(['Nobody tells you JEE caps signatures at 100 KB.', 'Fix file. Bas.'], mkdtempSync(join(tmpdir(), 'v-')));
  if (old) process.env.ELEVENLABS_API_KEY = old;
  assert.equal(v.audio, null); assert.match(v.note, /ELEVENLABS_API_KEY/);
  assert.equal(v.beats.length, 2); assert.ok(v.beats[0].to <= v.beats[1].from + 1e-9);
  assert.ok(estimate('Fix file. Bas.') >= 1.3);
});

test('the free voice gets Hindi script with numbers as Hindi words', async () => {
  const { speakable, hindiNumber, hasDevanagari } = await import('../../scripts/seo/hindi-say.mjs');
  assert.equal(hindiNumber(355), 'तीन सौ पचपन');
  assert.equal(hindiNumber(1200), 'एक हज़ार दो सौ');
  assert.equal(hindiNumber(150000), 'एक लाख पचास हज़ार');
  assert.equal(speakable('355 KB से 20 KB'), 'तीन सौ पचपन केबी से बीस केबी');
  assert.equal(speakable('746 × 358 px'), 'सात सौ छियालीस बाय तीन सौ अट्ठावन पिक्सेल');
  assert.equal(speakable('10–100 KB'), 'दस से एक सौ केबी');
  assert.equal(speakable('1.2 MB'), 'एक दशमलव दो एमबी');
  assert.ok(hasDevanagari('फ़ोटो')); assert.ok(!hasDevanagari('photo'));
});

test('a filled {limit} never says its unit twice', async () => {
  const { fill } = await import('../../scripts/seo/reels.mjs');
  const v = { limit: '10–200 KB', before: '730 KB', after: '104 KB', px: '' };
  assert.equal(fill('JEE Main ki photo {limit} KB tak chalti hai', v), 'JEE Main ki photo 10–200 KB tak chalti hai');
  assert.equal(fill('JPG, 20 se {limit} KB', { limit: '20–100 KB' }), 'JPG, 20–100 KB');
  assert.equal(fill('form max {limit} maangta hai', { limit: 'max 200 KB' }), 'form max 200 KB maangta hai');
  assert.equal(fill('{before} se {after}', v), '730 KB se 104 KB');
  assert.equal(fill('File too large. Maximum {limit} KB.', { limit: 'max 200 KB' }), 'File too large. Maximum 200 KB.');
});
