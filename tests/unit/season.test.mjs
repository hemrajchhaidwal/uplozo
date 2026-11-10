import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextWindow, seasonStatus, seasonReport } from '../../scripts/seo/season.mjs';
import { SEASONS } from '../../site/content/seasons.mjs';
import { EXAMS } from '../../site/content/exams.mjs';
import { isOfficial } from '../../scripts/seo/guard.mjs';

const S = { id: 'x', name: 'X Exam', guide: 'x', usual: { from: '07-01', to: '07-21' }, official: 'https://x.gov.in/' };
const EX = [{ slug: 'x', checked: '2026-01-10' }];

test('next window: this year, open, next year', () => {
  assert.deepEqual(nextWindow(S, '2026-05-01'), { from: '2026-07-01', to: '2026-07-21', confirmed: false });
  assert.equal(nextWindow(S, '2026-07-10').from, '2026-07-01');
  assert.equal(nextWindow(S, '2026-07-22').from, '2027-07-01');
});

test('window over New Year', () => {
  const ny = { ...S, usual: { from: '12-20', to: '01-15' } };
  assert.deepEqual(nextWindow(ny, '2027-01-05'), { from: '2026-12-20', to: '2027-01-15', confirmed: false });
  assert.equal(nextWindow(ny, '2027-01-16').from, '2027-12-20');
});

test('confirmed dates win while current, are ignored once past', () => {
  const c = { ...S, confirmed: { from: '2026-08-03', to: '2026-08-24', source: 'https://x.gov.in/n.pdf' } };
  assert.equal(nextWindow(c, '2026-06-01').from, '2026-08-03');
  assert.equal(nextWindow(c, '2026-06-01').confirmed, true);
  assert.equal(nextWindow(c, '2026-08-25').from, '2027-07-01');
});

test('warns once at 3 weeks, flags a stale guide', () => {
  const [far] = seasonStatus([S], EX, '2026-05-01');
  assert.equal(far.state, 'later'); assert.equal(far.warn, false);
  const [soon] = seasonStatus([S], EX, '2026-06-12');
  assert.equal(soon.days, 19); assert.equal(soon.state, 'soon'); assert.equal(soon.warn, true); assert.equal(soon.stale, true);
  const [again] = seasonStatus([S], EX, '2026-06-13', { [soon.key]: '2026-06-12' });
  assert.equal(again.warn, false);
  const [fresh] = seasonStatus([S], [{ slug: 'x', checked: '2026-06-20' }], '2026-06-25');
  assert.equal(fresh.stale, false);
});

test('report text and alerts', () => {
  const rows = seasonStatus([S, { ...S, id: 'y', name: 'Y Exam', guide: null }], EX, '2026-06-12');
  const { lines, alerts } = seasonReport(rows, 'https://uplozo.globlly.com');
  assert.match(lines.join('\n'), /X Exam: opens in 19 days/);
  assert.match(lines.join('\n'), /exams\/x\//);
  assert.match(lines.join('\n'), /No guide yet/);
  assert.equal(alerts.length, 2);
  assert.match(alerts[0], /re-check its guide/);
  const quiet = seasonReport(seasonStatus([S], EX, '2026-03-01'), 'https://uplozo.globlly.com');
  assert.match(quiet.lines[0], /Next: X Exam/); assert.equal(quiet.alerts.length, 0);
});

test('the real calendar is valid', () => {
  const slugs = new Set(EXAMS.map((e) => e.slug)), ids = new Set();
  for (const s of SEASONS) {
    assert.ok(!ids.has(s.id), 'duplicate id ' + s.id); ids.add(s.id);
    assert.ok(s.guide === null || slugs.has(s.guide), s.id + ': unknown guide ' + s.guide);
    for (const d of [s.usual.from, s.usual.to]) assert.match(d, /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, s.id);
    assert.ok(isOfficial(s.official), s.id + ': official site');
    if (s.confirmed) assert.match(s.confirmed.from + s.confirmed.to, /^\d{4}-\d\d-\d\d\d{4}-\d\d-\d\d$/);
  }
  assert.ok(seasonStatus(SEASONS, EXAMS, '2026-11-10').length === SEASONS.length);
});
