import { test } from 'node:test';
import assert from 'node:assert/strict';
import { officialUrl } from '../../scripts/maint/pdf-text.mjs';

test('the notice reader only opens https links on official domains', () => {
  assert.ok(officialUrl('https://ssc.gov.in/api/attachment/notice.pdf'));
  assert.ok(officialUrl('https://jeemain.nta.ac.in/x.pdf'));
  assert.ok(officialUrl('https://www.ibps.in/wp-content/uploads/po.pdf'));
  assert.ok(officialUrl('https://upsc.gov.in/sites/default/files/Notif.pdf'));
  assert.equal(officialUrl('http://ssc.gov.in/a.pdf'), null, 'not https');
  assert.equal(officialUrl('https://ssc.gov.in.evil.com/a.pdf'), null);
  assert.equal(officialUrl('https://notgov.in/a.pdf'), null);
  assert.equal(officialUrl('https://sarkariresult.com/ssc.pdf'), null, 'not an official site');
  assert.equal(officialUrl('not a url'), null);
});
