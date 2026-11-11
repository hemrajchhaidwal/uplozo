#!/usr/bin/env python3
"""Makes a v2 Reel from a script: Sarvam Bulbul voice (natural Hinglish), one scene per line, word-by-word captions,
a zoom-punch cut on every line, sound effects on the beats and a quiet music bed that ducks under the voice.
Music and sound effects are synthesised here, so there is nothing to license.

  python3 scripts/seo/reel2.py spec.json out.mp4

spec.json:
  { "states": "<capture.mjs dir>", "raw": "<before photo>", "bg": "<background photo>", "url": "uplozo.globlly.com/...",
    "pov": "optional tag", "speaker": "rehan_hi_social", "beats": [ { "say": "on-screen Hinglish", "voice": "what the voice
    reads: Hindi words in Hindi script, JEE/KB/PDF in English letters", "scene": "clock|error|text|
    list|phone-file|phone-preset|phone-fix|counter|compare|end", ...scene fields } ] }
Needs SARVAM_API_KEY (or a .env next to the spec), ffmpeg, node with Playwright, numpy, soundfile.
"""
import base64, hashlib, json, os, re, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
import soundfile as sf

SR = 44100
# how long a scene stays on screen at least, whatever the voice: the how-to steps and the call to action need time
MIN_SECONDS = {'phone-file': 2.2, 'phone-preset': 2.2, 'phone-fix': 2.6, 'counter': 2.0, 'end': 3.2}
# acronyms the voice must say as English letters: written out in Hindi script they come out wrong ("जे ई ई" -> "jae")
LATIN = {'जे ई ई': 'JEE', 'जेईई': 'JEE', 'नीट': 'NEET', 'यू पी एस सी': 'UPSC', 'एस एस सी': 'SSC', 'आई बी पी एस': 'IBPS', 'एस बी आई': 'SBI',
         'के बी': 'KB', 'केबी': 'KB', 'एम बी': 'MB', 'एमबी': 'MB', 'जे पी जी': 'JPG', 'पी डी एफ': 'PDF', 'पीडीएफ': 'PDF'}


def voice_text(b):
    """What Sarvam reads for a beat: its "voice" line (Hindi words in Hindi script, acronyms like JEE, KB, PDF in
    English letters, which is what this voice pronounces right), else the on-screen Hinglish "say"."""
    t = b.get('voice') or b['say']
    for k, v in LATIN.items():
        t = t.replace(k, v)
    return t
LEAD, GAP = 0.12, 0.12
PACE = float(os.environ.get('REEL_PACE', '1.2'))
HERE = Path(__file__).resolve().parent


def env_key(spec_path):
    key = os.environ.get('SARVAM_API_KEY')
    for p in [Path(spec_path).with_name('.env'), HERE.parent.parent / '.env']:
        if not key and p.exists():
            for line in p.read_text().splitlines():
                k, _, v = line.partition('=')
                if k.strip() == 'SARVAM_API_KEY':
                    key = v.strip().strip('"\'')
    return key


def tts(text, speaker, model, cache, hi=None):
    """One line as float32 mono at SR, trimmed. Sarvam Bulbul when SARVAM_API_KEY is set; otherwise the free Kokoro
    voice (scripts/seo/kokoro-say.py, Hindi mode for the line's Hindi-script version). Cached, so re-renders are free."""
    engine = 'sarvam' if KEY else 'kokoro'
    h = hashlib.sha1(f'{engine}|{model}|{speaker}|{PACE}|{text}|{hi or ""}'.encode()).hexdigest()[:16]
    f = cache / f'{h}.wav'
    if not f.exists():
        raw = cache / f'{h}.raw.wav'
        if engine == 'sarvam':
            from sarvamai import SarvamAI
            c = SarvamAI(api_subscription_key=KEY)
            r = c.text_to_speech.convert(text=text, language_code='hi-IN', speaker=speaker, model=model, pace=PACE, speech_sample_rate=24000)
            raw.write_bytes(b''.join(base64.b64decode(a) for a in r.audios))
        else:
            spoken = hi or text
            if hi:
                spoken = subprocess.run(['node', '-e', 'import("' + str(HERE / 'hindi-say.mjs') + '").then(m=>process.stdout.write(m.speakable(process.argv[1])))', hi], capture_output=True, text=True, check=True).stdout
            subprocess.run(['python3', str(HERE / 'kokoro-say.py'), str(raw.with_suffix('.mp3')), spoken], check=True)
            raw = raw.with_suffix('.mp3')
        trim = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(raw), '-af', trim, '-ac', '1', '-ar', str(SR), str(f)], check=True)
        raw.unlink()
    a, _ = sf.read(f, dtype='float32')
    return a if a.ndim == 1 else a.mean(1)


