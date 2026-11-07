#!/usr/bin/env bash
# One-time setup of the Uplozo API on Cloudflare (AUTOMATION.md, step 3), run on your Mac from the source folder
# after scripts/setup-github.sh:   bash scripts/setup-cloudflare.sh
# You create one Cloudflare API token and paste it here; it goes straight to GitHub as a secret. GitHub then creates
# the database and deploys the API itself (Deploy API workflow). Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."

b() { printf '\n\033[1m%s\033[0m\n' "$*"; }
ok() { printf '  \033[32m✓\033[0m %s\n' "$*"; }
note() { printf '  %s\n' "$*"; }
die() { printf '  \033[31m%s\033[0m\n' "$*"; exit 1; }
pause() { read -r -p "  Press Return when done… " _ </dev/tty; }
CF=https://api.cloudflare.com/client/v4
DOMAIN=api.uplozo.globlly.com ZONE=globlly.com
cf() { curl -fsS -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' "$@"; }
py() { ${PY:-/usr/bin/python3} -c "import json,sys; d=json.load(sys.stdin); $1" 2>/dev/null; }

G=$(ls -d "$HOME"/.local/gh_*/bin 2>/dev/null | tail -1 || true)
command -v gh >/dev/null 2>&1 || { [ -n "$G" ] && export PATH="$G:$PATH"; } || true
command -v gh >/dev/null 2>&1 && gh auth status --hostname github.com >/dev/null 2>&1 || die "Run scripts/setup-github.sh first."
REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null) || die "Run this from the uplozo folder that setup-github.sh uploaded."
ok "GitHub repo $REPO"

b "1/5  Cloudflare API token"
note "If you don't have a Cloudflare account yet, sign up (free) on the page that opens, then come back."
note "Create a token: My Profile → API Tokens → Create Token → \"Edit Cloudflare Workers\" → Use template. Then:"
note "  • Permissions → + Add more:  Account | D1 | Edit     and     Zone | DNS | Edit"
note "  • Account Resources: Include → your account"
note "  • Zone Resources: Include → All zones from an account → your account"
note "  • Continue to summary → Create Token → Copy"
open "https://dash.cloudflare.com/profile/api-tokens" 2>/dev/null || true
TOKEN=""
for _ in 1 2 3; do
  printf '  Paste the token and press Return (it won'"'"'t show): '; read -rs TOKEN </dev/tty; echo
  TOKEN=$(printf %s "$TOKEN" | tr -d '[:space:]')
  [ -n "$TOKEN" ] && cf "$CF/user/tokens/verify" 2>/dev/null | py 'sys.exit(0 if d["result"]["status"]=="active" else 1)' && break
  note "Cloudflare didn't accept that token. Copy it again (the whole thing) and paste."; TOKEN=""
done
[ -n "$TOKEN" ] || die "No working token. Run this script again when you have one."
ok "Token works"

b "2/5  Account, domain and address"
ACC=$(cf "$CF/accounts?per_page=5" 2>/dev/null | py 'r=d["result"]; print(r[0]["id"] if r else "")' || true)
[ -n "$ACC" ] || die "The token can't see your account. Check Account Resources = your account."
ok "Account $(cf "$CF/accounts/$ACC" 2>/dev/null | py 'print(d["result"]["name"])' || echo "$ACC")"
ZSTATUS=$(cf "$CF/zones?name=$ZONE" 2>/dev/null | py 'r=d["result"]; print(r[0]["status"] if r else "")' || true)
if [ "$ZSTATUS" = active ]; then
  API_URL="https://$DOMAIN"; API_DOMAIN=$DOMAIN
  ok "$ZONE is on this Cloudflare account: the API will be $API_URL"
