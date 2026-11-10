# Free, offline voice for the Reels (scripts/seo/voice.mjs calls this): Kokoro. A line in Hindi script is spoken in
# Hindi mode (natural Hindi; numbers already turned into words by hindi-say.mjs); a line in English letters is read
# as English by the same Indian voice. Trims silence at both ends so the line starts on its beat.
#   python3 scripts/seo/kokoro-say.py out.mp3 "text"
# Needs: pip install kokoro-onnx soundfile; model files from
# https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 (kokoro-v1.0.int8.onnx, voices-v1.0.bin)
# at KOKORO_MODEL / KOKORO_VOICES (the weekly workflow downloads and caches them).
import os, sys, subprocess, tempfile
import soundfile as sf
from kokoro_onnx import Kokoro

out, text = sys.argv[1], sys.argv[2]
k = Kokoro(os.environ.get('KOKORO_MODEL', 'kokoro-v1.0.int8.onnx'), os.environ.get('KOKORO_VOICES', 'voices-v1.0.bin'))
hindi = any('\u0900' <= ch <= '\u097f' for ch in text)
samples, sr = k.create(text, voice=os.environ.get('KOKORO_VOICE', 'hm_omega'), speed=float(os.environ.get('KOKORO_SPEED', '1.1')), lang='hi' if hindi else 'en-us')
wav = tempfile.mktemp(suffix='.wav')
sf.write(wav, samples, sr)
trim = 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse'
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-af', trim, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '128k', out], check=True)
os.remove(wav)
