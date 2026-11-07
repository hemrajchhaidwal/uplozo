import test from 'node:test';
import assert from 'node:assert/strict';
import { scrub, scrubStack, prepare, sizeBucket, validRules, cleanHost, classify } from '../../src/lib/telemetry.js';

test('scrub removes links, emails, file names, paths and long numbers', () => {
  const s = scrub('Upload of Aadhaar_1234 5678 9012.jpg failed at https://ssc.gov.in/apply?id=99 for ravi.k@gmail.com from /Users/ravi/Desktop/photo final.png roll 2024001234');
  for (const bad of ['https://', 'ssc.gov.in/apply', 'ravi.k@gmail.com', '/Users/ravi', '1234 5678 9012', '2024001234', 'Aadhaar_1234 5678 9012.jpg']) assert.ok(!s.includes(bad), 'leaked: ' + bad + ' in ' + s);
  assert.ok(s.includes('[link]') && s.includes('[email]') && s.includes('[number]'));
});

test('scrub keeps the useful words of an error', () => {
  assert.equal(scrub('File size must be between 20 KB and 50 KB.'), 'File size must be between 20 KB and 50 KB.');
  assert.equal(scrub('resume.docx is too large'), '[file.docx] is too large');
});

test('stack traces keep only Uplozo file positions', () => {
  const st = scrubStack('Error: x\n at decode (chrome-extension://abcdefghijklmnopabcdefghijklmnop/sandbox.js:10:5)\n at https://portal.example.com/app.js:1:1');
  assert.ok(st.includes('ext/sandbox.js:10:5'));
  assert.ok(!st.includes('portal.example.com'));
});

test('site names leave only when the user allowed it', () => {
  const raw = { type: 'error', code: 'imgTooBig', host: 'www.ssc.gov.in', field: 'photo', siteText: 'Photo must be under 50 KB', bytes: 3_500_000, rule: { types: ['image/jpeg'], sizeKB: { max: 50 } } };
  const off = prepare(raw, { shareSites: false });
  assert.equal(off.host, undefined); assert.equal(off.field, undefined); assert.equal(off.siteText, undefined);
  assert.equal(off.size, '2048-5120 KB');
  assert.deepEqual(off.rule.sizeKB, { min: undefined, max: 50 });
  const on = prepare(raw, { shareSites: true });
  assert.equal(on.host, 'ssc.gov.in'); assert.equal(on.field, 'photo'); assert.equal(on.siteText, 'Photo must be under 50 KB');
});

test('the same problem gets the same signature, whatever the numbers', () => {
  const a = prepare({ type: 'error', code: 'exception', stage: 'convert', msg: 'Cannot read 12 of undefined' }, {});
  const b = prepare({ type: 'error', code: 'exception', stage: 'convert', msg: 'Cannot read 99 of undefined' }, {});
  assert.equal(a.sig, b.sig);
  assert.equal(a.class, 'failure');
  assert.equal(classify('oldOffice'), 'unsupported');
  assert.equal(prepare({ type: 'rule', code: 'learned' }, {}).class, 'signal');
  assert.equal(prepare({ type: 'crash', code: 'crash' }, {}).class, 'failure');
});

test('size buckets and hosts', () => {
  assert.equal(sizeBucket(30 * 1024), '0-50 KB');
  assert.equal(sizeBucket(40 * 1024 * 1024), '>25600 KB');
  assert.equal(cleanHost('WWW.Example.COM'), 'example.com');
  assert.equal(cleanHost('192.168.1.5'), '[ip]');
  assert.equal(cleanHost('localhost'), null);
});

test('community rules are validated: bad numbers, unknown types and IPs are dropped', () => {
  const v = validRules({ version: 'v3', rules: [
    { id: 'a', host: 'ssc.gov.in', field: 'photo', rule: { types: ['image/jpeg', 'text/html'], sizeKB: { min: 20, max: 50 } } },
    { id: 'b', host: 'x.com', field: 'f', rule: { sizeKB: { min: 90, max: 10 } } },
    { id: 'c', host: '10.0.0.1', field: 'f', rule: { sizeKB: { max: 10 } } },
    { id: 'd', host: 'y.com', field: 'f', rule: { pixels: { width: 5, height: 5 } } },
    { id: 'e', host: 'z.com', field: 'f', rule: {} },
    { host: 'w.com', field: 'Sig', rule: { pages: 3 }, extra: '<script>' },
  ] });
  assert.deepEqual(v.rules.map((r) => r.id), ['a', 'w.com#Sig']);
  assert.deepEqual(v.rules[0].rule.types, ['image/jpeg']);
  assert.equal(v.rules[1].field, 'sig');
  assert.equal(validRules({ rules: 'x' }), null);
});
