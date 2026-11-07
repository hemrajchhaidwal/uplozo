#!/usr/bin/env bash
# One-time setup of automatic Chrome Web Store publishing (AUTOMATION.md, step 4), run on your Mac from the source
# folder after the first store submission:   bash scripts/setup-store-publish.sh
# You make one Google "Desktop app" OAuth client and sign in once in the browser. The keys go straight to GitHub as
# secrets; after that the Publish workflow uploads each release that passes the live test. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."

b() { printf '\n\033[1m%s\033[0m\n' "$*"; }
ok() { printf '  \033[32m✓\033[0m %s\n' "$*"; }
note() { printf '  %s\n' "$*"; }
die() { printf '  \033[31m%s\033[0m\n' "$*"; exit 1; }
pause() { read -r -p "  Press Return when done… " _ </dev/tty; }
PY=${PY:-/usr/bin/python3}; command -v "$PY" >/dev/null 2>&1 || PY=python3
py() { "$PY" -c "import json,sys; d=json.load(sys.stdin); $1" 2>/dev/null; }

PUBLISHER_ID=${CWS_PUBLISHER_ID:-769d95c4-c2f8-4f0f-8680-59db9523d5c0}
EXTENSION_ID=${CWS_EXTENSION_ID:-hlcdoeacpaongjlekgfabfgjdibepief}
SCOPE=https://www.googleapis.com/auth/chromewebstore

G=$(ls -d "$HOME"/.local/gh_*/bin 2>/dev/null | tail -1 || true)
command -v gh >/dev/null 2>&1 || { [ -n "$G" ] && export PATH="$G:$PATH"; } || true
command -v gh >/dev/null 2>&1 && gh auth status --hostname github.com >/dev/null 2>&1 || die "Run scripts/setup-github.sh first."
REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null) || die "Run this from the uplozo folder that setup-github.sh uploaded."
ok "GitHub repo $REPO"
ok "Store item $EXTENSION_ID (publisher $PUBLISHER_ID)"

b "1/5  Google Cloud project"
note "Sign in with the SAME Google account that owns the Chrome Web Store listing."
note "Project name: Uplozo publish  →  Create. (Already have one? Just pick it at the top of the page.)"
open "https://console.cloud.google.com/projectcreate" 2>/dev/null || true
pause

b "2/5  Turn on the Chrome Web Store API"
note "Check the project name at the top is right, then click Enable."
open "https://console.cloud.google.com/apis/library/chromewebstore.googleapis.com" 2>/dev/null || true
pause

b "3/5  Consent screen (who may sign in)"
note "On the page that opens (Google Auth Platform):"
note "  • Get started → App name: Uplozo publish, support email: yours → Next"
note "  • Audience: External → Next → contact email: yours → Next → agree → Create"
note "  • Then left menu → Audience → Publish app → Confirm."
note "    Status must say \"In production\". In \"Testing\" the key stops working after 7 days."
open "https://console.cloud.google.com/auth/overview" 2>/dev/null || true
pause

b "4/5  OAuth client (Desktop app)"
note "Left menu → Clients → Create client:"
note "  • Application type: Desktop app,  Name: uplozo-publish  →  Create"
note "  • Copy the Client ID and the Client secret from the box that appears."
open "https://console.cloud.google.com/auth/clients/create" 2>/dev/null || true
CLIENT_ID=""; CLIENT_SECRET=""
for _ in 1 2 3; do
  printf '  Paste the Client ID and press Return: '; read -r CLIENT_ID </dev/tty
  CLIENT_ID=$(printf %s "$CLIENT_ID" | tr -d '[:space:]')
  [[ $CLIENT_ID == *.apps.googleusercontent.com ]] && break
  note "That doesn't look like a client ID (it ends in .apps.googleusercontent.com). Try again."; CLIENT_ID=""
done
[ -n "$CLIENT_ID" ] || die "No client ID. Run this script again when you have one."
printf '  Paste the Client secret and press Return (it won'"'"'t show): '; read -rs CLIENT_SECRET </dev/tty; echo
CLIENT_SECRET=$(printf %s "$CLIENT_SECRET" | tr -d '[:space:]')
[ -n "$CLIENT_SECRET" ] || die "No client secret. Run this script again."
ok "Client details received"

b "5/5  Sign in once to allow publishing"
note "A Google page opens. Pick the account that owns the store listing."
note "If it says \"Google hasn't verified this app\": that's your own app. Click Advanced → Go to Uplozo publish (unsafe)."
note "Then tick \"See, edit, update, or publish your Chrome Web Store extensions\" → Continue."
TMP=$(mktemp -d); chmod 700 "$TMP"; trap 'rm -rf "$TMP"' EXIT
# A tiny one-shot listener on 127.0.0.1 catches Google's reply (the standard sign-in for desktop apps).
"$PY" - "$TMP" "$CLIENT_ID" "$SCOPE" <<'PYEOF' &
import base64, hashlib, http.server, os, secrets, socket, sys, urllib.parse, webbrowser, subprocess
tmp, client_id, scope = sys.argv[1:4]
s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
redirect = f"http://127.0.0.1:{port}"
state = secrets.token_urlsafe(16)
verifier = secrets.token_urlsafe(64)
challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
url = "https://accounts.google.com/o/oauth2/v2/auth?" + urllib.parse.urlencode({
    "client_id": client_id, "redirect_uri": redirect, "response_type": "code", "scope": scope,
    "access_type": "offline", "prompt": "consent", "state": state,
    "code_challenge": challenge, "code_challenge_method": "S256"})
