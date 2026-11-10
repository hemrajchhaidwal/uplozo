import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visualFor, timeline } from '../../scripts/seo/shorts.mjs';

test('each Short shows the picture of the page it promotes', () => {
  const t = visualFor('/tools/resize-photo-in-kb/');
  assert.equal(t.lang, 'en'); assert.match(t.card, /fixart/); assert.ok(t.photo); assert.equal(t.url, 'https://uplozo.globlly.com/tools/resize-photo-in-kb/');
  assert.equal(visualFor('/hi/tools/signature-resize/').lang, 'hi');
  const e = visualFor('/exams/ibps-po/');
  assert.match(e.card, /specart/); assert.match(e.card, /20–50 KB/);
  assert.equal(visualFor('/exams/not-an-exam/'), null);
  assert.equal(visualFor('https://evil.example/'), null);
});

test('captions fill the time between the hook and the closing address', () => {
  const tl = timeline({ lines: ['a', 'b', 'c', 'd'] }, 20);
  assert.equal(tl.caps.length, 4);
  assert.ok(tl.caps[0].from >= tl.hookEnd && tl.caps[3].to <= tl.ctaStart + 1e-9);
  for (let i = 1; i < 4; i++) assert.ok(Math.abs(tl.caps[i].from - tl.caps[i - 1].to) < 1e-9);
});
