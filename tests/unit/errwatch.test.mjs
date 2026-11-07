import { test } from 'node:test';
import assert from 'node:assert/strict';
import { looksLikeLimitError } from '../../src/lib/errwatch.js';

const YES = [
  'File size must be between 20 KB and 50 KB.',
  'Signature file size should be less than 30 KB',
  'Only JPG/JPEG files are allowed',
  'Invalid file format. Please upload a PDF.',
  'Image dimension should be 200 x 230 pixels',
  'File too large. Maximum size is 2 MB.',
  'Error: photo must not exceed 100kb',
  'Please upload a valid image (jpg, png)',
  'The document may have up to 5 pages only',
];
const NO = [
  'Uploaded successfully',
  'Photograph',
  'Please fill in your name',
  'Click Save and continue',
  'Invalid email address',
  '',
];
for (const t of YES) test('error: ' + t, () => assert.equal(looksLikeLimitError(t), true));
for (const t of NO) test('not an error: ' + JSON.stringify(t), () => assert.equal(looksLikeLimitError(t), false));
