#!/usr/bin/env bash
# One-time GitHub setup for Uplozo (AUTOMATION.md, steps 1 and 2), run on your Mac from the unzipped source:
#   bash scripts/setup-github.sh
# It creates the private repo "uplozo" on your account, uploads the code, adds the labels the automation uses,
# asks you to paste the two tokens (they go straight to GitHub, nothing is saved on disk), installs the Claude
# GitHub app, waits for the first test run and protects main. Safe to run again: finished steps are skipped.
set -euo pipefail
cd "$(dirname "$0")/.."

b() { printf '\n\033[1m%s\033[0m\n' "$*"; }
ok() { printf '  \033[32m✓\033[0m %s\n' "$*"; }
note() { printf '  %s\n' "$*"; }
pause() { read -r -p "  Press Return when done… " _ </dev/tty; }

[ -f src/static/manifest.json ] && [ -d .github/workflows ] || { echo "Run this from the unzipped Uplozo source folder."; exit 1; }

b "1/7  Tools"
if ! xcode-select -p >/dev/null 2>&1 || ! command -v git >/dev/null 2>&1; then
  note "Installing Apple's command line tools (includes git). Click Install in the window that opens."
  xcode-select --install 2>/dev/null || true
  note "When it finishes, run this script again."; exit 1
fi
ok "git $(git --version | awk '{print $3}')"
G=$(ls -d "$HOME"/.local/gh_*/bin 2>/dev/null | tail -1 || true)
command -v gh >/dev/null 2>&1 || { [ -n "$G" ] && export PATH="$G:$PATH"; } || true
if ! command -v gh >/dev/null 2>&1; then
  if command -v brew >/dev/null 2>&1; then note "Installing the GitHub CLI…"; brew install gh
  else
    # No Homebrew: put GitHub's own macOS build in ~/.local (no admin password needed).
    note "Downloading the GitHub CLI from github.com/cli/cli…"
    A=$([ "$(uname -m)" = arm64 ] && echo arm64 || echo amd64)
    U=$(curl -fsS https://api.github.com/repos/cli/cli/releases/latest | grep -oE "https://[^\"]*macOS_(universal|$A)\.zip" | head -1 || true)
    if [ -z "$U" ] || ! curl -fsSL "$U" -o /tmp/uplozo-gh.zip; then
      note "Couldn't download it. Install it from https://cli.github.com, then run this script again."
      open "https://cli.github.com" 2>/dev/null || true; exit 1
    fi
    mkdir -p "$HOME/.local" && unzip -oq /tmp/uplozo-gh.zip -d "$HOME/.local" && rm -f /tmp/uplozo-gh.zip
  fi
fi
G=$(ls -d "$HOME"/.local/gh_*/bin 2>/dev/null | tail -1 || true)
command -v gh >/dev/null 2>&1 || { [ -n "$G" ] && export PATH="$G:$PATH"; } || true
ok "GitHub CLI $(gh --version | head -1 | awk '{print $3}')"

b "2/7  Sign in to GitHub"
if ! gh auth status --hostname github.com >/dev/null 2>&1; then
  note "A one-time code appears below. Press Return, paste it in the browser page, and approve."
  gh auth login --hostname github.com --git-protocol https --web --scopes "repo,workflow"
fi
# Uploading .github/workflows needs the "workflow" permission on the sign-in.
if ! gh auth status --hostname github.com 2>&1 | grep -q "'workflow'\|workflow"; then
  note "Adding permission to upload GitHub workflow files (approve in the browser)…"
  gh auth refresh --hostname github.com --scopes workflow
fi
gh auth setup-git >/dev/null 2>&1 || true
OWNER=$(gh api user -q .login)
REPO="$OWNER/uplozo"
ok "Signed in as $OWNER"

b "3/7  Code"
[ -d .git ] || git init -q -b main
git config user.name >/dev/null || git config user.name "$OWNER"
git config user.email >/dev/null || git config user.email "$(gh api user -q .id)+$OWNER@users.noreply.github.com"
git add -A
if ! git diff --cached --quiet; then
  if git rev-parse -q --verify HEAD >/dev/null; then git commit -qm "Update"; else git commit -qm "Uplozo 0.6.0"; fi
fi
ok "$(git ls-files | wc -l | tr -d ' ') files committed"

b "4/7  Private repo $REPO"
if gh repo view "$REPO" >/dev/null 2>&1; then
  ok "Already exists"
  git remote get-url origin >/dev/null 2>&1 || git remote add origin "https://github.com/$REPO.git"
  if ! git push -q -u origin main 2>/dev/null; then
    note "GitHub already has different code in $REPO, so nothing was overwritten."
    note "If that repo is empty or a test, delete it on github.com (Settings → Delete), then run this again."; exit 1
  fi
else
  gh repo create "$REPO" --private --source . --remote origin --push \
    --description "Uplozo: fixes files to meet upload limits, on the device" >/dev/null
  ok "Created and uploaded"
fi
gh repo edit "$REPO" --enable-auto-merge=false --delete-branch-on-merge >/dev/null 2>&1 || true

b "5/7  Labels"
for l in auto-fix triage auto-report improve feedback rules regression daily daily-stats \
         live-test-pending live-test-failed from-user-report needs-careful-review; do
  gh label create "$l" --repo "$REPO" --force >/dev/null
done
ok "13 labels"

b "6/7  Secrets and the Claude app"
HAVE=$(gh secret list --repo "$REPO" --json name -q '.[].name' 2>/dev/null || true)

if grep -qx CLAUDE_CODE_OAUTH_TOKEN <<<"$HAVE"; then ok "CLAUDE_CODE_OAUTH_TOKEN already set"
else
  note "CLAUDE_CODE_OAUTH_TOKEN lets GitHub run Claude Code on your Claude subscription."
  if command -v claude >/dev/null 2>&1; then
    note "Running 'claude setup-token': approve in the browser, then copy the token it prints (starts with sk-ant-oat)."
    claude setup-token </dev/tty || true
  else
    note "Claude Code isn't installed. In a NEW Terminal window run:"
    note "    npm install -g @anthropic-ai/claude-code && claude setup-token"
    note "(no npm? install Node.js from https://nodejs.org first). Approve in the browser and copy the token."
  fi
  note "Paste the token below and press Return (it won't show):"
  gh secret set CLAUDE_CODE_OAUTH_TOKEN --repo "$REPO" </dev/tty
  ok "CLAUDE_CODE_OAUTH_TOKEN set"
fi

if grep -qx AUTOMATION_PAT <<<"$HAVE"; then ok "AUTOMATION_PAT already set"
else
  note "AUTOMATION_PAT lets automatic fixes open pull requests that run the tests."
  note "Opening GitHub's token page. Fill it in like this:"
  note "  • Token name: uplozo-automation   • Expiration: 1 year (GitHub will email before it ends)"
  note "  • Repository access: Only select repositories → uplozo"
  note "  • Permissions → Repository: Contents, Issues, Pull requests = Read and write"
  note "  • Click Generate token and copy it (starts with github_pat_)."
  open "https://github.com/settings/personal-access-tokens/new?name=uplozo-automation&description=Uplozo+auto-fix+pull+requests&expires_in=366&contents=write&issues=write&pull_requests=write" 2>/dev/null || true
  note "Paste the token below and press Return (it won't show):"
  gh secret set AUTOMATION_PAT --repo "$REPO" </dev/tty
  ok "AUTOMATION_PAT set"
fi

note "Now install the Claude GitHub app on the repo (this also lets your scheduled Claude runs read it)."
note "On the page that opens: Only select repositories → uplozo → Install (or Save)."
open "https://github.com/apps/claude/installations/new" 2>/dev/null || true
pause
ok "Claude app (check: github.com/$REPO/settings/installations)"

b "7/7  First test run and protecting main"
note "Waiting for GitHub to start the tests (CI)…"
RUN=""
for _ in $(seq 1 30); do
  RUN=$(gh run list --repo "$REPO" --workflow ci.yml --branch main -L 1 --json databaseId -q '.[0].databaseId' 2>/dev/null || true)
  [ -n "$RUN" ] && break; sleep 5
done
if [ -z "$RUN" ]; then
  note "CI hasn't started yet. Check github.com/$REPO/actions later; everything else is done."
else
  note "Tests running (about 10–15 minutes). You can leave this window open, or press Ctrl+C: setup is already done."
  if gh run watch "$RUN" --repo "$REPO" --exit-status --interval 30 >/dev/null 2>&1; then ok "All tests passed on GitHub"
  else note "Tests didn't pass on GitHub: open github.com/$REPO/actions/runs/$RUN and send me the failing step."; fi
fi
if gh api -X PUT "repos/$REPO/branches/main/protection" --input - >/dev/null 2>&1 <<'JSON'
{"required_status_checks":{"strict":false,"contexts":["test"]},"enforce_admins":false,"required_pull_request_reviews":null,"restrictions":null}
JSON
then ok "main is protected: pull requests merge only after the tests pass"
else
  note "GitHub's free plan can't protect main on a private repo. Everything still works:"
  note "just merge a pull request only when its checks show a green tick."
fi

b "Done"
note "Repo:     https://github.com/$REPO"
note "Actions:  https://github.com/$REPO/actions"
note "The first release (v0.6.0) is being prepared as a pre-release. The 4:15 PM / 11:15 PM live test in your"
note "Chrome tests it; after it passes, the release page says to upload uplozo-extension.zip to the store by hand"
note "(the first submission is always manual). Next: the Cloudflare API (AUTOMATION.md step 3)."
