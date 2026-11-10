// Edits a demo Reel (1080 × 1920) from REAL footage of the Uplozo tool: phone screenshots of each step of an actual
// fix (scripts/.states.mjs), the real before/after files, and the creator's own voice. One beat per spoken line,
// and the frame changes every beat (zooms on the file size, the preset, the button, the result), as /ig-reel asks.
// Text stays in Instagram's safe zone (y 230–1440, right 230 px clear).
//   node scripts/seo/reel-demo.mjs edit.json out.mp4
// edit.json: { "states": "<dir>", "raw": "<before photo>", "voice": "<audio or null>", "onscreen": "<hook card>",
//   "url": "uplozo.globlly.com/...", "before": "355 KB", "after": "20 KB", "limit": "10–100 KB",
//   "good": "✓ white paper, dark ink", "bad": "✕ form rejects it", "cover": "<optional cover .jpg to write>",
//   "beats": [{ "text": "...", "scene": "hook|stake|file|preset|fix|result|compare|private|end", "from": 0, "to": 3.2 }] }
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const FPS = 30;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const data = (f, type) => 'data:' + type + ';base64,' + readFileSync(f).toString('base64');
const LOGO = '<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="11" fill="#0B6E63"/><path d="M11.5 22v6.5h17V22" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="#F4A93B"/></svg>';
export async function render(E, out) {
const S = E.states;
const boxes = JSON.parse(readFileSync(join(S, 'boxes.json'), 'utf8'));
const img = { file: data(join(S, '2-file.png'), 'image/png'), preset: data(join(S, '3-preset.png'), 'image/png'), done: data(join(S, '5-done.png'), 'image/png'), raw: data(E.raw, 'image/jpeg'), fixed: data(join(S, 'fixed.jpg'), 'image/jpeg') };
const D = E.beats[E.beats.length - 1].to + 0.6;

const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@600;700;800&family=Noto+Sans+Devanagari:wght@600;700;800&display=swap"><style>
*{box-sizing:border-box} html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:#0B1715;font-family:"Plus Jakarta Sans","Noto Sans Devanagari",system-ui,sans-serif}
.layer{position:absolute;inset:0;opacity:0}
.bg{position:absolute;inset:0;background:radial-gradient(900px 700px at 80% 10%,#13897B33,transparent 60%),radial-gradient(800px 600px at 0% 100%,#F4A93B22,transparent 60%),#0B1715}
.phone{position:absolute;left:180px;top:390px;width:470px;height:1020px;border-radius:64px;overflow:hidden;border:14px solid #1d2b28;box-shadow:0 60px 120px -40px #000;background:#fff}
.phone .scr{position:absolute;left:0;top:0;width:442px;transform-origin:0 0;will-change:transform}
.raw{position:absolute;left:90px;right:230px;top:520px;height:560px;border-radius:36px;overflow:hidden;box-shadow:0 50px 100px -40px #000}
.raw img{width:100%;height:100%;object-fit:cover}
.stamp{position:absolute;left:120px;top:1110px;display:flex;gap:16px;align-items:center;font-weight:800;font-size:56px;color:#fff}
.stamp .kb{background:#B42318;border-radius:20px;padding:14px 26px}
.stamp .x{font-size:40px;color:#F7B0A6}
.hook{position:absolute;left:64px;right:230px;top:250px;font-weight:800;font-size:84px;line-height:1.04;letter-spacing:-.03em;color:#fff}
.hook b{color:#F4A93B}
.cap{position:absolute;left:64px;right:230px;top:1240px;display:flex}
.cap p{margin:0;background:#fff;color:#0B1715;border-radius:26px;padding:22px 30px;font-size:46px;line-height:1.2;font-weight:800;box-shadow:0 20px 40px -20px #000}
.tap{position:absolute;width:130px;height:130px;border-radius:50%;border:8px solid #F4A93B;opacity:0}
.cmp{position:absolute;left:64px;right:230px;top:330px;display:grid;gap:26px}
.cmp .c{background:#fff;border-radius:30px;padding:22px;display:grid;grid-template-columns:300px 1fr;gap:22px;align-items:center}
.cmp img{width:300px;height:170px;object-fit:contain;background:#f3f3f3;border-radius:16px}
.cmp b{font-size:58px;display:block} .cmp span{font-size:32px;color:#5B6B68;font-weight:700}
.cmp .bad b{color:#B42318} .cmp .good b{color:#10703A}
.end{position:absolute;left:64px;right:230px;top:520px;display:flex;flex-direction:column;gap:34px;color:#fff}
.end .lg{display:flex;align-items:center;gap:22px;font-weight:800;font-size:86px}.end .lg svg{width:120px;height:120px}
.end .save{align-self:flex-start;background:#F4A93B;color:#0B1715;font-weight:800;font-size:56px;border-radius:24px;padding:20px 34px}
.end .url{font-size:40px;font-weight:700;color:#7FD3C4}
.brand{position:absolute;left:64px;top:96px;display:flex;align-items:center;gap:16px;color:#fff;font-weight:800;font-size:40px}.brand svg{width:62px;height:62px}
.bar{position:absolute;left:64px;right:64px;bottom:70px;height:8px;border-radius:8px;background:#ffffff22;overflow:hidden}.bar i{display:block;height:100%;width:0;background:#F4A93B}
</style></head><body><div class="bg"></div>
<div class="layer" id="L-raw"><div class="raw"><img src="${img.raw}"></div><div class="stamp"><span class="kb">${esc(E.before)}</span><span class="x" id="stampx">✕ limit ${esc(E.limit)}</span></div></div>
<div class="layer" id="L-phone"><div class="phone"><img class="scr" id="scr" src="${img.file}"></div><div class="tap" id="tap"></div></div>
<div class="layer" id="L-cmp"><div class="cmp"><div class="c bad"><img src="${img.raw}"><div><b>${esc(E.before)}</b><span>${esc(E.bad || '✕ form rejects it')}</span></div></div><div class="c good"><img src="${img.fixed}"><div><b>${esc(E.after)}</b><span>${esc(E.good || '✓ fits the form')}</span></div></div></div></div>
<div class="layer" id="L-end"><div class="end"><div class="lg">${LOGO}Uplozo</div><span class="save">Save this</span><span class="url">${esc(E.url)}</span></div></div>
<div class="hook" id="hook">${esc(E.onscreen).replace(/(\d[\d–-]*\s?KB)/g, '<b>$1</b>')}</div>
<div class="cap" id="cap"><p id="capt"></p></div>
<div class="brand">${LOGO}@uplozo</div><div class="bar"><i id="bar"></i></div>
<script>(() => {
const B = ${JSON.stringify(E.beats)}, BOX = ${JSON.stringify(boxes)}, IMG = ${JSON.stringify({ file: 'file', preset: 'preset', done: 'done' })}, D = ${D};
const srcs = { file: ${JSON.stringify(img.file)}, preset: ${JSON.stringify(img.preset)}, done: ${JSON.stringify(img.done)} };
const $ = (id) => document.getElementById(id), ease = (x) => x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3), K = 442 / 1179;
const layerOf = { hook: 'raw', stake: 'raw', file: 'phone', preset: 'phone', fix: 'phone', result: 'phone', compare: 'cmp', private: 'cmp', end: 'end' };
let cur = null;
// zoom the phone screen on a box (screenshot pixels): scale z, centred on the box
const focus = (bx, z) => { const cx = (bx.x + bx.w / 2) * K, cy = (bx.y + bx.h / 2) * K; return { z, tx: 221 - cx * z, ty: 496 - cy * z }; };
const lerp = (a, b, k) => a + (b - a) * k;
window.draw = (t) => {
  const i = Math.max(0, B.findIndex((b) => t >= b.from && t < b.to)), b = B[i] || B[B.length - 1], k = ease((t - b.from) / 0.35), p = Math.min(1, (t - b.from) / Math.max(0.5, b.to - b.from));
  const L = layerOf[b.scene];
  for (const id of ['raw', 'phone', 'cmp', 'end']) { const prev = B[i - 1] && layerOf[B[i - 1].scene] === id; $('L-' + id).style.opacity = id === L ? (prev ? 1 : k) : 0; }
  $('hook').style.opacity = b.scene === 'hook' || b.scene === 'stake' ? 1 : 0;
  $('hook').style.transform = 'translateY(' + (b.scene === 'hook' ? 40 * (1 - k) : 0) + 'px)';
  $('cap').style.opacity = b.scene === 'end' ? 0 : 1; $('capt').textContent = b.text; $('cap').style.top = (layerOf[b.scene] === 'phone' ? 250 : layerOf[b.scene] === 'cmp' ? 1000 : 1240) + 'px';
  $('stampx').style.opacity = b.scene === 'stake' ? k : 0;
  document.querySelector('.stamp').style.transform = b.scene === 'hook' ? 'scale(' + (1.6 - 0.6 * ease((t - b.from - 0.6) / 0.25)) + ')' : 'translateX(' + (b.scene === 'stake' ? Math.sin(t * 40) * 6 * (1 - p) : 0) + 'px)';
  document.querySelector('.raw').style.transform = 'scale(' + (1.08 - 0.08 * p) + ')';
  const scr = $('scr'), tap = $('tap'); tap.style.opacity = 0;
  let f = { z: 1, tx: 0, ty: 0 }, src = 'file';
  if (b.scene === 'file') { const a = { z: 1, tx: 0, ty: 0 }, c = focus(BOX.file, 1.35); f = { z: lerp(a.z, c.z, ease(p * 1.4)), tx: lerp(a.tx, c.tx, ease(p * 1.4)), ty: lerp(a.ty, c.ty, ease(p * 1.4)) }; }
  if (b.scene === 'preset') { src = p > 0.35 ? 'preset' : 'file'; f = focus(BOX.chip, 1.55); tapAt(BOX.chip, f, p, 0.25); }
  if (b.scene === 'fix') { src = p > 0.5 ? 'done' : 'preset'; f = p > 0.5 ? { z: 1, tx: 0, ty: 0 } : focus(BOX.go, 1.5); if (p <= 0.5) tapAt(BOX.go, f, p, 0.3); }
  if (b.scene === 'result') { src = 'done'; const r = BOX.result, line = { x: r.x, y: r.y + 650, w: 760, h: 140 }, c = focus(line, 1.4); f = { z: lerp(1, c.z, ease(p * 1.6)), tx: lerp(0, c.tx, ease(p * 1.6)), ty: lerp(0, c.ty, ease(p * 1.6)) }; }
  if (scr.dataset.src !== src) { scr.src = srcs[src]; scr.dataset.src = src; }
  scr.style.transform = 'translate(' + f.tx + 'px,' + f.ty + 'px) scale(' + f.z + ')';
  $('bar').style.width = (100 * t / D) + '%';
  function tapAt(bx, fz, pp, at) { const x = 180 + 14 + ((bx.x + bx.w / 2) * K) * fz.z + fz.tx - 65, y = 390 + 14 + ((bx.y + bx.h / 2) * K) * fz.z + fz.ty - 65, q = (pp - at) / 0.12; if (q > 0 && q < 2) { tap.style.left = x + 'px'; tap.style.top = y + 'px'; tap.style.opacity = q < 1 ? 1 : 2 - q; tap.style.transform = 'scale(' + (0.6 + 0.4 * Math.min(1, q)) + ')'; } }
};
})();</script></body></html>`;

const tmp = join(dirname(out), '.frames-' + basename(out, '.mp4'));
rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready).catch(() => {});
const n = Math.round(D * FPS);
for (let i = 0; i < n; i++) {
  await page.evaluate((t) => window.draw(t), i / FPS);
  await page.screenshot({ path: join(tmp, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 90 });
}
await browser.close();
const args = ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(tmp, '%05d.jpg')];
if (E.voice && existsSync(E.voice)) args.push('-i', E.voice);
args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart');
if (E.voice && existsSync(E.voice)) args.push('-af', 'apad', '-c:a', 'aac', '-b:a', '160k', '-shortest');
execFileSync('ffmpeg', [...args, out]);
if (E.cover) execFileSync('cp', [join(tmp, String(Math.min(n - 1, Math.round((E.beats[1] ? E.beats[1].from + 0.6 : 1) * FPS))).padStart(5, '0') + '.jpg'), E.cover]);
rmSync(tmp, { recursive: true, force: true });
console.log(out + '  ' + D.toFixed(1) + ' s, ' + E.beats.length + ' beats' + (E.voice ? ' with voice' : ' (captions only)'));
return D;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const [input, out = 'reel.mp4'] = process.argv.slice(2);
  await render(JSON.parse(readFileSync(input, 'utf8')), out);
}
