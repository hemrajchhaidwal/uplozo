// Search results cut a title after about 60 characters and a description after about 155. The weekly SEO run edits
// this content, so these limits are checked on every test run, the same way the build applies them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOOLS } from '../../site/content/tools.mjs';
import { EXAMS, EXAMS_HI } from '../../site/content/exams.mjs';

const fit = (t) => ((t + ' | Uplozo').length <= 60 ? t + ' | Uplozo' : t);
const pages = [
  ...TOOLS.flatMap((x) => ['en', 'hi'].map((l) => ({ at: l + ' tool ' + x.slug, title: x[l].title, description: x[l].description }))),
  ...EXAMS.map((e) => ({ at: 'exam ' + e.slug, title: e.title, description: e.description })),
  ...Object.entries(EXAMS_HI).map(([slug, h]) => ({ at: 'hi exam ' + slug, title: h.title, description: h.description })),
];

test('every tool and exam page title fits in 60 characters', () => {
  for (const p of pages) assert.ok(fit(p.title).length <= 60, p.at + ': title is ' + fit(p.title).length + ' characters: ' + p.title);
});

test('every tool and exam page description fits in 155 characters', () => {
  for (const p of pages) {
    assert.ok(p.description.length >= 70, p.at + ': description is too short to say what the page does');
    assert.ok(p.description.length <= 155, p.at + ': description is ' + p.description.length + ' characters');
  }
});

test('every tool page has questions for its FAQ schema', () => {
  for (const x of TOOLS) for (const l of ['en', 'hi']) assert.ok(Array.isArray(x[l].faq) && x[l].faq.length >= 3 && x[l].faq.every(([q, a]) => q && a), l + ' ' + x.slug);
});
