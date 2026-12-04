import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { minifiedLines } from '../../scripts/check-readable.mjs';

test('the minified pdf.js worker the Chrome Web Store rejected is caught', () => {
  assert.ok(minifiedLines(readFileSync('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'utf8')).length > 0);
});

test('readable code and long data lines pass', () => {
  assert.deepEqual(minifiedLines(readFileSync('node_modules/pdfjs-dist/build/pdf.worker.mjs', 'utf8')), []);
  assert.deepEqual(minifiedLines('const font = "' + 'eJyNnVtz'.repeat(2000) + '";\nconst table = [' + '1, 2, '.repeat(1000) + '3];'), []);
  assert.equal(minifiedLines('a();'.repeat(600)).length, 1);
});
