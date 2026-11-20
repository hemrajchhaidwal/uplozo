// The week's Reels/Shorts as REAL demos, with an AI voiceover on every one. For each script in shorts.json (written by
// the Monday run with /ig-reel) on a photo or signature page: does the fix on our own site in a phone-size browser
// (capture.mjs), puts the real numbers into the script ({before}, {after}, {px}, {limit}), speaks each line
// (voice.mjs, ElevenLabs), cuts the video to the voice, one beat per line (reel-demo.mjs). Scripts for other pages
// (PDFs, thumb impressions) become the voiced slideshow (shorts.mjs). Output is the same as shorts.mjs, so the
// release, the site's /shorts/latest/ and the posting task are unchanged.
//   node scripts/seo/reels.mjs shorts.json out-dir [built site dir]
// A script: { "title", "hook", "hook_hi", "onscreen", "lines": ["...", or { "say": "...", "hi": "...", "scene": "stake|file|preset|fix|result|compare|end" }],
//   ("say" is the caption on screen, Hinglish in English letters; "hi" is the same line in Hindi script, which the voice speaks)
//   "page", "preset" (optional doc/preset id), "description", "caption", "hashtags", "formula" }
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, renameSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { EXAMS } from '../../site/content/exams.mjs';
import { TOOLS } from '../../site/content/tools.mjs';
import { visualFor } from './shorts.mjs';
import { capture } from './capture.mjs';
import { speakLines } from './voice.mjs';
import { render } from './reel-demo.mjs';

export const SCENES = ['stake', 'file', 'preset', 'fix', 'result', 'compare', 'end'];
const FIXTURE = { signature: 'tests/fixtures/signature-photo.jpg', photo: 'tests/fixtures/phone-photo.jpg' };
const GOOD = { signature: '✓ white paper, dark ink', photo: '✓ right KB and pixels' };

const range = (r) => { const k = r && r.sizeKB; if (!k) return ''; return k.min && k.max ? k.min + '–' + k.max + ' KB' : k.max ? 'max ' + k.max + ' KB' : 'min ' + k.min + ' KB'; };

// The page's preset this Reel demonstrates: the one asked for, else the first photo or signature one.
export function demoFor(page, want) {
  const m = String(page || '').match(/^\/(hi\/)?(tools|exams)\/([^/]+)\/?$/);
  if (!m) return null;
  const list = m[2] === 'exams' ? (EXAMS.find((e) => e.slug === m[3]) || {}).docs : (TOOLS.find((t) => t.slug === m[3]) || {}).presets;
  if (!list) return null;
  const ok = (p) => p.rule && FIXTURE[p.rule.kind];
  const p = list.find((x) => x.id === want && ok(x)) || (!want && list.find(ok)) || null;
  return p && { id: p.id, kind: p.rule.kind, limit: range(p.rule), fixture: FIXTURE[p.rule.kind] };
}

// Scenes for lines given as plain strings: the hook, then the problem, the steps, the result, the ask.
export function scenesFor(n) {
  const base = { 1: ['end'], 2: ['fix', 'end'], 3: ['stake', 'result', 'end'], 4: ['stake', 'fix', 'result', 'end'], 5: ['stake', 'preset', 'fix', 'result', 'end'], 6: ['stake', 'file', 'preset', 'fix', 'result', 'end'] };
  return base[n] || [...Array(n - 7).fill('stake'), 'stake', 'file', 'preset', 'fix', 'result', 'compare', 'end'];
}

// {limit} already carries its unit ("10–200 KB", "max 200 KB"), so a writer's "{limit} KB" or "20 se {limit}" would
// read "10–200 KB KB" or "20 se 20–100 KB": tidy() removes those doubles after filling.
export const tidy = (s) => String(s)
  .replace(/\b(KB|MB)(\s+\1)+\b/g, '$1')
  .replace(/\b\d+\s*(?:se|to|from|-|–)\s*(\d+–\d+ (?:KB|MB))/g, '$1')
  .replace(/\b(maximum|max|under|up to|upto|tak)\s+max (\d+ (?:KB|MB))/gi, '$1 $2');
