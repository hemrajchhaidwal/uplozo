// Turns the Monday run's Short scripts (shorts.json) into vertical videos for YouTube Shorts and Instagram Reels:
// 1080 × 1920 MP4, about 20–45 s, drawn from the same artwork as the page they promote (the page's photo, the
// "rejected → accepted" picture or the exam's size diagram), with big captions, the page address and the logo.
// With ELEVENLABS_API_KEY the lines are also spoken (multilingual voice, so Hinglish works); without it the video
// is silent with captions. Needs Playwright's Chromium and ffmpeg.
//
//   node scripts/seo/shorts.mjs shorts.json out-dir
// shorts.json: [{ "title", "hook", "lines": ["...", ...], "page": "/exams/ibps-po/", "description", "hashtags": ["#IBPS"] }]
// Writes out-dir/short-<n>.mp4, short-<n>.jpg (cover), short-<n>.txt (title, description and hashtags to post with)
// and manifest.json (the same for the posting task, which reads it from https://uplozo.globlly.com/shorts/latest/).
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { TOOLS } from '../../site/content/tools.mjs';
import { EXAMS } from '../../site/content/exams.mjs';
import { PHOTOS, TOOL_PHOTO, EXAM_PHOTO } from '../../site/content/photos.mjs';
import { TOOL_ART, fixArt, examBadge, specArt, icon } from '../site-art.mjs';

const ORIGIN = 'https://uplozo.globlly.com';
const FPS = 24;
const [input = 'shorts.json', OUT = 'out-shorts'] = process.argv.slice(2);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#0B6E63"/><path d="M11.5 22v6.5h17V22" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="#F4A93B"/></svg>';
const describe = (r) => [r.types && r.types.map((m) => (m === 'application/pdf' ? 'PDF' : 'JPG')).join('/'), r.sizeKB && (r.sizeKB.min != null ? r.sizeKB.min + '–' : 'under ') + r.sizeKB.max + ' KB', r.pixels && (r.pixels.mode === 'max' ? 'up to ' : '') + r.pixels.width + ' × ' + r.pixels.height + ' px'].filter(Boolean).join(' · ');

// What to show for a page: its photo plus the tool's before/after picture, or the exam's badge, diagram and limits.
export function visualFor(page) {
  const m = String(page || '').match(/^\/(hi\/)?(tools|exams)\/([^/]+)\/?$/);
  if (!m) return null;
  const [, hi, kind, slug] = m, lang = hi ? 'hi' : 'en';
  if (kind === 'tools') { const t = TOOLS.find((x) => x.slug === slug), art = TOOL_ART[slug]; if (!t || !art) return null;
    return { lang, photo: TOOL_PHOTO[slug], card: fixArt(art, lang), url: ORIGIN + page, label: t[lang].h1 }; }
  const e = EXAMS.find((x) => x.slug === slug); if (!e) return null;
  return { lang: 'en', photo: EXAM_PHOTO[slug], url: ORIGIN + page, label: e.name,
    card: '<div class="ex-card"><div class="ex-top">' + examBadge(e, 120) + '<b>' + esc(e.name) + '</b></div>' + specArt(e.docs[0]) + '<ul>' + e.docs.slice(0, 3).map((d) => '<li><span>' + esc(d.name.replace(/ \(.*\)/, '')) + '</span><b>' + esc(describe(d.rule)) + '</b></li>').join('') + '</ul></div>' };
}

// Caption timing: the hook first, then each line in turn, then the address. Times in seconds.
export function timeline(s, D) {
  const hookEnd = Math.min(3.2, D * 0.15), ctaStart = D - 4;
  const n = Math.max(1, s.lines.length), per = (ctaStart - hookEnd) / n;
  return { D, hookEnd, ctaStart, caps: s.lines.map((text, i) => ({ text, from: hookEnd + i * per, to: hookEnd + (i + 1) * per })) };
}

async function speak(text, file) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return false;
  const voice = process.env.ELEVENLABS_VOICE || '21m00Tcm4TlvDq8ikWAM';
  const r = await fetch('https://api.elevenlabs.io/v1/text-to-speech/' + voice + '?output_format=mp3_44100_128', { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ text, model_id: process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2' }) });
  if (!r.ok) { console.log('  voice skipped: ElevenLabs answered ' + r.status); return false; }
  writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  return true;
}
const seconds = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());

