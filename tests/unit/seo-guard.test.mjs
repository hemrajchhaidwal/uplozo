import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isOfficial, specProblems, compare } from '../../scripts/seo/guard.mjs';
import { EXAMS } from '../../site/content/exams.mjs';
import { SEASONS } from '../../site/content/seasons.mjs';

const clone = (x) => JSON.parse(JSON.stringify(x));
const T = '2026-11-10';

test('official sites only', () => {
  for (const u of ['https://ssc.gov.in/', 'https://neet.nta.nic.in/x.pdf', 'https://www.ibps.in/', 'https://sbi.co.in/web/careers', 'https://upsconline.nic.in/']) assert.ok(isOfficial(u), u);
  for (const u of ['https://www.careers360.com/', 'http://ssc.gov.in/', 'https://ssc.gov.in.evil.com/', 'https://notgov.in/', 'nonsense']) assert.ok(!isOfficial(u), u);
});

test('every live guide says what its tool does', () => {
  for (const e of EXAMS) assert.deepEqual(specProblems(e), [], e.slug);
});

test('text and rule must agree', () => {
  const e = clone(EXAMS[0]);
  e.docs[0].rule.sizeKB.max = 60;
  assert.match(specProblems(e)[0], /20–60 KB/);
  e.docs[0].rule.sizeKB.max = 50; e.docs[0].rule.pixels.width = 210;
  assert.match(specProblems(e)[0], /210 × 230/);
});

test('no change, nothing to verify', () => {
  const r = compare({ exams: EXAMS, seasons: SEASONS }, { exams: EXAMS, seasons: SEASONS }, T);
  assert.deepEqual(r, { ok: true, figures: false, problems: [], changed: [] });
});

test('changed limits need an official source, today\'s date and matching text', () => {
  const after = clone(EXAMS);
  after[0].docs[0].rule.sizeKB.max = 60;
  let r = compare({ exams: EXAMS, seasons: SEASONS }, { exams: after, seasons: SEASONS }, T);
  assert.equal(r.figures, true); assert.equal(r.ok, false);
  after[0].docs[0].spec = after[0].docs[0].spec.replace('20–50 KB', '20–60 KB'); after[0].checked = '2026-11-01';
  r = compare({ exams: EXAMS, seasons: SEASONS }, { exams: after, seasons: SEASONS }, T);
  assert.deepEqual(r.problems.length, 1); assert.match(r.problems[0], /checked/);
  after[0].checked = T; after[0].official = 'https://www.bankersadda.com/';
  r = compare({ exams: EXAMS, seasons: SEASONS }, { exams: after, seasons: SEASONS }, T);
  assert.match(r.problems[0], /official/);
  after[0].official = 'https://www.ibps.in/';
  r = compare({ exams: EXAMS, seasons: SEASONS }, { exams: after, seasons: SEASONS }, T);
  assert.equal(r.ok, true); assert.equal(r.figures, true);
});

test('wording-only changes merge without the second check; removals never', () => {
  const after = clone(EXAMS); after[0].title = 'New title'; after[0].notes.push('x');
  assert.equal(compare({ exams: EXAMS, seasons: SEASONS }, { exams: after, seasons: SEASONS }, T).figures, false);
  const r = compare({ exams: EXAMS, seasons: SEASONS }, { exams: EXAMS.slice(1), seasons: SEASONS }, T);
  assert.equal(r.ok, false);
});

test('confirmed dates need an official source', () => {
  const s = clone(SEASONS); s[0].confirmed = { from: '2027-10-30', to: '2027-11-25', source: 'https://www.shiksha.com/x' };
  let r = compare({ exams: EXAMS, seasons: SEASONS }, { exams: EXAMS, seasons: s }, T);
  assert.equal(r.figures, true); assert.equal(r.ok, false);
  s[0].confirmed.source = 'https://jeemain.nta.nic.in/notice.pdf';
  r = compare({ exams: EXAMS, seasons: SEASONS }, { exams: EXAMS, seasons: s }, T);
  assert.equal(r.ok, true);
});