export const fill = (t, v) => tidy(String(t ?? '').replace(/\{(before|after|px|limit)\}/g, (_, k) => v[k] || ''));
const unfilled = (t) => /\{(before|after|px|limit)\}/.test(t) || /\{\{/.test(t);

async function demo(s, d, n, OUT, root) {
  const base = join(OUT, 'short-' + n), work = join(OUT, '.work-' + n);
  rmSync(work, { recursive: true, force: true });
  const cap = await capture({ root, out: join(work, 'st'), file: d.fixture, page: s.page.replace(/\/?$/, '/'), preset: d.id });
  if (!cap.before || !cap.after) throw new Error('the fix gave no result line');
  const vals = { ...cap, limit: d.limit };
  const raw = (s.lines || []).map((l) => (typeof l === 'string' ? { say: l } : l));
  const auto = scenesFor(raw.length);
  const beats = [{ text: fill(s.hook, vals), spoken: fill(s.hook_hi || s.hook, vals), scene: 'hook' }, ...raw.map((l, i) => ({ text: fill(l.say, vals), spoken: fill(l.hi || l.say, vals), scene: SCENES.includes(l.scene) ? l.scene : auto[i] }))];
  if (beats.some((b) => !b.text || unfilled(b.text) || unfilled(b.spoken))) throw new Error('a line is empty or has an unknown {placeholder}');
  const v = await speakLines(beats.map((b) => b.spoken), work);
  beats.forEach((b) => delete b.spoken);
  beats.forEach((b, i) => Object.assign(b, v.beats[i]));
  const url = visualFor(s.page).url;
  await render({ states: join(work, 'st'), raw: d.fixture, voice: v.audio, onscreen: fill(s.onscreen || s.hook, vals), url: url.replace('https://', ''),
    before: cap.before, after: cap.after, limit: d.limit, good: GOOD[d.kind], bad: '✕ form rejects it', cover: base + '.jpg', beats }, base + '.mp4');
  rmSync(work, { recursive: true, force: true });
  const D = beats[beats.length - 1].to + 0.6;
  return { s: { ...s, title: fill(s.title, vals), caption: fill(s.caption, vals), description: fill(s.description, vals) }, url, seconds: Math.round(D), voice: v.engine || false, note: v.note, kind: 'demo' };
}

async function main() {
  const [input = 'shorts.json', OUT = 'out-shorts', root = 'dist-site'] = process.argv.slice(2);
  const list = JSON.parse(readFileSync(input, 'utf8')).slice(0, 5);
  mkdirSync(OUT, { recursive: true });
  if (!existsSync(join(root, 'assets/tool.js'))) execFileSync('node', ['scripts/build-site.mjs'], { stdio: 'inherit', env: { ...process.env, OG: '0' } });
  const manifest = { date: new Date().toISOString().slice(0, 10), shorts: [] }, slides = [];
  let n = 0;
  for (const [i, s] of list.entries()) {
    if (!visualFor(s.page) || !s.hook || !Array.isArray(s.lines) || !s.lines.length) { console.log('skip ' + (i + 1) + ': page or lines missing (' + s.page + ')'); continue; }
    const d = demoFor(s.page, s.preset);
    let r = null;
    if (d) {
      try { r = await demo(s, d, n + 1, OUT, root); } catch (e) { console.log('demo ' + (i + 1) + ' failed (' + e.message + '), making the slideshow instead'); }
    }
    if (!r) {
      // slideshow: shorts.mjs on this one script, then renamed into place
      const tmp = join(OUT, '.slide-' + (n + 1)), plain = { ...s, lines: s.lines.map((l) => (typeof l === 'string' ? l : l.say)).filter((l) => !unfilled(l)) };
      if (s.hook_hi && s.lines.every((l) => l.hi && !unfilled(l.hi))) plain.speak = [s.hook_hi, ...s.lines.map((l) => l.hi)].join('। ');
      rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp);
      writeFileSync(join(tmp, 'in.json'), JSON.stringify([plain]));
      try { execFileSync('node', ['scripts/seo/shorts.mjs', join(tmp, 'in.json'), tmp], { stdio: 'inherit' }); } catch { console.log('slideshow ' + (i + 1) + ' failed too'); rmSync(tmp, { recursive: true, force: true }); continue; }
      const m = JSON.parse(readFileSync(join(tmp, 'manifest.json'), 'utf8')).shorts[0];
      for (const ext of ['mp4', 'jpg']) renameSync(join(tmp, 'short-1.' + ext), join(OUT, 'short-' + (n + 1) + '.' + ext));
      rmSync(tmp, { recursive: true, force: true });
      r = { s: plain, url: m.page, seconds: m.seconds, voice: m.voice, note: m.voice ? '' : 'no voice', kind: 'slideshow' };
    }
    n++;
    const base = join(OUT, 'short-' + n), t = r.s;
    writeFileSync(base + '.txt', [t.title, '', (t.description || '') + '\n' + r.url, '', (t.hashtags || []).join(' ') + ' #Shorts'].join('\n') + '\n');
    manifest.shorts.push({ video: 'short-' + n + '.mp4', cover: 'short-' + n + '.jpg', title: t.title, caption: t.caption || '', description: (t.description || '') + '\n\n' + r.url, hashtags: t.hashtags || [], page: r.url, seconds: r.seconds, voice: r.voice, kind: r.kind });
    slides.push('short-' + n + ': ' + r.kind + ', ' + r.seconds + ' s, ' + (r.voice ? 'voice: ' + (r.voice === true ? 'yes' : r.voice) + (r.note ? ' (' + r.note + ')' : '') : 'NO VOICE (' + r.note + ')') + ' · ' + t.title);
  }
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
  writeFileSync(join(OUT, 'report.txt'), slides.join('\n') + '\n');
  console.log(slides.join('\n'));
  for (const f of readdirSync(OUT)) if (f.startsWith('.')) rmSync(join(OUT, f), { recursive: true, force: true });
  if (!n) process.exit(1);
}
if (import.meta.url === 'file://' + process.argv[1]) await main();
