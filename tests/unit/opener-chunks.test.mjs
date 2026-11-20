// Issue #26 (RajKaj e-office): the limit sits next to the "Attach File(s)" link, the file field in a popup;
// and the files are 70-100 MB, too big for one extension message.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openerRule, withOpener, cleanOpener } from '../../src/lib/opener.js';
import { CHUNK, INLINE_MAX, chunkCount, joinChunks, partStore } from '../../src/lib/chunks.js';
import { toB64, fromB64 } from '../../src/lib/b64.js';

// A tiny stand-in for DOM elements: just what openerRule uses.
function el(text, { parent = null, hasFileInput = false, isFileInput = false, clickable = false } = {}) {
  const node = {
    innerText: text, parentElement: parent,
    closest: (sel) => (sel === 'input[type=file]' ? (isFileInput ? node : null) : sel.startsWith('a,button') ? (clickable ? node : null) : null),
    querySelector: (sel) => (sel === 'input[type=file]' && hasFileInput ? {} : null),
  };
  return node;
}

test('opener: "Attach File(s) [Max: 50 MB] [Allowed Type: .PDF]" around the clicked link gives PDF, max 50 MB', () => {
  const row = el('Attachment(s) Attach File(s) [Max: 50 MB] [Allowed Type: .PDF]');
  const cell = el('Attach File(s) [Max: 50 MB] [Allowed Type: .PDF]', { parent: row });
  const link = el('Attach File(s)', { parent: cell, clickable: true });
  assert.deepEqual(openerRule(link), { types: ['application/pdf'], sizeKB: { max: 51200 }, pages: null });
});

test('opener: a click with no limits around it gives nothing ("Browse...", "Save")', () => {
  const box = el('Specify a file located in your local system Browse... Upload Cancel');
  assert.equal(openerRule(el('Browse...', { parent: box, clickable: true })), null);
  assert.equal(openerRule(el('Description (Letter Subject) (Max 2000 Characters)')), null);
});

test('opener: a block with its own file field is that field\'s business, and file inputs themselves are skipped', () => {
  const block = el('Photo (JPG, max 50 KB)', { hasFileInput: true });
  assert.equal(openerRule(el('Choose', { parent: block, clickable: true })), null);
  assert.equal(openerRule(el('', { isFileInput: true })), null);
});

test('opener: clicking plain text (not a link or button) next to a limit does not count', () => {
  const cell = el('Photo [Max: 50 KB]');
  assert.equal(openerRule(el('Photo', { parent: cell })), null);
});

test('opener: stops reading once the text gets long (a whole page is not "next to the link")', () => {
  const page = el('x'.repeat(900) + ' Max 2 MB');
  assert.equal(openerRule(el('Attach', { parent: page, clickable: true })), null);
});

test('withOpener: fills a field with no limits, keeps its own types, refuses when types disagree', () => {
  const op = { types: ['application/pdf'], sizeKB: { max: 51200 }, pages: null };
  assert.deepEqual(withOpener({ types: [], sizeKB: null, pixels: null, pages: null, kind: null }, op).sizeKB, { max: 51200 });
  assert.deepEqual(withOpener({ types: [], sizeKB: null, pixels: null }, op).types, ['application/pdf']);
  assert.deepEqual(withOpener({ types: ['application/pdf'], sizeKB: null }, op).types, ['application/pdf']);
  assert.equal(withOpener({ types: ['image/jpeg'], sizeKB: null }, op), null, 'a photo field never takes a PDF link\'s limits');
  assert.equal(withOpener({ types: [], sizeKB: { max: 100 } }, op), null, 'a field with its own limits keeps them');
  assert.equal(withOpener({ types: [], pixels: { width: 200, height: 230 } }, op), null);
  assert.equal(withOpener({ types: [] }, null), null);
});

test('cleanOpener: only numbers and MIME types pass between frames, never text', () => {
  assert.deepEqual(cleanOpener({ types: ['application/pdf', 'Attach <b>', 7], sizeKB: { max: 51200, note: 'x' }, pages: 3.7, text: 'secret' }),
    { types: ['application/pdf'], sizeKB: { max: 51200 }, pages: 3 });
  assert.equal(cleanOpener({ types: [], sizeKB: { max: -1 } }), null);
  assert.equal(cleanOpener('Max 50 MB'), null);
});

test('chunks: a 70 MB file (over Chrome\'s 64 MiB message limit) goes in 9 parts, each message well under the limit, and comes back identical', () => {
  const size = 70 * 1024 * 1024 + 123;
  const src = new Uint8Array(size);
  for (let i = 0; i < size; i += 4096) src[i] = (i / 4096) & 255;
  src[size - 1] = 42;
  assert.ok(size > INLINE_MAX);
  const n = chunkCount(size);
  assert.equal(n, 9);
  const store = partStore();
  // Sent out of order on purpose: parts are placed by index.
  const order = [...Array(n).keys()].reverse();
  for (const i of order) {
    const b64 = toB64(src.subarray(i * CHUNK, (i + 1) * CHUNK));
    assert.ok(b64.length < 64 * 1024 * 1024 / 4, 'each message is far below 64 MiB');
    store.put('f1', i, n, fromB64(b64));
  }
  const back = store.take('f1', size);
  assert.equal(back.length, size);
  assert.equal(back[size - 1], 42);
  assert.equal(Buffer.compare(Buffer.from(back), Buffer.from(src)), 0);
  assert.throws(() => store.take('f1', size), /not found/, 'taken once, then gone');
});

test('chunks: a big result is handed out part by part, then forgotten', () => {
  const size = 2 * CHUNK + 10;
  const bytes = new Uint8Array(size).fill(7);
  const store = partStore();
  const { ref, parts } = store.keep(bytes);
  assert.equal(parts, 3);
  const got = [store.part(ref, 0), store.part(ref, 1), store.part(ref, 2)];
  assert.equal(joinChunks(got, size).length, size);
  assert.throws(() => store.part(ref, 0), /not found/);
});

test('chunks: a missing part is an error, not a broken file; stale parts are dropped', () => {
  assert.throws(() => joinChunks([new Uint8Array(4), undefined], 8), /missing/);
  assert.throws(() => joinChunks([new Uint8Array(4)], 8), /4 of 8/);
  let now = 0;
  const store = partStore(1000, () => now);
  store.put('old', 0, 2, new Uint8Array(1));
  now = 5000;
  store.put('new', 0, 1, new Uint8Array(1));
  assert.deepEqual(store.sizes, { inbox: 1, outbox: 0 });
  assert.throws(() => store.put('x', 2, 2, new Uint8Array(1)), /bad part/);
});