else
  [ -n "$ZSTATUS" ] && note "$ZONE is on Cloudflare but not active yet ($ZSTATUS)."
  note "$ZONE's DNS isn't managed by this Cloudflare account, so the API starts on a free workers.dev address."
  note "(You can move it to $DOMAIN later; see AUTOMATION.md.)"
  SUB=$(cf "$CF/accounts/$ACC/workers/subdomain" 2>/dev/null | py 'print((d.get("result") or {}).get("subdomain") or "")' || true)
  if [ -z "$SUB" ]; then
    BASE=$(printf %s "${REPO%%/*}" | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9-' | cut -c1-40)
    for TRY in "$BASE" "$BASE-uplozo" "$BASE-$RANDOM"; do
      SUB=$(cf -X PUT "$CF/accounts/$ACC/workers/subdomain" -d "{\"subdomain\":\"$TRY\"}" 2>/dev/null | py 'print(d["result"]["subdomain"])' || true)
      [ -n "$SUB" ] && break
    done
  fi
  [ -n "$SUB" ] || die "Couldn't set up a workers.dev address. Open Workers & Pages in the Cloudflare dashboard once, then run this again."
  API_URL="https://uplozo-api.$SUB.workers.dev"; API_DOMAIN=""
  ok "API address: $API_URL"
fi

b "3/5  Secrets and settings on GitHub"
HAVE=$(gh secret list --repo "$REPO" --json name -q '.[].name' 2>/dev/null || true)
printf %s "$TOKEN" | gh secret set CLOUDFLARE_API_TOKEN --repo "$REPO" >/dev/null
printf %s "$ACC" | gh secret set CLOUDFLARE_ACCOUNT_ID --repo "$REPO" >/dev/null
unset TOKEN
ok "CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID"
grep -qx AUTOMATION_PAT <<<"$HAVE" || die "AUTOMATION_PAT is missing: run scripts/setup-github.sh first."
if grep -qx SALT <<<"$HAVE"; then ok "SALT kept"
else openssl rand -hex 32 | tr -d '\n' | gh secret set SALT --repo "$REPO" >/dev/null; ok "SALT (random, for hashing IP addresses)"; fi
if grep -qx ADMIN_TOKEN <<<"$HAVE"; then ok "ADMIN_TOKEN kept"
else
  A=$(openssl rand -hex 32)
  printf %s "$A" | gh secret set ADMIN_TOKEN --repo "$REPO" >/dev/null
  security add-generic-password -a uplozo -s uplozo-admin-token -w "$A" -U >/dev/null 2>&1 \
    && ok "ADMIN_TOKEN (copy kept in your Mac's Keychain as \"uplozo-admin-token\")" || ok "ADMIN_TOKEN"
  unset A
fi
gh variable set API_URL --repo "$REPO" --body "$API_URL" >/dev/null
if [ -n "$API_DOMAIN" ]; then gh variable set API_DOMAIN --repo "$REPO" --body "$API_DOMAIN" >/dev/null
else gh variable delete API_DOMAIN --repo "$REPO" >/dev/null 2>&1 || true; fi
gh variable set API_ENABLED --repo "$REPO" --body true >/dev/null
ok "Variables API_ENABLED, API_URL${API_DOMAIN:+, API_DOMAIN}"

b "4/5  Deploy"
OWNER=${REPO%%/*}
git config user.name >/dev/null || git config user.name "$OWNER"
git config user.email >/dev/null || git config user.email "$(gh api user -q .id)+$OWNER@users.noreply.github.com"
git add -A
if ! git diff --cached --quiet; then git commit -qm "Turn on the Uplozo API ($API_URL)"; fi
START=$(date -u +%Y-%m-%dT%H:%M:%SZ)
if [ -n "$(git log origin/main..HEAD --oneline 2>/dev/null)" ]; then
  git push -q origin main; ok "Uploaded the latest code (a new release follows, built to report to $API_URL)"
fi
sleep 8
RUN=$(gh run list --repo "$REPO" --workflow deploy-api.yml -L 1 --json databaseId,createdAt -q ".[] | select(.createdAt >= \"$START\") | .databaseId" || true)
if [ -z "$RUN" ]; then gh workflow run deploy-api.yml --repo "$REPO" >/dev/null; sleep 8
  RUN=$(gh run list --repo "$REPO" --workflow deploy-api.yml -L 1 --json databaseId -q '.[0].databaseId'); fi
note "GitHub is creating the database and deploying (about 2 minutes)…"
if gh run watch "$RUN" --repo "$REPO" --exit-status --interval 15 >/dev/null 2>&1; then ok "Deployed"
else die "The deploy didn't finish. Open https://github.com/$REPO/actions/runs/$RUN and send a screenshot of the red step."; fi

b "5/5  Check"
if curl -fsS -m 15 "$API_URL/v1/health" >/dev/null 2>&1; then ok "$API_URL/v1/health answers"
else note "$API_URL isn't answering yet (a new domain can take a few minutes). Try later: curl $API_URL/v1/health"; fi

b "Done"
note "API:  $API_URL"
note "From now on: error reports and feedback reach GitHub issues within the hour, community rules go live,"
note "and the daily-stats issue gets numbers before each scheduled Claude run."
note "Next: put the privacy policy online at https://uplozo.globlly.com/privacy (AUTOMATION.md)."