# ---------- sound effects and music, synthesised ----------
rng = np.random.default_rng(7)
def env(n, a=0.005, d=None):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4))
    return e * (np.exp(-t / d) if d else 1)
def noise(sec): return rng.standard_normal(int(sec * SR)).astype(np.float32)
def lowpass(x, k):  # one-pole
    y = np.empty_like(x); acc = 0.0
    for i, v in enumerate(x): acc += k * (v - acc); y[i] = acc
    return y
def sweep(f0, f1, sec):
    t = np.arange(int(sec * SR)) / SR; f = np.geomspace(f0, f1, len(t)); return np.sin(2 * np.pi * np.cumsum(f) / SR)

def sfx(name):
    if name == 'whoosh':
        n = noise(.32); x = np.diff(np.concatenate([[0], lowpass(n, 0.25)])) * 3
        return (x * np.hanning(len(x)) * 0.5).astype(np.float32)
    if name == 'pop':
        s = sweep(900, 300, .09); return (s * env(len(s), .002, .03) * .5).astype(np.float32)
    if name == 'tap':
        s = sweep(2200, 1400, .03); return (s * env(len(s), .001, .008) * .45).astype(np.float32)
    if name == 'tick':
        s = sweep(3000, 2500, .02); return (s * env(len(s), .0005, .004) * .5).astype(np.float32)
    if name == 'buzz':
        t = np.arange(int(.4 * SR)) / SR; x = np.sign(np.sin(2 * np.pi * 98 * t)) * .25 + np.sign(np.sin(2 * np.pi * 103 * t)) * .2
        return (lowpass(x.astype(np.float32), .2) * env(len(t), .005, .25)).astype(np.float32)
    if name == 'thud':
        s = sweep(120, 40, .3); return (s * env(len(s), .002, .09) * .9).astype(np.float32)
    if name == 'ding':
        t = np.arange(int(.9 * SR)) / SR
        x = np.sin(2 * np.pi * 1318.5 * t) * .5 + np.sin(2 * np.pi * 1975.5 * t) * .3 + np.sin(2 * np.pi * 2637 * t) * .12
        return (x * env(len(t), .003, .28) * .55).astype(np.float32)
    if name == 'riser':
        s = sweep(200, 1400, .9) * .25 + np.diff(np.concatenate([[0], lowpass(noise(.9), .3)])) * 1.2
        return (s * np.linspace(0, 1, len(s)) ** 2 * .5).astype(np.float32)
    return np.zeros(1, np.float32)

