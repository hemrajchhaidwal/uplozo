import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanEvent, canonicalRule, decideRules, shouldWithdraw, issueAction, issueForError, issueForFeedback, cmpVersion, fixedNotice, fixedEmail } from '../src/logic.js';

test('server re-cleans what clients send (old or modified clients)', () => {
  const e = cleanEvent({ type: 'error', code: 'img<script>TooBig', msg: 'failed for https://x.com/a?b=1 user@mail.com 9876543210', host: '1.2.3.4', field: 'photo', size: 'huge', stack: 'at https://evil/x.js' });
  assert.equal(e.code, 'imgscriptTooBig');
  assert.ok(!/https|mail\.com|9876543210/.test(e.msg));
  assert.equal(e.host, null); assert.equal(e.field, null);
  assert.equal(e.size, null);
  assert.ok(!e.stack.includes('evil'));
  assert.equal(cleanEvent({ type: 'hack' }), null);
});

test('canonical rules ignore order and junk', () => {
  assert.equal(canonicalRule({ types: ['image/png', 'image/jpeg'], sizeKB: { max: 50, min: 20 }, kind: 'photo' }), canonicalRule({ sizeKB: { min: 20, max: 50 }, types: ['image/jpeg', 'image/png'] }));
  assert.equal(canonicalRule({}), null);
});

const R = '{"sizeKB":{"min":20,"max":50}}', R2 = '{"sizeKB":{"max":100}}';
test('rules publish with enough different people, and only when clearly ahead', () => {
  assert.deepEqual(decideRules([{ host: 'a.in', field: 'photo', rule: R, support: 2 }], [], 3), []);
  assert.equal(decideRules([{ host: 'a.in', field: 'photo', rule: R, support: 3 }], [], 3)[0].action, 'publish');
  assert.deepEqual(decideRules([{ host: 'a.in', field: 'photo', rule: R, support: 4 }, { host: 'a.in', field: 'photo', rule: R2, support: 3 }], [], 3), []);
  assert.equal(decideRules([{ host: 'a.in', field: 'photo', rule: R, support: 6 }, { host: 'a.in', field: 'photo', rule: R2, support: 3 }], [], 3)[0].rule, R);
});

test('live, manual and withdrawn rules are respected', () => {
  const g = [{ host: 'a.in', field: 'photo', rule: R, support: 4 }];
  assert.deepEqual(decideRules(g, [{ host: 'a.in', field: 'photo', rule: R, status: 'live' }], 3), []);
  assert.deepEqual(decideRules(g, [{ host: 'a.in', field: 'photo', rule: R2, status: 'manual' }], 3), []);
  assert.deepEqual(decideRules(g, [{ host: 'a.in', field: 'photo', rule: R, status: 'withdrawn' }], 3), []);
  assert.equal(decideRules([{ ...g[0], support: 6 }], [{ host: 'a.in', field: 'photo', rule: R, status: 'withdrawn' }], 3)[0].action, 'update');
  assert.equal(decideRules(g, [{ host: 'a.in', field: 'photo', rule: R2, status: 'live' }], 3)[0].action, 'update');
});

test('withdraw when enough people undo it', () => {
  assert.equal(shouldWithdraw({ status: 'live', support: 4 }, 2, 3), false);
  assert.equal(shouldWithdraw({ status: 'live', support: 4 }, 3, 3), true);
  assert.equal(shouldWithdraw({ status: 'live', support: 20 }, 3, 3), false);
  assert.equal(shouldWithdraw({ status: 'manual', support: 0 }, 9, 3), false);
});

test('versions compare as numbers', () => {
  assert.equal(cmpVersion('0.10.0', '0.9.9'), 1);
  assert.equal(cmpVersion('0.6.0', '0.6'), 0);
  assert.equal(cmpVersion('0.5.1', '0.6.0'), -1);
});

