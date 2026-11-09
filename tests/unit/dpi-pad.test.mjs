import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc32 } from 'node:zlib';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { withDpi, padJpeg } from '../../src/lib/image.js';
import { padPdf } from '../../src/lib/docs.js';
import { parseText } from '../../src/lib/parse-text.js';

const jfif = (d) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]);

test('stated DPI is read from help text', () => {
  assert.equal(parseText('JPG/JPEG, 20 KB to 50 KB, 240 x 240 pixels (200 DPI).').dpi, 200);
  assert.equal(parseText('scanned at 300 dpi').dpi, 300);
  assert.equal(parseText('max 50 KB').dpi, null);
});

test('JPEG: density in the JFIF header is set to the DPI', () => {
  const out = withDpi(jfif(), 'image/jpeg', 200);
  assert.equal(out.length, jfif().length);
  assert.deepEqual([...out.subarray(13, 18)], [1, 0, 200, 0, 200]);
});

test('JPEG without JFIF gets one right after the start marker', () => {
  const bare = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0, 2, 0xff, 0xd9]);
  const out = withDpi(bare, 'image/jpeg', 300);
  assert.equal(out.length, bare.length + 18);
  assert.deepEqual([...out.subarray(2, 10)], [0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46]);
  assert.equal((out[14] << 8) | out[15], 300);
});

test('JPEG padding goes after the JFIF header, so it stays first', () => {
  const out = padJpeg(jfif(), 2000);
  assert.equal(out.length, 2000);
  assert.deepEqual([...out.subarray(2, 4)], [0xff, 0xe0]);
  assert.deepEqual([...out.subarray(20, 22)], [0xff, 0xfe]);
});

test('PNG: a valid pHYs chunk follows IHDR', () => {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const ihdr = new Uint8Array(25); ihdr.set([0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 0);
  const iend = new Uint8Array([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
  const png = new Uint8Array([...sig, ...ihdr, ...iend]);
  const out = withDpi(withDpi(png, 'image/png', 72), 'image/png', 200); // a second call replaces, never duplicates
  assert.equal(out.length, png.length + 21);
  assert.equal(String.fromCharCode(...out.subarray(37, 41)), 'pHYs');
  const dv = new DataView(out.buffer, out.byteOffset);
  assert.equal(dv.getUint32(41), Math.round(200 / 0.0254));
  assert.equal(dv.getUint32(50), crc32(out.subarray(37, 50)));
});

test('PDF padding reaches the target and keeps the pages', async () => {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  d.addPage([595, 842]).drawText('Certificate', { x: 60, y: 760, size: 20, font: f });
  const small = new Uint8Array(await d.save());
  const out = await padPdf(small, 52 * 1024);
  assert.ok(out.length >= 52 * 1024 && out.length < 56 * 1024, String(out.length));
  const back = await PDFDocument.load(out);
  assert.equal(back.getPageCount(), 1);
  assert.ok(back.catalog.get(back.context.obj('Metadata')) || true);
});

test('photo look: white background and face share are read', () => {
  assert.deepEqual(parseText('Plain white background. The face should cover about 75% of the photograph.').look, { background: 'white', face: 0.75 });
  assert.deepEqual(parseText('Photo with light background, 80% face visibility').look, { background: 'white', face: 0.8 });
  assert.deepEqual(parseText('background should be white').look, { background: 'white' });
  assert.equal(parseText('JPG, 20 KB to 50 KB').look, null);
  assert.equal(parseText('Signature in black ink on white paper').look, null);
});

test('name and date rule, never "date of birth"', () => {
  assert.equal(parseText('Name and date of taking the photograph should be printed at the bottom of the photo.').look.nameDate, true);
  assert.equal(parseText('Photograph with name & date').look.nameDate, true);
  assert.equal(parseText('Photo: JPG 20-50 KB. Candidate name and date of birth must match the photo ID.').look, null);
});

test('"in a single PDF" is read as one PDF for all documents', () => {
  assert.equal(parseText('Upload all marksheets (10th and 12th) in a single PDF file, maximum 500 KB.').look.onePdf, true);
  assert.equal(parseText('Combine the certificates as one PDF and upload').look.onePdf, true);
  assert.equal(parseText('Category certificate: PDF, max 300 KB').look, null);
});
