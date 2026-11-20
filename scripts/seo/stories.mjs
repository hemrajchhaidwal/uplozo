// Renders the week's Instagram Stories (stories.json, written by the Monday run with /ig-story) as 1080 × 1920 PNG
// frames in the Reels' style, and adds them to out-dir/manifest.json ("stories") for the posting task, which posts
// each set on its Reel's day, after the Reel.
//   node scripts/seo/stories.mjs stories.json out-dir
// stories.json: an array of up to 5 sets, each { "reel": <1-5, the Reel it goes with>, "frames": [3 to 5 of
//   { "kind": "open|middle|quiz|answer|close", "text": "big words, *yellow* and _red_", "sub": "optional small line",
//     "options": ["A", "B"] (quiz only) }] }
// The API can't add stickers (polls, quiz, links), so the ask is a quiz frame whose answer is the next frame, and the
// close sends people to the link in bio. Text stays between y 250 and 1600 (Instagram's profile row and reply bar).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const BG = ['17603742', '8441815', '3037727', '4307663', '6392977', '16461275'];
const KINDS = ['open', 'middle', 'quiz', 'answer', 'close'];
const LOGO = '<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="11" fill="#0B6E63"/><path d="M11.5 22v6.5h17V22" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="#F4A93B"/></svg>';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hl = (s) => esc(s).replace(/\*(.+?)\*/g, '<b>$1</b>').replace(/_(.+?)_/g, '<i>$1</i>');
const words = (s) => String(s || '').replace(/[*_]/g, '').split(/\s+/).filter(Boolean).length;

