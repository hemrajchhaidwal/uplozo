// Records the landing page's demo video: the real extension (test build) on a fictional form, with simple English
// captions, a voiceover (store/demo/voice/<line>.mp3, one file per line, see VOICE below), title and end cards.
// Each caption is shown for as long as its voice line lasts, and the voice is mixed in at the same moment. Each scene is captured at 2x with Chrome's screencast, then all are joined into
// site/media/uplozo-demo.mp4 (+ poster). Also saves crisp pictures of Uplozo's cards for the page.
// Run: node build.mjs --test && node scripts/demo-video.mjs
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');

const DEMO = resolve('store/demo'), FIX = resolve('tests/fixtures'), OUT = resolve('site/media'), EXT = resolve('dist-test');
const W = 1280, H = 720, WORK = mkdtempSync(join(tmpdir(), 'demo-video-'));
mkdirSync(OUT, { recursive: true });
const server = createServer((q, s) => { try { const b = readFileSync(join(DEMO, q.url.split('?')[0])); s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(b); } catch { s.writeHead(404); s.end(); } }).listen(8133);
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'uplozo-demo-')), {
  headless: true, channel: 'chromium', viewport: { width: W, height: H }, deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
});
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
await new Promise((r) => setTimeout(r, 800));
for (const p of ctx.pages()) if (p.url().includes('welcome')) await p.close();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const scenes = [];
// Voiceover lines. Each file in store/demo/voice is one line (made by scripts/voice-lines.py); its length sets the pacing.
const VOICE_DIR = join(DEMO, 'voice');
const VOICE = {
  intro: 'Meet Uplozo. It fixes your photo and PDF size for any online form.',
  p1: 'This form wants a photo between twenty and fifty K B.',
  p2: 'But your phone photo is four point seven M B. Much too big!',
  p3: 'Just choose it as usual. Uplozo fixes it right away, on your own computer.',
  p4: "Done! Now it's twenty-two K B, and the form accepts it.",
  p5: 'You can check it with Preview, or press Undo to use your original.',
  s1: 'The signature must be ten to twenty K B. Yours is only eight.',
  s2: 'Uplozo makes it exactly the size the form asks for.',
  d1: 'This marksheet can have only five pages. Your scan has twelve.',
  d2: 'Simply choose the pages you want to keep.',
  d3: 'Done. Five pages, under five hundred K B.',
  r1: 'Some websites tell you the limit only after you upload.',
  r2: 'Uplozo reads the error, fixes the file again, and remembers it for next time.',
  e1: 'Uplozo. Every upload, accepted. Free for Chrome.',
};
const secs = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
const LEN = {};
for (const k of Object.keys(VOICE)) {
  const f = join(VOICE_DIR, k + '.mp3');
  try { LEN[k] = secs(f); } catch { throw new Error('Missing voice line ' + f + ': "' + VOICE[k] + '"'); }
}
const voiceAt = []; // { key, at } in seconds from the start of the final video

