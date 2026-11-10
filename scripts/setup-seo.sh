#!/usr/bin/env bash
# One-time setup of the SEO automation (.github/workflows/seo-daily.yml, seo-weekly.yml, seo-monthly.yml), run on your Mac from the uplozo folder:
#   bash scripts/setup-seo.sh
# Gives the workflow READ-ONLY access to Google Search Console (a service account) and a PageSpeed Insights key.
# The keys go straight to GitHub as secrets; nothing is kept on disk. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."

b() { printf '\n\033[1m%s\033[0m\n' "$*"; }
ok() { printf '  \033[32m✓\033[0m %s\n' "$*"; }
note() { printf '  %s\n' "$*"; }
die() { printf '  \033[31m%s\033[0m\n' "$*"; exit 1; }
pause() { read -r -p "  Press Return when done… " _ </dev/tty; }
PY=${PY:-/usr/bin/python3}; command -v "$PY" >/dev/null 2>&1 || PY=python3

G=$(ls -d "$HOME"/.local/gh_*/bin 2>/dev/null | tail -1 || true)
command -v gh >/dev/null 2>&1 || { [ -n "$G" ] && export PATH="$G:$PATH"; } || true
command -v gh >/dev/null 2>&1 && gh auth status --hostname github.com >/dev/null 2>&1 || die "Run scripts/setup-github.sh first."
REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null) || die "Run this from the uplozo folder that setup-github.sh uploaded."
ok "GitHub repo $REPO"

b "1/4  Google Cloud project and APIs"
note "Use the same Google account that owns uplozo.globlly.com in Search Console."
note "Pick your existing project at the top (for example \"Uplozo publish\"), or create one."
note "Then enable BOTH APIs on the pages that open (button: Enable):"
note "  • Google Search Console API"
note "  • PageSpeed Insights API"
open "https://console.cloud.google.com/apis/library/searchconsole.googleapis.com" 2>/dev/null || true
pause
open "https://console.cloud.google.com/apis/library/pagespeedonline.googleapis.com" 2>/dev/null || true
pause

b "2/4  A read-only robot account for Search Console"
note "On the page that opens: Create service account"
note "  • Name: uplozo-seo  →  Create and continue  →  skip roles  →  Done"
note "  • Click it → Keys → Add key → Create new key → JSON → Create. A .json file downloads."
open "https://console.cloud.google.com/iam-admin/serviceaccounts/create" 2>/dev/null || true
pause
KEY=""
for _ in 1 2 3; do
  printf '  Drag the downloaded .json file into this window and press Return: '; read -r KEY </dev/tty
  KEY=$(printf %s "$KEY" | sed "s/^[\"']//; s/[\"']$//; s/\\\\ / /g; s/[[:space:]]*$//")
  [ -f "$KEY" ] && "$PY" -c 'import json,sys; d=json.load(open(sys.argv[1])); assert d["type"]=="service_account" and d["private_key"] and d["client_email"]' "$KEY" 2>/dev/null && break
  note "That isn't a service account key file. Try again."; KEY=""
done
[ -n "$KEY" ] || die "No key file. Run this script again when you have it."
EMAIL=$("$PY" -c 'import json,sys; print(json.load(open(sys.argv[1]))["client_email"])' "$KEY")
gh secret set GSC_SA_JSON --repo "$REPO" < "$KEY" >/dev/null
ok "Key stored in GitHub as GSC_SA_JSON ($EMAIL)"

b "3/4  Let the robot read Search Console"
note "In Search Console: choose the uplozo.globlly.com property → Settings → Users and permissions → Add user:"
note "  • Email: $EMAIL"
note "  • Permission: Full   (it only ever asks Google for read-only access)"
printf %s "$EMAIL" | pbcopy 2>/dev/null && note "(The email is copied: paste it with Cmd+V.)"
open "https://search.google.com/search-console/users" 2>/dev/null || true
pause

