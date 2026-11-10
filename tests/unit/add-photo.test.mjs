import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { updatePhotos } from '../../scripts/seo/add-photo.mjs';

test('a new photo is added to PHOTOS and mapped to its page, and the file still loads', async () => {
  const src = readFileSync('site/content/photos.mjs', 'utf8');
  let s = updatePhotos(src, '999', "Student's phone on a desk", 'डेस्क पर फ़ोन', 'EXAM_PHOTO', 'cuet-ug');
  s = updatePhotos(s, '888', 'New photo', 'नई फ़ोटो', 'EXAM_PHOTO', 'neet-ug'); // replaces NEET's photo
  s = updatePhotos(s, '999', 'again', 'again', 'TOOL_PHOTO', 'merge-pdf'); // already in PHOTOS: not duplicated
  const f = join(mkdtempSync(join(tmpdir(), 'ph-')), 'photos.mjs');
  writeFileSync(f, s);
  const m = await import(f);
  assert.deepEqual(m.PHOTOS['999'], { en: "Student's phone on a desk", hi: 'डेस्क पर फ़ोन' });
  assert.equal(m.EXAM_PHOTO['cuet-ug'], '999');
  assert.equal(m.EXAM_PHOTO['neet-ug'], '888');
  assert.equal(m.TOOL_PHOTO['merge-pdf'], '999');
  assert.equal(Object.keys(m.EXAM_PHOTO).length, 7);
  assert.equal((s.match(/'999':/g) || []).length, 1);
});