test('issues: open after enough reports, daily update, reopen only for a newer version', () => {
  const o = { minFailure: 2, minCannotFit: 5 }, now = Date.now(), H = 3600e3;
  assert.equal(issueAction({ class: 'failure', total: 1, who_total: 1 }, now, o), null);
  assert.equal(issueAction({ class: 'failure', total: 3, who_total: 2 }, now, o), 'open');
  assert.equal(issueAction({ class: 'failure', total: 9, who_total: 1 }, now, o), null, 'one person repeating is not enough');
  assert.equal(issueAction({ class: 'unsupported', total: 99, who_total: 50 }, now, o), null);
  assert.equal(issueAction({ class: 'cannot_fit', total: 4, who_total: 4 }, now, o), null);
  const open = { class: 'failure', issue_number: 7, issue_state: 'open', total: 10, issue_total_at_sync: 5 };
  assert.equal(issueAction({ ...open, issue_synced_at: now - 2 * H }, now, o), null);
  assert.equal(issueAction({ ...open, issue_synced_at: now - 25 * H }, now, o), 'comment');
  const closed = { class: 'failure', issue_number: 7, issue_state: 'closed', closed_version: '0.6.0', issue_synced_at: now - H, last_seen: now };
  assert.equal(issueAction({ ...closed, last_version: '0.6.0' }, now, o), null, 'old version still out there');
  assert.equal(issueAction({ ...closed, last_version: '0.6.1' }, now, o), 'reopen');
});

test('issue texts: labels for the fixing agent, no email in feedback issues', () => {
  const i = issueForError({ sig: 'error|exception|convert|x', code: 'exception', class: 'failure', stage: 'convert', kind: 'image', msg: 'boom', total: 3, who_total: 2, versions: '["0.6.0"]', browsers: '["Chrome 142"]', sample: '{"fromType":"HEIC","size":"5120-10240 KB"}', first_seen: 1, last_seen: 2 });
  assert.ok(i.labels.includes('auto-fix'));
  assert.ok(i.body.includes('uplozo-sig:'));
  const f = issueForFeedback({ id: 5, category: 'rejected', text: 'site said no', email: 'a@b.com', host: 'ssc.gov.in', fix: '{"toKB":40}' });
  assert.ok(!f.body.includes('a@b.com'));
  assert.ok(f.labels.includes('triage'));
});

test('"it\'s fixed" email: only once the fix is in a published version newer than theirs', () => {
  const now = Date.parse('2026-11-22T10:00:00Z');
  const f = { id: 3, email: 'a@b.com', version: '0.6.2', created: Date.parse('2026-11-19T10:00:00Z'), host: 'rajeoffice.rajasthan.gov.in', lang: 'en' };
  const closed = { state: 'closed', state_reason: 'completed', closed_at: '2026-11-20T11:49:34Z' };
  const rel = { tag_name: 'v0.6.15', created_at: '2026-11-22T06:37:38Z', prerelease: false, draft: false };
  assert.equal(fixedNotice(f, closed, rel, now), 'send');
  assert.equal(fixedNotice({ ...f, email: null }, closed, rel, now), 'skip', 'no email, nothing to send');
  assert.equal(fixedNotice(f, { state: 'open' }, rel, now), 'wait', 'not fixed yet');
  assert.equal(fixedNotice(f, { state: 'open' }, rel, f.created + 121 * 86400000), 'skip', 'still open after 120 days');
  assert.equal(fixedNotice(f, { ...closed, state_reason: 'not_planned' }, rel, now), 'skip', 'closed without a fix');
  assert.equal(fixedNotice(f, closed, { ...rel, created_at: '2026-11-20T09:00:00Z' }, now), 'wait', 'newest release was built before the fix');
  assert.equal(fixedNotice(f, closed, { ...rel, prerelease: true }, now), 'wait', 'not published yet');
  assert.equal(fixedNotice({ ...f, version: '0.6.15' }, closed, rel, now), 'wait', 'they already had this version');
  assert.equal(fixedNotice(f, closed, null, now), 'wait');
  assert.equal(fixedNotice({ ...f, category: 'idea' }, closed, rel, now), 'skip', 'ideas get a personal reply instead');
});

test('"it\'s fixed" email text: their language, the version, no copy of what they wrote', () => {
  const f = { email: 'a@b.com', created: Date.parse('2026-11-19T10:00:00Z'), host: 'rajeoffice.rajasthan.gov.in', text: 'roll 1234 secret', lang: 'en' };
  const en = fixedEmail(f, '0.6.15');
  assert.match(en.subject, /fixed/);
  assert.match(en.text, /0\.6\.15/);
  assert.match(en.text, /rajeoffice\.rajasthan\.gov\.in/);
  assert.match(en.text, /2026-11-19/);
  assert.ok(!en.text.includes('secret'));
  const hi = fixedEmail({ ...f, lang: 'hi-IN' }, '0.6.15');
  assert.match(hi.subject, /ठीक/);
  assert.match(hi.text, /0\.6\.15/);
});
