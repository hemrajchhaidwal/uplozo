import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ssim, toLuma, qualityWords } from '../../src/lib/quality.js';

const W = 64, H = 64;
function pattern(fn) { const a = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = fn(x, y); return a; }
const base = pattern((x, y) => 128 + 100 * Math.sin(x / 5) * Math.cos(y / 7));
let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;

test('identical images score 1', () => assert.equal(ssim(base, base, W, H), 1));
test('light noise still scores high', () => {
  const n = base.map((v) => v + rnd() * 6);
  const s = ssim(base, n, W, H);
  assert.ok(s > 0.9 && s < 1, String(s));
});
test('heavy noise scores lower than light noise', () => {
  const light = ssim(base, base.map((v) => v + rnd() * 6), W, H);
  const heavy = ssim(base, base.map((v) => v + rnd() * 120), W, H);
  assert.ok(heavy < light && heavy < 0.8, String(heavy));
});
test('a flat grey image scores low against a detailed one', () => {
  assert.ok(ssim(base, new Float32Array(W * H).fill(128), W, H) < 0.3);
});
test('toLuma converts RGBA', () => {
  assert.deepEqual([...toLuma(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]), 2, 1)].map(Math.round), [255, 0]);
});
test('words for scores', () => {
  assert.equal(qualityWords(0.96).level, 'good');
  assert.equal(qualityWords(0.9).level, 'ok');
  assert.equal(qualityWords(0.85).level, 'poor');
  assert.equal(qualityWords(null), null);
});