async function scene(name, fields, act) {
  await sw.evaluate(() => chrome.storage.local.set({ settings: { autoHideMs: 0, language: 'en', telemetry: false } }));
  await sw.evaluate(() => chrome.storage.local.remove(['rules', 'recent']));
  const pg = await ctx.newPage();
  await pg.goto(`http://localhost:8133/video.html?` + new URLSearchParams({ fields }));
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(400);
  const dir = mkdtempSync(join(WORK, name + '-')); const frames = [];
  const cdp = await ctx.newCDPSession(pg);
  cdp.on('Page.screencastFrame', async (f) => {
    const file = join(dir, String(frames.length).padStart(5, '0') + '.jpg');
    writeFileSync(file, Buffer.from(f.data, 'base64'));
    frames.push({ file, t: f.metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  const card = pg.locator('uplozo-card .card');
  const cap = (html) => pg.evaluate((h) => demo.caption(h), html);
  const hl = (id) => pg.evaluate((i) => demo.highlight(i), id);
  const title = (html) => pg.evaluate((h) => demo.title(h), html);
  // Show a caption and start its voice line; resolves when the line has been spoken (plus a short pause).
  const marks = [];
  const say = async (key, html) => { if (html) await cap(html); marks.push({ key, t: Date.now() / 1000 }); await sleep(LEN[key] * 1000 + 350); };
  const point = async (loc) => { const h = await loc.elementHandle(); await pg.evaluate((el) => demo.at(el, true), h); };
  // Card pictures for the page, saved as WebP.
  const shotCard = async (file) => { const png = join(WORK, file); await card.screenshot({ path: png }); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-c:v', 'libwebp', '-quality', '88', join(OUT, file.replace(/\.png$/, '.webp'))]); };
  // Start with whatever the scene shows first, so the first frame isn't the empty form.
  await act.before?.({ pg, cap, hl, title, say });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
  await sleep(300);
  await act.run({ pg, card, cap, hl, title, point, shotCard, say });
  const end = Date.now() / 1000;
  await cdp.send('Page.stopScreencast'); await sleep(200);
  const list = frames.map((f, i) => `file '${f.file}'\nduration ${Math.max(0.001, ((frames[i + 1]?.t ?? end) - f.t)).toFixed(4)}`).join('\n') + `\nfile '${frames.at(-1).file}'\n`;
  writeFileSync(join(dir, 'list.txt'), list);
  const mp4 = join(WORK, name + '.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'),
    '-vf', `fps=30,scale=${W}:${H}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-profile:v', 'high', '-an', mp4]);
  const offset = scenes.reduce((a, f) => a + secs(f), 0);
  for (const m of marks) voiceAt.push({ key: m.key, at: offset + Math.max(0, m.t - frames[0].t) });
  scenes.push(mp4);
  console.log(name, ((end - frames[0].t)).toFixed(1) + 's');
  await pg.close();
}

const TITLE = (h1, p, pill = '') => '<div class="lg">' + LOGO_SVG + 'Uplozo</div><h1>' + h1 + '</h1><p>' + p + '</p>' + pill;
const LOGO_SVG = '<svg width="56" height="56" viewBox="0 0 40 40"><rect width="40" height="40" rx="10" fill="#0B6E63"/><path d="M11.5 22v6.5h17V22" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="#F2A93B"/></svg>';

await scene('1-intro', 'photo,sig', {
  before: async ({ title }) => title(TITLE('Fix your photo and PDF size<br>for any online form', 'A free Chrome extension')),
  run: async ({ say }) => { await sleep(300); await say('intro'); },
});

await scene('2-photo', 'photo,sig', {
  before: async ({ hl }) => hl('photo'),
  run: async ({ pg, card, hl, say, point, shotCard }) => {
    await say('p1', 'This form wants a photo of <b>20–50 KB</b>, JPG, 200 × 230 pixels.');
    await Promise.all([say('p2', 'Your phone photo is <b>4.7 MB</b>. Much too big!'), pg.evaluate(() => demo.pick('photo', 'IMG_4821.HEIC', '4.7 MB', 'HEIC'))]);
    await Promise.all([
      say('p3', 'Choose it as usual. Uplozo fixes it right away, <b>on your computer</b>.'),
      (async () => { await pg.setInputFiles('#photo', join(DEMO, 'IMG_4821.HEIC')); await card.getByText('Fixed for this field').waitFor({ timeout: 40000 }); await sleep(500); await shotCard('card-photo.png'); })(),
    ]);
    await say('p4', 'Done! Now it is <b>22 KB</b>, 200 × 230. The form accepts it.');
    await point(card.getByRole('button', { name: 'Preview' })); await card.getByRole('button', { name: 'Preview' }).click();
    await hl(null);
    await say('p5', 'Check it with <b>Preview</b>. Press <b>Undo</b> to use your original.');
  },
});

await scene('3-signature', 'photo,sig', {
  before: async ({ hl }) => hl('sig'),
  run: async ({ pg, card, say, shotCard }) => {
    await Promise.all([say('s1', 'Signature must be <b>10–20 KB</b>. Yours is only 8 KB.'), (async () => { await sleep(900); await pg.evaluate(() => demo.pick('sig', 'signature.png', '8 KB', 'PNG')); })()]);
    await pg.setInputFiles('#sig', join(FIX, 'signature.png'));
    await card.getByText('Fixed for this field').waitFor({ timeout: 30000 });
    await sleep(300); await shotCard('card-signature.png');
    await say('s2', 'Fixed: a <b>11 KB</b> JPG, the exact size the form asks for.');
    await sleep(400);
  },
});

await scene('4-pdf', 'marks,photo', {
  before: async ({ hl }) => hl('marks'),
  run: async ({ pg, card, say, point, shotCard }) => {
    await Promise.all([say('d1', 'Marksheet: <b>5 pages</b> allowed, under 500 KB. Your scan has 12.'), (async () => { await sleep(1200); await pg.evaluate(() => demo.pick('marks', 'marksheet-scan.pdf', '7.3 MB · 12 pages', 'PDF')); })()]);
    await pg.setInputFiles('#marks', { name: 'marksheet-scan.pdf', mimeType: 'application/pdf', buffer: readFileSync(join(FIX, 'scan-12-pages.pdf')) });
    await card.getByText(/Keep up to 5 pages/).waitFor({ timeout: 40000 });
    await say('d2', 'Choose the pages you want to keep.');
    await point(card.getByRole('button', { name: 'Keep these pages' })); await card.getByRole('button', { name: 'Keep these pages' }).click();
    await card.getByText('Fixed for this field').waitFor({ timeout: 60000 });
    await sleep(300); await shotCard('card-pdf.png');
    await say('d3', 'Done! <b>5 pages, 471 KB</b>.');
  },
});

await scene('5-retry', 'id,photo', {
  before: async ({ hl }) => hl('id'),
  run: async ({ pg, card, say, shotCard }) => {
    await Promise.all([say('r1', 'Some forms only tell you the limit <b>after</b> you upload.'), (async () => { await sleep(800); await pg.evaluate(() => demo.pick('id', 'id-card-scan.jpg', '116 KB', 'JPG')); })()]);
    await pg.setInputFiles('#id', { name: 'id-card-scan.jpg', mimeType: 'image/jpeg', buffer: readFileSync(join(DEMO, 'portrait-medium.jpg')) });
    await card.getByText('From the site’s error').waitFor({ timeout: 30000 });
    await sleep(300); await shotCard('card-retry.png');
    await say('r2', 'Uplozo reads the error, <b>fixes the file again</b> and remembers it for next time.');
    await sleep(300);
  },
});

await scene('6-end', 'photo,sig', {
  before: async ({ title }) => title(TITLE('Every upload, accepted.', 'Free for Chrome · Your files never leave your computer', '<div class="pill">uplozo.globlly.com</div>')),
  run: async ({ say }) => { await sleep(300); await say('e1'); await sleep(900); },
});

// Join the scenes (same encoding, so no re-encode), then mix the voice lines in at their moments.
writeFileSync(join(WORK, 'all.txt'), scenes.map((f) => `file '${f}'`).join('\n'));
const silent = join(WORK, 'silent.mp4');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(WORK, 'all.txt'), '-c', 'copy', silent]);
const out = join(OUT, 'uplozo-demo.mp4');
const inputs = voiceAt.flatMap((v) => ['-i', join(VOICE_DIR, v.key + '.mp3')]);
const delays = voiceAt.map((v, i) => `[${i + 1}:a]aresample=48000,adelay=${Math.round(v.at * 1000)}:all=1[a${i}]`).join(';');
const mix = voiceAt.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${voiceAt.length}:normalize=0:dropout_transition=0,apad,loudnorm=I=-16:TP=-1.5:LRA=11[aout]`;
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, ...inputs, '-filter_complex', delays + ';' + mix,
  '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out]);
writeFileSync(join(VOICE_DIR, 'timing.json'), JSON.stringify(voiceAt.map((v) => ({ ...v, at: +v.at.toFixed(2), text: VOICE[v.key] })), null, 1));
// Poster: the photo scene's "Done!" moment.
const posterAt = (voiceAt.find((v) => v.key === 'p4')?.at ?? 13) + 1;
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(posterAt), '-i', out, '-frames:v', '1', '-q:v', '2', join(OUT, 'uplozo-demo.jpg')]);
console.log(`uplozo-demo.mp4: ${secs(out).toFixed(1)}s, ${Math.round(statSync(out).size / 1024)} KB, ${voiceAt.length} voice lines`);
rmSync(WORK, { recursive: true, force: true });
await ctx.close(); server.close();
