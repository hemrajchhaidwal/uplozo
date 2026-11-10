// The AI voiceover for every Reel/Short. Each line is spoken on its own, with the lines around it as context so the
// delivery flows, then joined with short pauses; so each video beat starts exactly when its line does.
// Voices, best first:
//   1. ElevenLabs (ELEVENLABS_API_KEY secret): ELEVENLABS_VOICE (default Rahul, a Hindi/English storyteller voice,
//      then a stock voice if the plan can't use library voices), ELEVENLABS_MODEL (default eleven_multilingual_v2).
//   2. Kokoro, free and offline (scripts/seo/kokoro-say.py; model files at KOKORO_MODEL / KOKORO_VOICES), so a video
//      still gets a voice with no key, no credits left or ElevenLabs down. One video never mixes the two.
//      Give it Hindi script (each line's "hi"): in Hindi mode it speaks natural Hindi; Hinglish in English letters
//      comes out with English pronunciation.
//   3. Neither: captions only, and the run says why.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { hasDevanagari, speakable } from './hindi-say.mjs';

export const DEFAULT_VOICE = 'tbNmrxvBSFe1YOyXX3mh';  // Rahul - Punchy Energetic Storyteller (ElevenLabs voice library)
const STOCK_VOICE = 'pNInz6obpgDQGcFmaJgB';            // stock multilingual voice, works on every plan
const API = process.env.ELEVENLABS_API || 'https://api.elevenlabs.io';
const LEAD = 0.25, GAP = 0.22;

export const seconds = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString()) || 0;

let voiceOk = null, elevenDown = '';  // the voice that worked first; why ElevenLabs is out for the rest of the run
async function eleven(text, file, ctx = {}) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return 'no ELEVENLABS_API_KEY';
  const tries = voiceOk ? [voiceOk] : [process.env.ELEVENLABS_VOICE || DEFAULT_VOICE, STOCK_VOICE].filter((v, i, a) => a.indexOf(v) === i);
  let why = '';
  for (const v of tries) {
    const body = { text, model_id: process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2', voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.3, use_speaker_boost: true } };
    if (ctx.previous) body.previous_text = ctx.previous;
    if (ctx.next) body.next_text = ctx.next;
    const r = await fetch(API + '/v1/text-to-speech/' + v + '?output_format=mp3_44100_128', { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) { writeFileSync(file, Buffer.from(await r.arrayBuffer())); voiceOk = v; return ''; }
    why = 'ElevenLabs answered ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 160);
    if (r.status === 401 || r.status === 429) { elevenDown = why; break; }  // bad key or out of credits: another voice will not help
  }
  return why;
}

export const kokoroReady = () => existsSync(process.env.KOKORO_MODEL || 'kokoro-v1.0.int8.onnx') && existsSync(process.env.KOKORO_VOICES || 'voices-v1.0.bin');
function kokoro(text, file) {
  if (!kokoroReady()) return 'Kokoro model files not found';
  if (hasDevanagari(text)) text = speakable(text);
  try { execFileSync('python3', [new URL('./kokoro-say.py', import.meta.url).pathname, file, text], { stdio: ['ignore', 'ignore', 'pipe'] }); return ''; }
  catch (e) { return 'Kokoro failed: ' + String(e.stderr || e.message).trim().split('\n').pop().slice(0, 160); }
}

const ENGINES = { elevenlabs: eleven, kokoro };
// One line, best voice available. Returns '' when spoken, else why not.
export async function speakOne(text, file, ctx = {}) {
  const notes = [];
  for (const name of ['elevenlabs', 'kokoro']) {
    if (name === 'elevenlabs' && elevenDown) { notes.push(elevenDown); continue; }
    const why = await ENGINES[name](text, file, ctx);
    if (!why) return '';
    notes.push(why);
  }
  return notes.join('; ');
}

// Spoken pace when there is no voice, so captions still get sensible time: about 2.6 words a second, 1.3 s minimum.
export const estimate = (text) => Math.max(1.3, String(text).split(/\s+/).filter(Boolean).length / 2.6);

// lines: array of strings. Returns { audio: file or null, beats: [{ from, to }], note }
export async function speakLines(lines, dir, name = 'voice') {
  mkdirSync(dir, { recursive: true });
  let parts = [], engine = '';
  const notes = [];
  for (const e of ['elevenlabs', 'kokoro']) {
    if (e === 'elevenlabs' && elevenDown) { notes.push(elevenDown); continue; }
    parts = [];
    for (const [i, text] of lines.entries()) {
      const f = join(dir, name + '-' + e + '-' + i + '.mp3');
      const why = await ENGINES[e](text, f, { previous: lines.slice(0, i).join(' ').slice(-300), next: lines[i + 1] || '' });
      if (why) { notes.push(why); break; }
      parts.push(f);
    }
    if (parts.length === lines.length) { engine = e; break; }
  }
  const dur = lines.map((t, i) => (engine ? seconds(parts[i]) : estimate(t)));
  const beats = []; let t = LEAD;
  dur.forEach((d) => { beats.push({ from: +t.toFixed(2), to: +(t + d + GAP).toFixed(2) }); t += d + GAP; });
  if (!engine) return { audio: null, beats, engine: '', note: notes.join('; ') || 'no voice' };
  const audio = join(dir, name + '.m4a'), args = ['-y', '-loglevel', 'error'];
  parts.forEach((p) => args.push('-i', p));
  const chain = parts.map((_, i) => '[' + i + ':a]aresample=44100,apad=pad_dur=' + GAP + (i === 0 ? ',adelay=' + Math.round(LEAD * 1000) + ':all=1' : '') + '[a' + i + ']').join(';');
  args.push('-filter_complex', chain + ';' + parts.map((_, i) => '[a' + i + ']').join('') + 'concat=n=' + parts.length + ':v=0:a=1,loudnorm=I=-14:TP=-1.5[out]', '-map', '[out]', '-c:a', 'aac', '-b:a', '160k', audio);
  execFileSync('ffmpeg', args);
  return { audio, beats, engine, note: notes.join('; ') };
}