function html(s, v, tl) {
  const css = readFileSync('site/assets/site.css', 'utf8');
  const photo = v.photo && existsSync('site/content/photos/' + v.photo + '.webp') ? 'data:image/webp;base64,' + readFileSync('site/content/photos/' + v.photo + '.webp').toString('base64') : '';
  const font = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&family=Noto+Sans+Devanagari:wght@500;700;800&display=swap';
  return '<!doctype html><html lang="' + v.lang + '"><head><meta charset="utf-8"><link rel="stylesheet" href="' + font + '"><style>' + css + `
  *{animation:none!important;transition:none!important}
  html,body{margin:0;width:1080px;height:1920px;overflow:hidden}
  body{font-family:"Plus Jakarta Sans","Noto Sans Devanagari",system-ui,sans-serif;background:#FBFCFC;color:#0B1715}
  .bg{position:absolute;inset:0;background:radial-gradient(900px 700px at 90% 8%,#E6F3F0,transparent 65%),radial-gradient(800px 600px at 0% 100%,#FFF3E0,transparent 60%)}
  .brand{position:absolute;left:64px;top:72px;display:flex;align-items:center;gap:18px;font-weight:800;font-size:46px}
  .brand svg{width:72px;height:72px}
  .free{position:absolute;right:64px;top:84px;background:#0B1715;color:#fff;border-radius:99px;padding:12px 26px;font-weight:700;font-size:30px}
  .hook{position:absolute;left:64px;right:64px;top:210px;height:270px;display:flex;align-items:center;font-weight:800;font-size:92px;line-height:1.05;letter-spacing:-.03em}
  .photo{position:absolute;left:64px;right:64px;top:510px;height:820px;border-radius:48px;overflow:hidden;box-shadow:0 60px 120px -60px rgba(11,23,21,.5)}
  .photo img{width:100%;height:100%;object-fit:cover}
  .card{position:absolute;left:84px;right:84px;top:1040px;transform-origin:50% 0}
  .card .fixart{transform:scale(2.05);transform-origin:0 0;width:442px}
  .ex-card{background:#fff;border:2px solid #E4EBE9;border-radius:40px;padding:36px;box-shadow:0 50px 100px -50px rgba(11,23,21,.5)}
  .ex-top{display:flex;align-items:center;gap:28px;font-size:56px;font-weight:800;margin-bottom:18px}
  .ex-card .specart{width:420px!important;height:auto!important;display:block;margin:0 auto}
  .ex-card ul{list-style:none;padding:0;margin:24px 0 0;display:grid;gap:14px}
  .ex-card li{display:flex;justify-content:space-between;gap:20px;font-size:31px;border-top:2px solid #EEF3F2;padding-top:12px}
  .ex-card li span{color:#5B6B68}
  .cap{position:absolute;left:64px;right:64px;top:210px;height:270px;display:flex;align-items:center}
  .cap p{margin:0;background:#0B1715;color:#fff;border-radius:32px;padding:26px 36px;font-size:54px;line-height:1.22;font-weight:700;box-shadow:0 30px 60px -30px rgba(0,0,0,.5)}
  .cta{position:absolute;left:64px;right:64px;top:620px;text-align:center}
  .cta .big{display:inline-flex;align-items:center;gap:26px;font-size:88px;font-weight:800;letter-spacing:-.02em}
  .cta .big svg{width:140px;height:140px}
  .cta .url{margin-top:44px;font-size:46px;font-weight:700;color:#0B6E63;background:#E6F3F0;border-radius:24px;padding:22px 30px;display:inline-block;max-width:100%;overflow-wrap:anywhere}
  .cta .sub{margin-top:36px;font-size:42px;color:#263532}
  .bar{position:absolute;left:64px;right:64px;bottom:64px;height:10px;border-radius:9px;background:#E4EBE9;overflow:hidden}
  .bar i{display:block;height:100%;width:0;background:#0B6E63}
  </style></head><body><div class="bg"></div><div class="brand">` + LOGO + 'Uplozo</div><div class="free">' + (v.lang === 'hi' ? 'मुफ़्त' : 'Free') + '</div>' +
    '<div class="hook" id="hook">' + esc(s.onscreen || s.hook) + '</div>' + (photo ? '<div class="photo" id="photo"><img src="' + photo + '" alt=""></div>' : '') +
    '<div class="card" id="card">' + v.card + '</div><div class="cap" id="cap"><p id="capt"></p></div>' +
    '<div class="cta" id="cta"><div class="big">' + LOGO + 'Uplozo</div><div class="url">' + esc(v.url.replace('https://', '')) + '</div><div class="sub">' + (v.lang === 'hi' ? 'मुफ़्त · कोई साइन-अप नहीं · फ़ाइल आपके फ़ोन पर रहती है' : 'Free · no sign-up · your file stays on your phone') + '</div></div>' +
    '<div class="bar"><i id="bar"></i></div><script>(() => { const TL=' + JSON.stringify(tl).replace(/</g, '\\u003c') + ';' + `
    const $=(id)=>document.getElementById(id), ease=(x)=>x<0?0:x>1?1:1-Math.pow(1-x,3), win=(t,a,b,f=.35)=>Math.min(ease((t-a)/f),1-ease((t-b+f)/f));
    window.draw=(t)=>{
      const hk=$('hook'), ph=$('photo'), cd=$('card'), cp=$('cap'), ct=$('cta');
      const cta=ease((t-TL.ctaStart)/.5), card=ease((t-TL.hookEnd+.3)/.6);
      hk.style.opacity=win(t,0,TL.hookEnd+.2,.3); hk.style.transform='translateY('+(30*(1-ease(t/.4)))+'px)';
      if(ph){ph.style.opacity=ease(t/.4)*(1-cta); ph.style.transform='scale('+(1.06-.06*ease(t/TL.D*2))+')';}
      cd.style.opacity=card*(1-cta); cd.style.transform='translateY('+(120*(1-card))+'px)';
      const c=TL.caps.find(x=>t>=x.from&&t<x.to); $('capt').textContent=c?c.text:''; cp.style.opacity=c?win(t,c.from,c.to,.2)*(1-cta):0;
      ct.style.opacity=cta; ct.style.transform='translateY('+(60*(1-cta))+'px)';
      $('bar').style.width=(100*t/TL.D)+'%';
    }; })();</script></body></html>`;
}

