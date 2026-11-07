# Makes the demo video's voiceover lines with Kokoro (free, runs offline): voice hf_alpha (Indian accent) reading English.
# Setup: pip install kokoro-onnx soundfile; download kokoro-v1.0.onnx and voices-v1.0.bin from
# https://github.com/thewh1teagle/kokoro-onnx/releases (model-files-v1.0) into this folder or pass their paths.
# Run: python3 scripts/voice-lines.py  -> store/demo/voice/<line>.mp3 (texts come from VOICE in scripts/demo-video.mjs)
import re, os, sys, subprocess, tempfile, soundfile as sf
from kokoro_onnx import Kokoro
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL = os.environ.get('KOKORO_MODEL', 'kokoro-v1.0.onnx'); VOICES = os.environ.get('KOKORO_VOICES', 'voices-v1.0.bin')
VOICE, SPEED = os.environ.get('KOKORO_VOICE', 'hf_alpha'), float(os.environ.get('KOKORO_SPEED', '0.95'))
src = open(os.path.join(ROOT, 'scripts/demo-video.mjs'), encoding='utf8').read()
block = src[src.index('const VOICE = {'):src.index('};', src.index('const VOICE = {'))]
lines = {m.group(1): m.group(3) for m in re.finditer(r"^\s+(\w+): (['\"])(.*)\2,$", block, re.M)}
k = Kokoro(MODEL, VOICES)
out = os.path.join(ROOT, 'store/demo/voice'); os.makedirs(out, exist_ok=True)
for key, text in lines.items():
    samples, sr = k.create(text, voice=VOICE, speed=SPEED, lang='en-us')
    wav = tempfile.mktemp(suffix='.wav'); sf.write(wav, samples, sr)
    # Trim silence at both ends so each line starts exactly with its caption.
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse', '-c:a', 'libmp3lame', '-b:a', '128k', os.path.join(out, key + '.mp3')], check=True)
    os.remove(wav); print(key, round(len(samples) / sr, 2))
