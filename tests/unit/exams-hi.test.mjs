// The Hindi exam guides take their limits from the rules in site/content/exams.mjs and only their words from
// EXAMS_HI. These checks make sure the Hindi words exist for every upload and say the same limits as the rule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXAMS, EXAMS_HI } from '../../site/content/exams.mjs';
import { specProblems } from '../../scripts/seo/guard.mjs';

test('every exam guide has a Hindi version with every upload', () => {
  for (const e of EXAMS) {
    const h = EXAMS_HI[e.slug];
    assert.ok(h, e.slug + ': no Hindi version in EXAMS_HI');
    for (const k of ['title', 'description', 'intro']) assert.ok(h[k], e.slug + ': Hindi ' + k + ' missing');
    assert.ok(Array.isArray(h.notes), e.slug + ': Hindi notes missing');
    for (const d of e.docs) assert.ok(h.docs[d.id] && h.docs[d.id][0] && h.docs[d.id][1], e.slug + ' › ' + d.id + ': Hindi name and text missing');
  }
  for (const slug of Object.keys(EXAMS_HI)) assert.ok(EXAMS.some((e) => e.slug === slug), slug + ': Hindi guide without an English one');
});

test('the Hindi text gives the same limits as the rule', () => {
  for (const e of EXAMS) {
    const h = EXAMS_HI[e.slug];
    const hi = { ...e, slug: e.slug + ' (hi)', docs: e.docs.map((d) => ({ ...d, spec: h.docs[d.id][1] })) };
    assert.deepEqual(specProblems(hi), [], e.slug);
    for (const d of e.docs) {
      const nums = (s) => (String(s).match(/\d+(?:\.\d+)?/g) || []).sort();
      const en = new Set(nums(d.spec));
      for (const n of nums(h.docs[d.id][1])) assert.ok(en.has(n), e.slug + ' › ' + d.id + ': the Hindi text has ' + n + ', the English text does not');
    }
  }
});
