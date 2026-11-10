# One test call to Sarvam AI's chat API. Reads SARVAM_API_KEY from the environment, or from .env in the repo root.
#   python3 scripts/sarvam_hello.py
import os
from pathlib import Path
from sarvamai import SarvamAI

env = Path(__file__).resolve().parent.parent / ".env"
if env.exists():
    for line in env.read_text().splitlines():
        name, sep, value = line.partition("=")
        if sep and name.strip() and not name.strip().startswith("#"):
            os.environ.setdefault(name.strip(), value.strip().strip("\"'"))

key = os.environ.get("SARVAM_API_KEY")
if not key:
    raise SystemExit("SARVAM_API_KEY is empty: paste your key into .env first.")

client = SarvamAI(api_subscription_key=key)
reply = client.chat.completions(
    model="sarvam-105b-conversations",
    messages=[{"role": "user", "content": "Say hello in Hindi and English, in one short line."}],
)
print(reply.choices[0].message.content)