b "4/4  PageSpeed Insights key (for the daily speed scores)"
note "On the page that opens: Create credentials → API key. Then Edit API key →"
note "  API restrictions → Restrict key → PageSpeed Insights API → Save. Copy the key."
open "https://console.cloud.google.com/apis/credentials" 2>/dev/null || true
printf '  Paste the API key and press Return (or just Return to skip): '; read -rs PSI </dev/tty; echo
PSI=$(printf %s "$PSI" | tr -d '[:space:]')
if [ -n "$PSI" ]; then gh secret set PSI_KEY --repo "$REPO" --body "$PSI" >/dev/null; ok "Stored as PSI_KEY"; else note "Skipped: speed scores will use the small shared quota."; fi

b "Photos for new pages (free)"
note "New exam guides and tools get their own photo from Pexels automatically. Needs a free Pexels API key:"
note "  pexels.com/api → sign in → Your API key → copy it."
open "https://www.pexels.com/api/" 2>/dev/null || true
printf '  Pexels API key, or Return to skip (then existing photos are reused): '; read -rs PX </dev/tty; echo
PX=$(printf %s "$PX" | tr -d '[:space:]'); [ -n "$PX" ] && gh secret set PEXELS_KEY --repo "$REPO" --body "$PX" >/dev/null && ok "Stored as PEXELS_KEY"
unset PX

b "Optional: a better voice for the weekly Reels"
note "Every Monday video already gets a free AI voiceover (Kokoro). With an ElevenLabs API key it uses a natural"
note "Hindi/English voice instead. About 1,200 characters a week, inside ElevenLabs' free 10,000 a month."
printf '  ElevenLabs API key, or Return to skip: '; read -rs EL </dev/tty; echo
EL=$(printf %s "$EL" | tr -d '[:space:]'); [ -n "$EL" ] && gh secret set ELEVENLABS_API_KEY --repo "$REPO" --body "$EL" >/dev/null && ok "Stored as ELEVENLABS_API_KEY"
unset EL

b "Optional: what's working in Shorts (monthly research for the weekly hooks)"
note "Uses the official YouTube Data API (free). In the same Google Cloud project: enable 'YouTube Data API v3',"
note "then Credentials → Create credentials → API key → restrict it to YouTube Data API v3."
open "https://console.cloud.google.com/apis/library/youtube.googleapis.com" 2>/dev/null || true
printf '  YouTube Data API key, or Return to skip: '; read -rs YT </dev/tty; echo
YT=$(printf %s "$YT" | tr -d '[:space:]'); [ -n "$YT" ] && gh secret set YT_API_KEY --repo "$REPO" --body "$YT" >/dev/null && ok "Stored as YT_API_KEY"
unset YT

b "Optional: do AI assistants mention Uplozo? (monthly report)"
note "Each month the report asks ChatGPT and Perplexity 10 real questions and checks whether Uplozo is named."
note "Needs your own API key(s), about \$1–3 a month. Just press Return to skip; run this script again later to add them."
printf '  Perplexity API key (perplexity.ai → Settings → API), or Return to skip: '; read -rs PK </dev/tty; echo
PK=$(printf %s "$PK" | tr -d '[:space:]'); [ -n "$PK" ] && gh secret set PPLX_KEY --repo "$REPO" --body "$PK" >/dev/null && ok "Stored as PPLX_KEY"
printf '  OpenAI API key (platform.openai.com → API keys), or Return to skip: '; read -rs OK_ </dev/tty; echo
OK_=$(printf %s "$OK_" | tr -d '[:space:]'); [ -n "$OK_" ] && gh secret set OPENAI_API_KEY --repo "$REPO" --body "$OK_" >/dev/null && ok "Stored as OPENAI_API_KEY"
unset PK OK_

b "Done"
note "Delete the downloaded key file now: GitHub has it, and anyone with the file could read your Search Console data."
note "  rm \"$KEY\""
gh workflow run seo-daily.yml --repo "$REPO" >/dev/null 2>&1 && ok "Started the first SEO report: it appears in the \"SEO report\" issue in a few minutes." || note "Run the SEO daily workflow from GitHub → Actions."
