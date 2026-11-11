// Draws a v2 Reel (1080 × 1920, 30 fps) from a timeline written by reel2.py: one scene per spoken line, a hard cut
// with a zoom punch on every line, word-by-word captions in sync with the voice, and motion in the very first frame.
// Video only; reel2.py adds the voice, music and sound effects. Text stays in Instagram's safe zone
// (y 230–1440, right 230 px clear).
//   node scripts/seo/reel2.mjs timeline.json out.mp4
// Scenes: clock · error · text · list · phone-file · phone-preset · phone-fix · counter · compare · end
// The three phone scenes are the how-to: a big zoomed screen with "Step 1/2/3 of 3" and a tap ring on what to tap
// ("step" on a beat overrides the label). The end card is the CTA: a "Free · Link in bio" button and the site's address.
import { readFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const FPS = 30;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const data = (f) => 'data:' + (f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : 'image/jpeg') + ';base64,' + readFileSync(f).toString('base64');
const LOGO = '<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="11" fill="#0B6E63"/><path d="M11.5 22v6.5h17V22" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="#F4A93B"/></svg>';

export async function render(T, out) {
  const S = T.states, boxes = JSON.parse(readFileSync(join(S, 'boxes.json'), 'utf8'));
  const img = { file: data(join(S, '2-file.png')), preset: data(join(S, '3-preset.png')), done: data(join(S, '5-done.png')), raw: data(T.raw), fixed: data(join(S, 'fixed.jpg')), bg: T.bg && existsSync(T.bg) ? data(T.bg) : '' };
  const D = T.duration;
  const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@600;700;800&family=Noto+Sans+Devanagari:wght@700;800&display=swap"><style>
*{box-sizing:border-box;margin:0} html,body{width:1080px;height:1920px;overflow:hidden;background:#06100E;font-family:"Plus Jakarta Sans","Noto Sans Devanagari",system-ui,sans-serif;color:#fff}
#stage{position:absolute;inset:0;transform-origin:540px 860px}
.bg{position:absolute;inset:0;overflow:hidden}.bg img{position:absolute;inset:-60px;width:calc(100% + 120px);height:calc(100% + 120px);object-fit:cover;filter:saturate(.9) brightness(.55)}
.bg::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,16,14,.55),rgba(6,16,14,.25) 40%,rgba(6,16,14,.85))}
.sc{position:absolute;inset:0;display:none}
.card{position:absolute;left:70px;right:230px;top:300px}
.big{font-weight:800;font-size:112px;line-height:.98;letter-spacing:-.04em;text-transform:uppercase}
.big b{color:#FFC542}.big i{font-style:normal;color:#FF5A4E}
.clock{position:absolute;left:70px;top:420px;font:800 250px/1 "Plus Jakarta Sans";letter-spacing:-.05em;color:#FF5A4E;text-shadow:0 0 60px rgba(255,90,78,.55)}
.clock small{font-size:80px;margin-left:16px;color:#fff;text-shadow:none}
.chipline{position:absolute;left:70px;top:720px;display:flex;gap:18px;flex-wrap:wrap;right:230px}
.chip{background:#FF5A4E;color:#fff;font-weight:800;font-size:56px;border-radius:22px;padding:14px 28px}
.chip.ok{background:#1DB46C}.chip.ghost{background:rgba(255,255,255,.14)}
.form{position:absolute;left:70px;right:230px;top:380px;background:#fff;color:#14201E;border-radius:36px;padding:44px;box-shadow:0 50px 100px -40px #000}
.form h3{font-size:44px;margin-bottom:24px}.form .f{display:flex;align-items:center;gap:20px;border:3px dashed #C9D3D1;border-radius:24px;padding:22px;font-size:40px;font-weight:700}
.form .f img{width:110px;height:110px;object-fit:cover;border-radius:14px}
.form .err{margin-top:26px;background:#FDECEA;color:#C0281D;border-radius:20px;padding:24px;font-size:44px;font-weight:800}
.num{position:absolute;left:70px;top:330px;width:200px;height:200px;border-radius:50%;background:#FFC542;color:#06100E;font:800 140px/200px "Plus Jakarta Sans";text-align:center}
.ltitle{position:absolute;left:300px;right:230px;top:350px;font-weight:800;font-size:96px;line-height:1;text-transform:uppercase}
.ldet{position:absolute;left:70px;right:230px;top:600px;font-weight:800;font-size:72px;line-height:1.15}
.ldet .bad{color:#FF5A4E}.ldet .good{color:#5BE3A0}
.stamp{position:absolute;left:620px;top:840px;width:200px;height:200px;border-radius:50%;border:16px solid #FF5A4E;color:#FF5A4E;font:800 150px/170px "Plus Jakarta Sans";text-align:center;transform:rotate(-12deg)}
.phone{position:absolute;left:150px;top:470px;width:660px;height:700px;border-radius:44px;overflow:hidden;border:12px solid #1d2b28;box-shadow:0 60px 120px -40px #000;background:#fff}
.phone .scr{position:absolute;left:0;top:0;width:636px;transform-origin:0 0}
.tap{position:absolute;width:190px;height:190px;border-radius:50%;border:12px solid #FFC542;box-shadow:0 0 0 14px rgba(255,197,66,.25);opacity:0}
.step{position:absolute;left:70px;right:230px;top:310px;display:flex;align-items:center;gap:26px}
.step .n{flex:none;width:118px;height:118px;border-radius:50%;background:#FFC542;color:#06100E;font:800 76px/118px "Plus Jakarta Sans";text-align:center}
.step .t{font-weight:800;font-size:66px;line-height:1.02;letter-spacing:-.03em}.step .t small{display:block;font-size:30px;font-weight:700;color:#FFC542;letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px}
.count{position:absolute;left:70px;right:230px;top:380px;font:800 230px/1 "Plus Jakarta Sans";letter-spacing:-.05em}
.count small{font-size:110px}.count .from{display:block;font-size:90px;color:#FF5A4E;text-decoration:line-through;text-decoration-thickness:10px;margin-bottom:10px}
.check{position:absolute;left:640px;top:330px;width:190px;height:190px;border-radius:50%;background:#1DB46C;display:grid;place-items:center}
.check svg{width:120px;height:120px}
.cmp{position:absolute;left:70px;right:230px;top:330px;display:grid;gap:26px}
.cmp .c{border-radius:30px;padding:30px 34px;font-weight:800;font-size:56px;line-height:1.2}
.cmp .c small{display:block;font-size:40px;opacity:.85;font-weight:700;margin-top:8px}
.cmp .bad{background:rgba(255,90,78,.18);border:4px solid #FF5A4E}.cmp .good{background:rgba(29,180,108,.2);border:4px solid #1DB46C}
.end{position:absolute;left:70px;right:230px;top:360px}
.end .lg{display:flex;align-items:center;gap:22px;font-weight:800;font-size:76px;margin-top:44px}.end .lg svg{width:100px;height:100px}
.end .cta{display:inline-flex;align-items:center;gap:18px;margin-top:40px;background:#FFC542;color:#06100E;font-weight:800;font-size:58px;border-radius:28px;padding:24px 38px;box-shadow:0 20px 50px -15px rgba(255,197,66,.6)}
.end .cta svg{width:56px;height:56px}
.end .url{margin-top:30px;display:inline-flex;align-items:center;gap:16px;background:#fff;color:#06100E;font-size:42px;font-weight:700;border-radius:999px;padding:18px 34px}.end .url svg{width:40px;height:40px}
.end .sub{margin-top:22px;font-size:36px;font-weight:700;color:#B9D9D2}
.cap{position:absolute;left:70px;right:230px;top:1190px;font-weight:800;font-size:66px;line-height:1.18;text-shadow:0 6px 24px rgba(0,0,0,.6)}
.cap span{opacity:.35;transition:none}.cap span.on{opacity:1}.cap span.now{color:#FFC542}
.brand{position:absolute;left:70px;top:236px;display:flex;align-items:center;gap:14px;font-weight:800;font-size:36px;opacity:.9}.brand svg{width:50px;height:50px}
.pov{position:absolute;left:330px;top:240px;background:#FFC542;color:#06100E;font-weight:800;font-size:34px;border-radius:14px;padding:6px 16px}
.flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
</style></head><body>
<div id="stage">
<div class="bg">${img.bg ? '<img id="bgimg" src="' + img.bg + '">' : ''}</div>
<div class="sc" id="s-clock"><div class="clock" id="clk"></div><div class="chipline" id="clkchips"></div></div>
<div class="sc" id="s-error"><div class="form"><h3 id="errh">Upload your photograph</h3><div class="f"><img src="${img.raw}"><div><div id="errname">IMG_2041.jpg</div><div id="errsize" style="color:#C0281D"></div></div></div><div class="err" id="errmsg"></div></div></div>
<div class="sc" id="s-text"><div class="card big" id="txt"></div></div>
<div class="sc" id="s-list"><div class="num" id="lnum"></div><div class="ltitle" id="ltitle"></div><div class="ldet" id="ldet"></div><div class="stamp" id="lstamp">✕</div></div>
<div class="sc" id="s-phone"><div class="step"><div class="n" id="stepn">1</div><div class="t" id="stept"></div></div><div class="phone"><img class="scr" id="scr"></div><div class="tap" id="tap"></div></div>
<div class="sc" id="s-counter"><div class="count"><span class="from" id="cfrom"></span><span id="cval"></span><small> KB</small></div><div class="chipline" style="top:780px" id="cchips"></div><div class="check" id="cchk"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div>
<div class="sc" id="s-compare"><div class="cmp" id="cmp"></div></div>
<div class="sc" id="s-end"><div class="end"><div class="big" id="endt" style="font-size:92px"></div><div class="lg">${LOGO}Uplozo</div><div class="cta" id="cta"><svg viewBox="0 0 24 24"><path d="M7 17 17 7M9 7h8v8" stroke="#06100E" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>${esc(T.cta || 'Free · Link in bio')}</div><br><div class="url" id="url"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" stroke="#06100E" stroke-width="2.4" fill="none"/><path d="m16 16 4 4" stroke="#06100E" stroke-width="2.4" stroke-linecap="round"/></svg>${esc(String(T.url || 'uplozo.globlly.com').split('/')[0])}</div><div class="sub">${esc(T.ctaSub || 'Website pe free · Chrome extension bhi')}</div></div></div>
</div>
<div class="brand">${LOGO}@uplozo</div>${T.pov ? '<div class="pov">' + esc(T.pov) + '</div>' : ''}
<div class="cap" id="cap"></div><div class="flash" id="flash"></div>
<script>(() => {
const B = ${JSON.stringify(T.beats)}, BOX = ${JSON.stringify(boxes)}, D = ${D};
const SRC = { file: ${JSON.stringify(img.file)}, preset: ${JSON.stringify(img.preset)}, done: ${JSON.stringify(img.done)} };
const $ = (id) => document.getElementById(id), cl = (x) => Math.max(0, Math.min(1, x)), ease = (x) => 1 - Math.pow(1 - cl(x), 3), back = (x) => { x = cl(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const K = 636 / 1179, lerp = (a, b, k) => a + (b - a) * k;
const focus = (bx, z) => { const cx = (bx.x + bx.w / 2) * K, cy = (bx.y + bx.h / 2) * K; return { z, tx: Math.min(0, Math.max(636 - 636 * z, 318 - cx * z)), ty: 338 - cy * z }; };   // never pan past the screen's edges, so no text is cut off
const STEP = { 'phone-file': [1, 'Photo chuno'], 'phone-preset': [2, 'Form ki limit chuno'], 'phone-fix': [3, 'Fix file dabao'] };
let shown = '';
const show = (id) => { if (shown === id) return; for (const s of document.querySelectorAll('.sc')) s.style.display = 'none'; $(id).style.display = 'block'; shown = id; };
const hl = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\\*(.+?)\\*/g, '<b>$1</b>').replace(/_(.+?)_/g, '<i>$1</i>');
window.draw = (t) => {
  let i = B.findIndex((b) => t >= b.from && t < b.to); if (i < 0) i = t < B[0].from ? 0 : B.length - 1;
  const b = B[i], lt = t - b.from, len = Math.max(.6, b.to - b.from), p = cl(lt / len);
  // zoom punch on every cut, a tiny camera drift between cuts
  const punch = 1 + 0.07 * (1 - ease(lt / 0.28));
  $('stage').style.transform = 'scale(' + (punch * (1 + 0.015 * p)) + ')';
  $('flash').style.opacity = i > 0 ? 0.35 * (1 - cl(lt / 0.12)) : 0;
  const bgi = $('bgimg'); if (bgi) bgi.style.transform = 'scale(' + (1.05 + 0.08 * (t / D)) + ') translateX(' + (-20 * Math.sin(t / 3)) + 'px)';
  const sc = b.scene, c = b.card || '';
  if (sc === 'clock') { show('s-clock'); const sec = Math.floor(lt) % 60; $('clk').innerHTML = esc2(b.time || '11:58') + '<small>' + (b.ampm || 'PM') + '</small>'; $('clk').style.opacity = (Math.floor(lt * 2) % 2 === 0 || lt < .5) ? 1 : .85;
    $('clk').style.transform = 'translateX(' + (Math.sin(t * 50) * 8 * (1 - cl(lt / .5))) + 'px)';
    $('clkchips').innerHTML = (b.chips || []).map((x, k) => '<span class="chip' + (x.ok ? ' ok' : x.ghost ? ' ghost' : '') + '" style="opacity:' + ease((lt - .25 - k * .35) / .2) + ';transform:scale(' + back((lt - .25 - k * .35) / .3) + ')">' + esc2(x.t) + '</span>').join(''); }
  if (sc === 'error') { show('s-error'); $('errsize').textContent = b.size || ''; $('errmsg').textContent = b.msg || ''; $('errmsg').style.opacity = ease((lt - .35) / .15);
    document.querySelector('.form').style.transform = 'translateY(' + (60 * (1 - ease(lt / .3))) + 'px) translateX(' + (lt > .35 && lt < .8 ? Math.sin(lt * 70) * 14 : 0) + 'px)'; }
  if (sc === 'text') { show('s-text'); const parts = c.split('|'); $('txt').innerHTML = parts.map((x, k) => '<div style="opacity:' + (i === 0 && k === 0 ? 1 : ease((lt - k * (len / parts.length) * .8) / .15)) + ';transform:translateY(' + (40 * (1 - ease((lt - k * (len / parts.length) * .8) / .2))) + 'px)">' + hl(x) + '</div>').join(''); }
  if (sc === 'list') { show('s-list'); $('lnum').textContent = b.n; $('lnum').style.transform = 'scale(' + back(lt / .35) + ')'; $('ltitle').innerHTML = hl(b.title || ''); $('ltitle').style.opacity = ease((lt - .1) / .2);
    $('ldet').innerHTML = hl(b.detail || '').split('|').join('<br>').replace(/\\{(.+?)\\}/g, '<span class="bad">$1</span>').replace(/\\[(.+?)\\]/g, '<span class="good">$1</span>'); $('ldet').style.opacity = ease((lt - .45) / .2);
    $('lstamp').style.opacity = b.mark === 'x' ? ease((lt - .8) / .1) : 0; $('lstamp').style.transform = 'rotate(-12deg) scale(' + (b.mark === 'x' ? 1.6 - .6 * ease((lt - .8) / .18) : 1) + ')'; }
  if (sc.startsWith('phone')) { show('s-phone'); const scr = $('scr'), tap = $('tap'); tap.style.opacity = 0; let f = { z: 1, tx: 0, ty: 0 }, src = 'file';
    const st = STEP[sc] || [1, '']; $('stepn').textContent = b.stepN || st[0]; $('stept').innerHTML = '<small>Step ' + (b.stepN || st[0]) + ' of 3</small>' + hl(b.step || st[1]); $('stept').style.fontSize = (String(b.step || st[1]).length > 16 ? 52 : 66) + 'px';
    $('stepn').style.transform = 'scale(' + back(lt / .3) + ')'; $('stept').style.opacity = ease((lt - .05) / .2);
    if (sc === 'phone-file') { f = focus(BOX.file, 1); f.ty += 40 * (1 - ease(p * 1.5)); tapAt(BOX.file, f, p, .5); }   // full width: every word on the screen stays whole
    if (sc === 'phone-preset') { src = p > .45 ? 'preset' : 'file'; f = focus(BOX.chip, 1); tapAt(BOX.chip, f, p, .3); }
    if (sc === 'phone-fix') { src = p > .45 ? 'done' : 'preset'; f = p > .45 ? focus(BOX.preview, 1.25) : focus(BOX.go, 1.5); if (p <= .45) tapAt(BOX.go, f, p, .18); }
    if (scr.dataset.src !== src) { scr.src = SRC[src]; scr.dataset.src = src; }
    scr.style.transform = 'translate(' + f.tx + 'px,' + f.ty + 'px) scale(' + f.z + ')';
    function tapAt(bx, fz, pp, at) { const x = 150 + 12 + ((bx.x + bx.w / 2) * K) * fz.z + fz.tx - 95, y = 470 + 12 + ((bx.y + bx.h / 2) * K) * fz.z + fz.ty - 95, q = (pp - at) / .12; if (q > 0 && q < 2) { tap.style.left = x + 'px'; tap.style.top = y + 'px'; tap.style.opacity = q < 1 ? 1 : 2 - q; tap.style.transform = 'scale(' + (.5 + .5 * Math.min(1, q)) + ')'; } } }
  if (sc === 'counter') { show('s-counter'); const a = b.fromKB, z = b.toKB, k = ease((lt - .15) / Math.min(1.1, len * .6)); $('cfrom').textContent = a + ' KB'; $('cval').textContent = Math.round(lerp(a, z, k));
    $('cval').style.color = k >= 1 ? '#5BE3A0' : '#fff'; $('cchk').style.opacity = k >= 1 ? 1 : 0; $('cchk').style.transform = 'scale(' + back((lt - .15 - Math.min(1.1, len * .6)) / .3) + ')';
    $('cchips').innerHTML = (b.chips || []).map((x, j) => '<span class="chip ok" style="opacity:' + ease((lt - 1.2 - j * .25) / .2) + '">' + esc2(x) + '</span>').join(''); }
  if (sc === 'compare') { show('s-compare'); $('cmp').innerHTML = (b.rows || []).map((r, j) => '<div class="c ' + (r.good ? 'good' : 'bad') + '" style="opacity:' + ease((lt - j * .45) / .2) + ';transform:translateX(' + (80 * (1 - ease((lt - j * .45) / .25))) + 'px)">' + esc2(r.t) + (r.s ? '<small>' + esc2(r.s) + '</small>' : '') + '</div>').join(''); }
  if (sc === 'end') { show('s-end'); $('endt').innerHTML = hl(c); $('endt').style.transform = 'scale(' + back(lt / .35) + ')'; $('cta').style.transform = 'scale(' + (back((lt - .35) / .35) * (1 + .04 * Math.sin(lt * 6))) + ')'; $('url').style.opacity = ease((lt - .7) / .25); }
  // captions: the line's words light up as they are spoken
  const W = b.words || [], ct = $('cap'); let h = '';
  for (const w of W) { const on = t >= w.s, now = on && t < w.e + .05; h += '<span class="' + (now ? 'on now' : on ? 'on' : '') + '">' + esc2(w.w) + '</span> '; }
  ct.innerHTML = h; ct.style.opacity = b.nocap ? 0 : 1;
  function esc2(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
};
})();</script></body></html>`;
  const tmp = join(dirname(out), '.f2-' + basename(out, '.mp4'));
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
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(tmp, '%05d.jpg'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', out]);
  if (T.cover) execFileSync('cp', [join(tmp, String(Math.min(n - 1, Math.round((T.coverAt ?? 0.6) * FPS))).padStart(5, '0') + '.jpg'), T.cover]);
  rmSync(tmp, { recursive: true, force: true });
  return D;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const [input, out = 'reel.mp4'] = process.argv.slice(2);
  await render(JSON.parse(readFileSync(input, 'utf8')), out);
  console.log(out);
}