def write(name, value):
    p = os.path.join(tmp, name); fd = os.open(p, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f: f.write(value)
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        if "code" not in q and "error" not in q:
            self.send_response(404); self.end_headers(); return
        good = q.get("state", [""])[0] == state and "code" in q
        if good:
            write("code", q["code"][0]); write("verifier", verifier); write("redirect", redirect)
        else:
            write("error", q.get("error", ["state mismatch"])[0])
        self.send_response(200); self.send_header("content-type", "text/html; charset=utf-8"); self.end_headers()
        msg = "Done. You can close this tab and go back to Terminal." if good else "Sign-in didn't finish. Go back to Terminal."
        self.wfile.write(f"<!doctype html><title>Uplozo</title><p style='font:18px system-ui;margin:3em'>{msg}</p>".encode())
        self.server.done = True
srv = http.server.HTTPServer(("127.0.0.1", port), H); srv.done = False; srv.timeout = 300
try:
    subprocess.run(["open", url], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
except Exception:
    webbrowser.open(url)
print("  If no browser page opened, open this address yourself:\n  " + url, flush=True)
while not srv.done:
    srv.handle_request()
PYEOF
LPID=$!
for _ in $(seq 1 300); do [ -s "$TMP/code" ] || [ -s "$TMP/error" ] && break; kill -0 "$LPID" 2>/dev/null || break; sleep 1; done
kill "$LPID" 2>/dev/null || true
[ -s "$TMP/error" ] && die "Google said: $(cat "$TMP/error"). Run this script again."
[ -s "$TMP/code" ] || die "No answer from Google within 5 minutes. Run this script again."
REFRESH=$(curl -sS https://oauth2.googleapis.com/token \
  --data-urlencode "code=$(cat "$TMP/code")" --data-urlencode "client_id=$CLIENT_ID" \
  --data-urlencode "client_secret=$CLIENT_SECRET" --data-urlencode "redirect_uri=$(cat "$TMP/redirect")" \
  --data-urlencode "code_verifier=$(cat "$TMP/verifier")" -d grant_type=authorization_code \
  | py 'print(d.get("refresh_token") or "")' || true)
[ -n "$REFRESH" ] || die "Google didn't return a key. Check the client secret, then run this script again."
ok "Signed in"

# Check the key really reaches the store item before saving anything.
ACCESS=$(curl -sS https://oauth2.googleapis.com/token -d client_id="$CLIENT_ID" -d client_secret="$CLIENT_SECRET" \
  -d refresh_token="$REFRESH" -d grant_type=refresh_token | py 'print(d.get("access_token") or "")' || true)
[ -n "$ACCESS" ] || die "The new key didn't work. Run this script again."
ITEM="https://chromewebstore.googleapis.com/v2/publishers/$PUBLISHER_ID/items/$EXTENSION_ID"
HTTP=$(curl -sS -o "$TMP/status.json" -w '%{http_code}' -H "Authorization: Bearer $ACCESS" "$ITEM:fetchStatus" || true)
if [ "$HTTP" = 200 ]; then
  ok "The store answers: $(py 'import re; s=json.dumps(d); m=re.findall(r"\"state\": \"([A-Z_]+)\"", s); v=re.findall(r"\"crxVersion\": \"([0-9.]+)\"", s); print(", ".join(dict.fromkeys(m)) or "ok", ("· version " + ", ".join(dict.fromkeys(v))) if v else "")' <"$TMP/status.json" || echo ok)"
else
  note "The store answered $HTTP:"; sed 's/^/    /' "$TMP/status.json" | head -15
  case "$HTTP" in
    403) die "This Google account can't manage the listing, or the API isn't enabled in this project. Fix that and run again." ;;
    404) die "Item or publisher not found. Check the IDs above match the Developer Dashboard address, then run again." ;;
    *) die "Run this script again in a minute." ;;
  esac
fi

printf %s "$CLIENT_ID" | gh secret set CWS_CLIENT_ID --repo "$REPO" >/dev/null
printf %s "$CLIENT_SECRET" | gh secret set CWS_CLIENT_SECRET --repo "$REPO" >/dev/null
printf %s "$REFRESH" | gh secret set CWS_REFRESH_TOKEN --repo "$REPO" >/dev/null
printf %s "$PUBLISHER_ID" | gh secret set CWS_PUBLISHER_ID --repo "$REPO" >/dev/null
printf %s "$EXTENSION_ID" | gh secret set CWS_EXTENSION_ID --repo "$REPO" >/dev/null
unset CLIENT_SECRET REFRESH ACCESS
ok "Saved 5 secrets on GitHub (CWS_CLIENT_ID, CWS_CLIENT_SECRET, CWS_REFRESH_TOKEN, CWS_PUBLISHER_ID, CWS_EXTENSION_ID)"

b "All set"
note "From now on, when the live Chrome test passes, the Publish workflow uploads that release to the store and"
note "sends it for review. It never replaces a version the store already has (same or newer)."
note "To stop it any time: delete the CWS_REFRESH_TOKEN secret on GitHub."
