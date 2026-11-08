import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { takenDate } from '../../src/lib/exif.js';

test('date taken is read from a JPEG', () => {
  assert.equal(takenDate(new Uint8Array(readFileSync('tests/fixtures/dated-photo.jpg'))), '2026-10-21');
});
test('no EXIF date: null, never today', () => {
  assert.equal(takenDate(new Uint8Array(readFileSync('tests/fixtures/valid-photo.jpg'))), null);
  assert.equal(takenDate(new Uint8Array([1, 2, 3])), null);
});
test('big-endian TIFF inside a HEIC-like box is read too', () => {
  // "Exif\0\0" + MM TIFF, IFD0 with one DateTime (0x0132) entry pointing at the string
  const s = '2025:12:31 09:00:00\0';
  const tiff = [0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x32, 0, 2, 0, 0, 0, 20, 0, 0, 0, 26, 0, 0, 0, 0, ...[...s].map((c) => c.charCodeAt(0))];
  const b = new Uint8Array([0, 0, 0, 6, ...[...'Exif'].map((c) => c.charCodeAt(0)), 0, 0, ...tiff]);
  assert.equal(takenDate(b), '2025-12-31');
});