export function checkStories(sets, reels = 5) {
  const p = [];
  if (!Array.isArray(sets)) return ['stories.json is not an array'];
  if (sets.length > 5) p.push('more than 5 sets');
  sets.forEach((s, k) => {
    const at = 'set ' + (k + 1);
    if (!Number.isInteger(s.reel) || s.reel < 1 || s.reel > reels) p.push(at + ': reel must be 1 to ' + reels);
    const f = s.frames || [];
    if (f.length < 3 || f.length > 5) p.push(at + ': needs 3 to 5 frames, has ' + f.length);
    f.forEach((x, i) => {
      if (!KINDS.includes(x.kind)) p.push(at + ' frame ' + (i + 1) + ': unknown kind ' + x.kind);
      if (!x.text) p.push(at + ' frame ' + (i + 1) + ': no text');
      if (words(x.text) > 14) p.push(at + ' frame ' + (i + 1) + ': more than 14 words (one idea per frame)');
      if (/https?:|www\./i.test(x.text + ' ' + (x.sub || ''))) p.push(at + ' frame ' + (i + 1) + ': no links on frames (say "link in bio")');
      if (x.kind === 'quiz' && (!Array.isArray(x.options) || x.options.length < 2 || x.options.length > 3)) p.push(at + ' frame ' + (i + 1) + ': a quiz needs 2 or 3 options');
      if (x.kind === 'quiz' && (f[i + 1] || {}).kind !== 'answer') p.push(at + ' frame ' + (i + 1) + ': a quiz must be followed by its answer');
    });
    if (f.length && f[0].kind !== 'open') p.push(at + ': the first frame must be the open');
    if (/\{\{|\{(before|after|px|limit)\}/.test(JSON.stringify(f))) p.push(at + ': has a {placeholder}');
  });
  return p;
}

export function frameHtml(fr, i, n, bg) {
  const quiz = fr.kind === 'quiz', ans = fr.kind === 'answer';
  return `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@600;700;800&family=Noto+Sans+Devanagari:wght@700;800&display=swap"><style>
*{box-sizing:border-box;margin:0} html,body{width:1080px;height:1920px;overflow:hidden;background:#06100E;font-family:"Plus Jakarta Sans","Noto Sans Devanagari",system-ui,sans-serif;color:#fff}
.bg{position:absolute;inset:0}.bg img{width:100%;height:100%;object-fit:cover;filter:${i === 0 ? 'brightness(.7)' : 'blur(18px) brightness(.45) saturate(.9)'};transform:scale(${i === 0 ? 1 : 1.1})}
.bg::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,16,14,.6),rgba(6,16,14,.15) 35%,rgba(6,16,14,.8))}
.brand{position:absolute;left:80px;top:270px;display:flex;align-items:center;gap:14px;font-weight:800;font-size:38px}.brand svg{width:54px;height:54px}
.step{position:absolute;right:80px;top:280px;font-weight:800;font-size:34px;opacity:.75}
.wrap{position:absolute;left:80px;right:80px;top:${i === 0 ? 900 : 420}px;bottom:340px;display:flex;flex-direction:column;justify-content:${i === 0 ? 'flex-end' : 'center'};gap:40px}
.t{font-weight:800;font-size:${words(fr.text) > 9 ? 84 : 104}px;line-height:1.02;letter-spacing:-.035em;text-shadow:0 6px 30px rgba(0,0,0,.5)}
.t b{color:#FFC542}.t i{font-style:normal;color:#FF5A4E}
.s{font-weight:700;font-size:48px;line-height:1.25;color:#D7E2DF}
.tag{align-self:flex-start;background:${ans ? '#2BB673' : '#FFC542'};color:#06100E;font-weight:800;font-size:40px;border-radius:18px;padding:10px 24px}
.opt{display:flex;align-items:center;gap:28px;background:rgba(255,255,255,.12);border:3px solid rgba(255,255,255,.35);border-radius:30px;padding:30px 36px;font-weight:800;font-size:62px}
.opt span{width:84px;height:84px;border-radius:50%;background:#fff;color:#06100E;display:grid;place-items:center;font-size:48px;flex:none}
.tap{font-weight:700;font-size:40px;color:#FFC542}
.bio{align-self:flex-start;display:flex;align-items:center;gap:18px;background:#fff;color:#06100E;font-weight:800;font-size:46px;border-radius:24px;padding:22px 32px}.bio svg{width:60px;height:60px}
</style></head><body><div class="bg">${bg ? '<img src="' + bg + '">' : ''}</div>
<div class="brand">${LOGO}@uplozo</div><div class="step">${i + 1}/${n}</div>
<div class="wrap">${quiz ? '<div class="tag">QUICK QUIZ</div>' : ans ? '<div class="tag">ANSWER</div>' : ''}<div class="t">${hl(fr.text)}</div>${fr.sub ? '<div class="s">' + hl(fr.sub) + '</div>' : ''}
${quiz ? fr.options.map((o, k) => '<div class="opt"><span>' + 'ABC'[k] + '</span>' + hl(o) + '</div>').join('') + '<div class="tap">Guess, then tap for the answer →</div>' : ''}
${fr.kind === 'close' ? '<div class="bio">' + LOGO + 'Link in bio</div>' : ''}</div></body></html>`;
}

async function main() {
  const [input = 'stories.json', OUT = 'out-shorts'] = process.argv.slice(2);
  const mf = join(OUT, 'manifest.json');
  const m = existsSync(mf) ? JSON.parse(readFileSync(mf, 'utf8')) : { date: new Date().toISOString().slice(0, 10), shorts: [] };
  const sets = JSON.parse(readFileSync(input, 'utf8'));
  const problems = checkStories(sets, m.shorts.length || 5);
  if (problems.length) { console.log('stories skipped: ' + problems.join('; ')); process.exit(1); }
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const data = (f) => (existsSync(f) ? 'data:image/' + (f.endsWith('.webp') ? 'webp' : 'jpeg') + ';base64,' + readFileSync(f).toString('base64') : '');
  const done = [];
  for (const s of sets) {
    if (!m.shorts[s.reel - 1]) { console.log('story set for reel ' + s.reel + ' skipped: that Reel was not made'); continue; }
    const files = [], photo = data('site/content/photos/' + BG[(s.reel - 1) % BG.length] + '.webp');   // a hand and a phone, never the Reel's cover (its own text would clash)
    for (const [i, fr] of s.frames.entries()) {
      const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
      await p.setContent(frameHtml(fr, i, s.frames.length, photo), { waitUntil: 'load' });
      await p.evaluate(() => document.fonts.ready).catch(() => {});
      const f = 'story-' + s.reel + '-' + (i + 1) + '.png';
      await p.screenshot({ path: join(OUT, f), type: 'png' });
      await p.close(); files.push(f);
    }
    done.push({ reel: s.reel, frames: files });
    console.log('stories for reel ' + s.reel + ': ' + files.length + ' frames');
  }
  await browser.close();
  if (!done.length) process.exit(1);
  m.stories = done;
  writeFileSync(mf, JSON.stringify(m, null, 1));
}
if (import.meta.url === 'file://' + process.argv[1]) await main();
