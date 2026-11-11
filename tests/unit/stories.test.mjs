import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkStories, frameHtml } from '../../scripts/seo/stories.mjs';

const good = [{ reel: 1, frames: [
  { kind: 'open', text: 'Form band hone mein *2 minute*.' },
  { kind: 'quiz', text: 'JEE Main photo ki limit?', options: ['10 to 200 KB', '50 to 500 KB'] },
  { kind: 'answer', text: '*10 to 200 KB*, JPG.' },
  { kind: 'close', text: 'Size check karo pehle.' },
] }];

test('a Story set opens, keeps one idea per frame and answers its own quiz', () => {
  assert.deepEqual(checkStories(good), []);
  const quizLast = [{ reel: 2, frames: [good[0].frames[0], good[0].frames[2], good[0].frames[1]] }];
  assert.match(checkStories(quizLast).join(), /followed by its answer/);
  assert.match(checkStories([{ reel: 1, frames: [good[0].frames[2], ...good[0].frames.slice(0, 2)] }]).join(), /first frame must be the open/);
  assert.match(checkStories([{ reel: 1, frames: [good[0].frames[0]] }]).join(), /3 to 5 frames/);
  assert.match(checkStories([{ reel: 5, frames: good[0].frames }]).join(), /reel must be 1 to 4/);
});

test('Story frames carry no links, no long paragraphs and no unfilled numbers', () => {
  const f = (text) => [{ reel: 1, frames: [{ kind: 'open', text }, good[0].frames[1], good[0].frames[2]] }];
  assert.match(checkStories(f('See https://uplozo.globlly.com now')).join(), /no links/);
  assert.match(checkStories(f('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen')).join(), /more than 14 words/);
  assert.match(checkStories(f('Photo {before} se {after}')).join(), /placeholder/);
});

test('a frame shows the quiz options and the close points to the link in bio', () => {
  assert.match(frameHtml(good[0].frames[1], 1, 4, ''), /QUICK QUIZ[\s\S]*<span>A<\/span>10 to 200 KB[\s\S]*<span>B<\/span>/);
  assert.match(frameHtml(good[0].frames[3], 3, 4, ''), /Link in bio/);
  assert.match(frameHtml(good[0].frames[0], 0, 4, ''), /<b>2 minute<\/b>/);
  assert.doesNotMatch(frameHtml({ kind: 'open', text: '<script>x</script>' }, 0, 3, ''), /<script>x/);
});