def music(sec, bpm=96):
    """A quiet four-on-the-floor bed: kick, off-beat hats, clap on 2 and 4, a sine bass walking A-F-C-G."""
    n = int(sec * SR); out = np.zeros(n, np.float32); beat = 60 / bpm
    kick = sweep(150, 45, .25) * env(int(.25 * SR), .002, .07)
    hat = np.diff(np.concatenate([[0], noise(.05)])) * env(int(.05 * SR), .001, .012) * .25
    clap = lowpass(noise(.12), .6) * env(int(.12 * SR), .002, .03) * .35
    roots = [55.0, 43.65, 65.41, 49.0]
    def put(x, at):
        i = int(at * SR); j = min(n, i + len(x))
        if i < n: out[i:j] += x[:j - i]
    b = 0
    while b * beat < sec:
        t0 = b * beat
        put(kick * .8, t0); put(hat, t0 + beat / 2)
        if b % 2 == 1: put(clap, t0)
        if b % 2 == 0:
            f = roots[(b // 4) % 4]; tt = np.arange(int(beat * 2 * SR)) / SR
            put((np.sin(2 * np.pi * f * tt) * .35 + np.sin(2 * np.pi * f * 2 * tt) * .08) * env(len(tt), .01, .6), t0)
        b += 1
    return out

SCENE_SFX = {'clock': ['tick'], 'error': ['buzz'], 'text': ['whoosh'], 'list': ['whoosh', 'thud'], 'phone-file': ['whoosh'],
             'phone-preset': ['tap'], 'phone-fix': ['tap'], 'counter': ['riser', 'ding'], 'compare': ['whoosh', 'pop'], 'end': ['pop']}


def words_for(text, start, dur):
    ws = text.split(); L = sum(len(w) + 1 for w in ws) or 1; t = start; out = []
    for w in ws:
        d = dur * (len(w) + 1) / L; out.append({'w': w, 's': round(t, 3), 'e': round(t + d, 3)}); t += d
    return out


def main(spec_path, out):
    global KEY
    S = json.loads(Path(spec_path).read_text())
    KEY = env_key(spec_path)
    if not KEY: print('SARVAM_API_KEY not set: using the free Kokoro voice', file=sys.stderr)
    cache = Path(spec_path).resolve().parent / '.voice-cache'; cache.mkdir(exist_ok=True)
    speaker, model = S.get('speaker', 'rehan_hi_social'), S.get('model', 'bulbul:v4-flash')
    clips, t = [], LEAD
    beats = []
    for b in S['beats']:
        a = tts(voice_text(b), speaker, model, cache, b.get('hi')); d = len(a) / SR
        hold = max(0.0, MIN_SECONDS.get(b['scene'], 0) - d)   # silence after the voice so the step or CTA can be read
        beat = dict(b); beat['from'] = round(t - (LEAD if not beats else GAP / 2), 3); beat['to'] = round(t + d + hold + GAP / 2, 3)
        beat['words'] = words_for(b.get('caption', b['say']), t, d)
        beats.append(beat); clips.append((t, a)); t += d + hold + GAP
    beats[0]['from'] = 0.0
    D = round(t + 0.25, 3); beats[-1]['to'] = D
    # timeline for the renderer
    T = {k: S[k] for k in ('states', 'raw', 'bg', 'url', 'pov', 'cta', 'ctaSub') if k in S}
    T.update(duration=D, beats=beats, cover=str(Path(out).with_suffix('.jpg')), coverAt=S.get('coverAt', 0.5))
    tl = Path(out).with_suffix('.timeline.json'); tl.write_text(json.dumps(T, ensure_ascii=False))
    video = Path(out).with_suffix('.video.mp4')
    subprocess.run(['node', str(HERE / 'reel2.mjs'), str(tl), str(video)], check=True)
    # audio: voice, effects on the cuts, music ducked under the voice
    n = int((D + .5) * SR); voice = np.zeros(n, np.float32); fx = np.zeros(n, np.float32)
    for st, a in clips:
        i = int(st * SR); voice[i:i + len(a)] += a[:n - i]
    for b in beats:
        names = SCENE_SFX.get(b['scene'], [])
        for k, name in enumerate(names):
            at = b['from'] + (0 if k == 0 else (min(1.25, (b['to'] - b['from']) * .6) + .15 if name == 'ding' else .8 if name == 'thud' else .35 if b['scene'] == 'error' else .1))
            if name == 'riser': at = b['from'] + .1
            x = sfx(name); i = int(max(0, at) * SR); j = min(n, i + len(x)); fx[i:j] += x[:j - i]
        if b['scene'] == 'clock':
            for s in np.arange(1, b['to'] - b['from'], 1.0):
                x = sfx('tick'); i = int((b['from'] + s) * SR); j = min(n, i + len(x)); fx[i:j] += x[:j - i]
    bed = music(D + .5)[:n]
    level = np.convolve(np.abs(voice), np.ones(2205) / 2205, mode='same')
    duck = np.clip(1 - level * 9, .28, 1.0)
    duck = np.convolve(duck, np.ones(4410) / 4410, mode='same')
    mix = voice * 1.0 + fx * .55 + bed * .16 * duck
    fade = int(.35 * SR); mix[-fade:] *= np.linspace(1, 0, fade)
    wav = Path(out).with_suffix('.mix.wav'); sf.write(wav, np.clip(mix, -1, 1), SR)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(video), '-i', str(wav), '-af', 'loudnorm=I=-14:TP=-1.5',
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', str(out)], check=True)
    for p in (video, wav): p.unlink()
    print(f'{out}  {D:.1f}s, {len(beats)} beats, voice {speaker if KEY else "kokoro"}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