async function main() {
  const list = JSON.parse(readFileSync(input, 'utf8'));
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  let made = 0;
  const manifest = { date: new Date().toISOString().slice(0, 10), shorts: [] };
  for (const [i, s] of list.slice(0, 5).entries()) {
    const v = visualFor(s.page);
    if (!v || !s.hook || !Array.isArray(s.lines) || !s.lines.length) { console.log('skip short ' + (i + 1) + ': page or lines missing (' + s.page + ')'); continue; }
    const n = made + 1, base = join(OUT, 'short-' + n), tmp = join(OUT, '.frames-' + n), voice = base + '.mp3';
    rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp);
    const spoken = await speak([s.hook, ...s.lines].join('. '), voice);
    const D = Math.min(58, Math.max(18, spoken ? seconds(voice) + 4.5 : 4 + s.lines.length * 3.4));
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    await page.setContent(html(s, v, timeline(s, D)), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready).catch(() => {});
    const frames = Math.round(D * FPS);
    for (let f = 0; f < frames; f++) {
      await page.evaluate((t) => window.draw(t), f / FPS);
      await page.screenshot({ path: join(tmp, String(f).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 88 });
    }
    const cover = Math.round((timeline(s, D).hookEnd + 1.2) * FPS);
    execFileSync('cp', [join(tmp, String(Math.min(cover, frames - 1)).padStart(5, '0') + '.jpg'), base + '.jpg']);
    const args = ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(tmp, '%05d.jpg')];
    if (spoken) args.push('-itsoffset', '0.6', '-i', voice);
    args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart');
    if (spoken) args.push('-c:a', 'aac', '-b:a', '128k', '-shortest');
    execFileSync('ffmpeg', [...args, base + '.mp4']);
    await page.close();
    rmSync(tmp, { recursive: true, force: true });
    writeFileSync(base + '.txt', [s.title, '', (s.description || '') + '\n' + v.url, '', (s.hashtags || []).join(' ') + ' #Shorts'].join('\n') + '\n');
    manifest.shorts.push({ video: 'short-' + n + '.mp4', cover: 'short-' + n + '.jpg', title: s.title, caption: s.caption || '', description: (s.description || '') + '\n\n' + v.url, hashtags: s.hashtags || [], page: v.url, seconds: Math.round(D), voice: spoken });
    console.log('short-' + n + '.mp4  ' + D.toFixed(1) + ' s' + (spoken ? ' with voice' : ' (captions only)') + '  ' + s.title);
    made++;
  }
  await browser.close();
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
  if (!made) process.exit(1);
}
if (import.meta.url === 'file://' + process.argv[1]) await main();
