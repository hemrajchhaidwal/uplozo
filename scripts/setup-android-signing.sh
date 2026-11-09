#!/usr/bin/env bash
# One-time: makes the Android app's signing key and gives it to GitHub, so every test APK can be installed over
# the last one (no uninstalling) and the same key later uploads the app to Google Play.
# Run on your Mac from the source folder:   bash scripts/setup-android-signing.sh
# Needs only openssl (built into macOS) and the gh login from setup-github.sh. Safe to run again: it never
# replaces a key that already exists.
set -euo pipefail
cd "$(dirname "$0")/.."

b() { printf '\n\033[1m%s\033[0m\n' "$*"; }
ok() { printf '  \033[32m✓\033[0m %s\n' "$*"; }
note() { printf '  %s\n' "$*"; }
die() { printf '  \033[31m%s\033[0m\n' "$*"; exit 1; }

G=$(ls -d "$HOME"/.local/gh_*/bin 2>/dev/null | tail -1 || true)
command -v gh >/dev/null 2>&1 || { [ -n "$G" ] && export PATH="$G:$PATH"; } || true
command -v gh >/dev/null 2>&1 && gh auth status --hostname github.com >/dev/null 2>&1 || die "Run scripts/setup-github.sh first."
REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null) || die "Run this from the uplozo folder that setup-github.sh uploaded."
ok "GitHub repo $REPO"

DIR="$HOME/Documents/Uplozo signing key (keep safe)"
KS="$DIR/uplozo-android.p12"
PWF="$DIR/password.txt"

b "1/2  Signing key"
if [ -f "$KS" ] && [ -f "$PWF" ]; then
  ok "Key already exists: $KS"
else
  mkdir -p "$DIR"; chmod 700 "$DIR"
  PW=$(openssl rand -base64 24 | tr -d '/+=' | cut -c1-24)
  T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
  openssl req -x509 -newkey rsa:4096 -sha256 -days 10950 -nodes -keyout "$T/key.pem" -out "$T/cert.pem" \
    -subj "/CN=Uplozo/O=Globlly/C=IN" 2>/dev/null
  openssl pkcs12 -export -inkey "$T/key.pem" -in "$T/cert.pem" -name uplozo -out "$KS" -passout "pass:$PW"
  printf '%s\n' "$PW" > "$PWF"; chmod 600 "$KS" "$PWF"
  ok "Made $KS"
fi
PW=$(head -1 "$PWF")

b "2/2  GitHub secrets"
base64 < "$KS" | tr -d '\n' | gh secret set ANDROID_KEYSTORE_B64 --repo "$REPO" >/dev/null
printf '%s' "$PW" | gh secret set ANDROID_KEYSTORE_PASSWORD --repo "$REPO" >/dev/null
printf '%s' "$PW" | gh secret set ANDROID_KEY_PASSWORD --repo "$REPO" >/dev/null
printf '%s' "uplozo" | gh secret set ANDROID_KEY_ALIAS --repo "$REPO" >/dev/null
ok "Secrets set: ANDROID_KEYSTORE_B64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_PASSWORD, ANDROID_KEY_ALIAS"

gh workflow run android.yml --repo "$REPO" >/dev/null 2>&1 && ok "Started a new Android build" || note "Push any change (or run the Android workflow) to build a signed APK."

b "Done"
note "IMPORTANT: back up the folder \"$DIR\""
note "(for example to a USB drive or your password manager). It is the key Google Play will know the app by."
note "The first signed APK replaces a debug one only after you uninstall the old test app once."
