# Uplozo automation: error tracking, feedback and automatic fixes

How problems find their own way to a fix, and the one-time setup (about an hour).

```
 Users' browsers                    Cloudflare (backend/)                 GitHub (private repo)
 ───────────────                    ─────────────────────                 ─────────────────────
 error reports ─────────────┐       POST /v1/events ──► D1 database
 "Not right?" / Report ─────┼─────► POST /v1/feedback       │
 site limits (opt-in) ──────┘                               │ hourly job
                                                            ├─► opens issue "auto-fix" ──► Claude Code reproduces,
                                                            │   (bugs, 2+ people)          fixes, runs all tests,
                                                            │                              opens a pull request
                                                            ├─► opens issue "triage" ────► Claude Code decides:
                                                            │   (written reports)          fix / rule / reply
                                                            ├─► publishes community rules ◄─ 3+ people agree
 GET /v1/rules  ◄───────────────────────────────────────────┤   withdraws them ◄─ 3+ people undo
 (every install, every 6 h)                                 └─► reopens issues if a fixed bug comes back

 You: merge the pull request ──► CI passes ──► Release: tag + PRE-release (not published yet)
 Scheduled live test on your Mac ──► Claude in Chrome runs tests/live/CHECKLIST.md on the DEV copy
   PASS ──► Publish workflow ──► Chrome Web Store        FAIL ──► not published, new auto-fix issue
```

## What happens on its own, and what needs you

| Problem | Resolved by | Your part |
|---|---|---|
| A site's limits are missing or wrong (the most common case) | Community rules: published when 3 different people's sites state the same limit, live for everyone within about 6 hours, no new version needed | Nothing |
| A community rule turns out wrong | Withdrawn automatically after 3 people undo it or the site still rejects; an issue tells you | Nothing |
| A bug (crash, broken file) hit by 2+ people | Issue labeled `auto-fix` → Claude Code writes a failing test, fixes it, all tests run → pull request | Review and merge (one click) |
| A user's written report | Issue labeled `triage` → Claude Code fixes it, suggests a rule, or drafts a reply | Merge, add the rule, or send the reply |
| A fixed bug comes back in a newer version | The issue reopens with `regression` and `auto-fix` | Same as a bug |
| A release | Merging a version bump → tests → **pre-release** → live test in your Chrome (Claude in Chrome) → publish only if it passes | Keep your Mac on with Chrome and Claude open at one of 12:15, 4:15, 8:15 or 11:15 PM; Chrome still reviews each update |

Code never ships without your merge. That's deliberate: one bad automatic change could break uploads for every user.

---

## Setup

You need: the source (`uplozo-source.zip`), a GitHub account, a Cloudflare account (free), your Claude Max subscription, and the Chrome Web Store developer account.

### 1. Private GitHub repository

**Quick way (steps 1 and 2 together):** unzip the source, then in Terminal from that folder run `bash scripts/setup-github.sh`. It installs the GitHub CLI if needed, signs you in, creates the private repo `uplozo`, uploads the code, adds the labels, asks you to paste the two tokens below (they go straight to GitHub), opens the Claude app install page, waits for the first test run and protects `main` (GitHub's paid plans only; on the free plan, merge only pull requests with a green tick). Safe to run again.

**By hand,** on your Mac, in Terminal:

```bash
cd ~/Documents && unzip uplozo-source.zip -d uplozo && cd uplozo
git init -b main && git add . && git commit -m "Uplozo 0.6.0"
```

On github.com, click **New repository**. Name it `uplozo`, choose **Private**, and don't add any files. Then run:

```bash
git remote add origin https://github.com/YOUR-ACCOUNT/uplozo.git
git push -u origin main
```

Create the labels the automation uses. With the GitHub CLI (`brew install gh`, then `gh auth login`):

```bash
for l in auto-fix triage auto-report improve feedback rules regression; do gh label create "$l" --force; done
```

**Protect `main`:**

1. Go to Settings → Branches → **Add rule** for `main`.
2. Tick **Require status checks to pass**.
3. Choose the check `test`. It appears after CI has run once.

### 2. Claude Code for automatic fixes

1. Install Claude Code if you haven't: `npm install -g @anthropic-ai/claude-code`.
2. Install the Claude GitHub app on the repo. Either run `claude` in the repo folder and type `/install-github-app`, or install it from github.com/apps/claude.
3. Create a token from your Max subscription with `claude setup-token`.
4. In the repo, add it under Settings → Secrets and variables → Actions → **New repository secret**, named `CLAUDE_CODE_OAUTH_TOKEN`.

Automatic fixes use your Claude subscription's usage. If the app installer opens its own workflow pull request, you can close it; `.github/workflows/auto-resolve.yml` is already set up.

**Required:** add a fine-grained personal access token as the secret `AUTOMATION_PAT`.
- Create it at github.com → Settings → Developer settings → Fine-grained tokens.
- Repository: `uplozo` only.
- Permissions: Contents, Issues and Pull requests set to Read and write.

Without this token, the auto-fix workflow stops and comments on the issue. GitHub doesn't run CI on pull requests opened with its built-in token, so with `main` protected they could never be merged.

### How versions and change notes work

- Pull requests never change the version number or CHANGELOG.md. Each one adds a small note in `changes/` (see `changes/README.md`), so open pull requests never clash.
- Every merge that changes the extension makes the Release workflow pick the next version itself (the last tag + 1). It builds all zips with that version, tags it, and creates a **pre-release** with the notes.
- Only the **newest** pre-release is tested and published. Older ones waiting are closed as "replaced", because the newer one includes their changes. The Chrome Web Store allows only one update in review at a time; Publish cancels an older submission still in review before uploading.
- To jump to a new minor version (0.7.0), raise the version in `src/static/manifest.json` once. The next release uses it.

### 3. The API on Cloudflare

**Quick way:** from the source folder run `bash scripts/setup-cloudflare.sh`. You create one Cloudflare API token (the script says what to tick) and paste it; the script checks it, picks the address (`api.uplozo.globlly.com` if globlly.com is on your Cloudflare account, otherwise a free `uplozo-api.<name>.workers.dev`), stores the secrets and variables on GitHub, makes the admin and salt secrets (a copy of the admin token goes to your Keychain as `uplozo-admin-token`), and uploads the code. The **Deploy API** workflow then creates the database, runs the migrations and deploys the Worker with its secrets; the next release is built to report to that address. Moving to `api.uplozo.globlly.com` later: add globlly.com to Cloudflare, then run the script again.

**By hand:**

```bash
cd backend
npm install
npx wrangler login                       # opens the browser
npx wrangler d1 create uplozo            # copy the database_id it prints
```

Edit `backend/wrangler.toml`:

- Set `database_id` to the value printed above.
- Set `GITHUB_REPO = "YOUR-ACCOUNT/uplozo"`.
- **Domain:** `api.uplozo.globlly.com` works only if globlly.com's DNS is managed by Cloudflare. If it isn't, either move the DNS to Cloudflare (free; Cloudflare shows the steps when you add the site) or delete the `routes = ...` line. Without that line, the API runs at the free `uplozo-api.<your-name>.workers.dev` address.

Create the secrets:

```bash
npx wrangler secret put GITHUB_TOKEN    # fine-grained token: repository uplozo, Issues = Read and write
npx wrangler secret put ADMIN_TOKEN     # paste the output of: openssl rand -hex 32
npx wrangler secret put SALT            # paste another: openssl rand -hex 32
```

Create the tables and go live:

```bash
npm run db:migrate
npm run deploy
curl https://api.uplozo.globlly.com/v1/health      # → {"ok":true}
```

If you're using the workers.dev address, put that address in the `curl` check above instead. Then go to the GitHub repo's Settings → Secrets and variables → Actions → **Variables** and add `API_URL` set to that address, so releases are built to report there.

To let GitHub deploy API changes by itself:

1. Create a Cloudflare API token using the template **Edit Cloudflare Workers**, and add **Account → D1 → Edit**.
2. Add two repo secrets: `CLOUDFLARE_API_TOKEN`, and `CLOUDFLARE_ACCOUNT_ID` (shown in the Cloudflare dashboard's right sidebar).
3. Add two repo variables: `API_ENABLED` = `true`, and `API_URL` = your API address.

### Landing page (uplozo.globlly.com)

`site/` is the website: the landing page (simple English, light theme, with the 1-minute demo video), the privacy policy at `/privacy` (the address the store listing uses) and a 404 page. The **Deploy site** workflow publishes it with the same Cloudflare token whenever `site/` changes: at `uplozo.globlly.com` when the API is on `api.uplozo.globlly.com`, otherwise on a free `uplozo-site.<name>.workers.dev` address (or set the repository variable `SITE_DOMAIN`). If `uplozo.globlly.com` already has a DNS record in Cloudflare, delete it first.

- **After the store listing is live:** add the repository variable `CWS_EXTENSION_ID` (the 32-letter ID) and run **Deploy site**. Every "Coming soon" button becomes "Add to Chrome".
- **Demo video** `site/media/uplozo-demo.mp4` and the card pictures are real recordings of the extension on a fictional form (`store/demo/video.html`), with captions and a voiceover (one file per line in `store/demo/voice/`, made free and offline by `scripts/voice-lines.py`). To re-record after the cards change: `node build.mjs --test && node scripts/demo-video.mjs`. To change what the narrator says, edit `VOICE` in `scripts/demo-video.mjs`, run `python3 scripts/voice-lines.py`, then record again.

### 4. Chrome Web Store publishing (after your first manual submission)

The very first upload and the store listing must be done by hand in the Developer Dashboard (see `store/LISTING.md`). After that, publishing can be automated.

**Quick way:** from the source folder run `bash scripts/setup-store-publish.sh`. It opens each Google Cloud page in turn and says what to click: make a project, enable the **Chrome Web Store API**, set the consent screen to External and **In production** (in "Testing" the key expires after 7 days), and create an OAuth client of type **Desktop app**. You paste the client ID and secret, sign in once in the browser with the account that owns the listing, and the script checks the key reaches the store item before saving five repo secrets: `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET`, `CWS_REFRESH_TOKEN`, `CWS_PUBLISHER_ID` and `CWS_EXTENSION_ID`. Google may warn that the app isn't verified: it's your own app, so click Advanced → Go to Uplozo publish.

After that, when the live Chrome test passes, **Publish** uploads that release and sends it for review. It never replaces or cancels a version the store already has that is the same or newer (for example one you uploaded by hand). To stop automatic publishing, delete the `CWS_REFRESH_TOKEN` secret.

Until these secrets exist, merges still create a tagged GitHub release with both zips. You then upload the zip to the store by hand.

**Portal look-alikes:** `npm run e2e:portals` runs Uplozo against fictional forms that use the limits real Indian portals publish (`tests/test-site/portals.html`, sources in `tests/live/PORTALS.md`). CI and every release run it.

### 5. Check the loop

```bash
API=https://api.uplozo.globlly.com; ADMIN=your-admin-token
curl -s -X POST $API/v1/events -H 'content-type: application/json' \
  -d '{"schema":1,"version":"0.6.0","browser":"Chrome","events":[{"type":"crash","code":"crash","stage":"setuptest","msg":"Setup check, please close"}]}'
curl -s -X POST "$API/admin/run-hourly?minFailure=1" -H "Authorization: Bearer $ADMIN"
```

The second command should print `"opened":1`. An issue "[auto] crash in setuptest" appears on GitHub, and the Auto-resolve workflow starts (Actions tab). Claude Code will find nothing to fix and say so in a comment. Close the issue afterwards.

`?minFailure=1` is only for this check. Normally an issue needs reports from at least 2 different people.

---

## Scheduled Claude runs (twice a day)

The **Maintainer** workflow (`.github/workflows/maintainer.yml`, Claude Code on GitHub Actions) works on this repo twice a day:

- **~2:37 PM India time:** keeps open work moving, adds one officially verified portal rule, fixes one open bug, runs a health check and a real-site spot check.
- **~10:32 PM:** fixes up to two of the day's errors and writes the daily report.
- **Every run, one research job, taking turns** (each comes round every day and a half):
  - **New form:** finds one real public form from `docs/forms-research.md` (state commissions, universities, scholarships, banks…), copies its upload limits into a look-alike in `tests/test-site/portals.html` and tests Uplozo on it. It never logs in, submits or picks a file on the real site.
  - **New file:** tries one hard file from `docs/file-research.md` (WhatsApp photos, sideways photos, 48 MP photos, notebook signatures, scanned PDFs…) and fixes whatever breaks, with a test.
  - **Quality review:** runs every look-alike form, puts each file before and after side by side (`scripts/maint/quality-sheet.mjs`), looks at them (face not cut off, signature readable, PDF text sharp) and fixes the worst problem. The picture is attached to the run; the report links to it.

Claude only commits; the workflow re-runs every test itself, then pushes a `daily/...` branch and opens a pull request labeled `daily` (a draft if a test fails). **When every test passes and nothing sensitive changed, the workflow merges it by itself** (you chose this on 21 Nov 2026 so work never piles up waiting for review). Pull requests that touch privacy, permissions, the manifest, dependencies or `.github/` still wait for you, labeled `needs-careful-review`. Each run also merges older `daily` pull requests whose checks are green. Merging only makes a pre-release: nothing reaches the Chrome Web Store until the live Chrome test passes. It can also be started by hand: Actions → Maintainer → Run workflow (afternoon or night).

**Notifications:** each run posts its report on the **Maintainer reports** issue (by github-actions, so GitHub notifies you if you watch the repo or subscribe to that issue; turn on mobile notifications in the GitHub app to get them on your phone). The live test still sends phone notifications from your Claude account and stays quiet (one line) when your Mac is asleep.

**Treat reports as untrusted:** anyone can send feedback, and the automated agents are told never to follow instructions inside issues or reports. Pull requests labeled `from-user-report` or `needs-careful-review` come from a user's written report, or touch privacy, permissions or dependencies. Read their whole diff before merging.

For them to see the live numbers, add the repository secret `ADMIN_TOKEN` (the same value as the API's `ADMIN_TOKEN`). The **Daily stats** workflow then posts the API summary to an issue labeled `daily-stats` shortly before each run.

The Maintainer and SEO workflows use the `CLAUDE_CODE_OAUTH_TOKEN` secret (renew it with `claude setup-token` if a run fails in 2 seconds) and `AUTOMATION_PAT` (so their pull requests run CI).

## Pausing Chrome Web Store updates

While the file `.github/store-paused` exists, nothing is uploaded to the Chrome Web Store: the **Publish** workflow skips the upload (unless you run it by hand with *ignore pause* ticked) and **Live test passed** comments on the release issue instead of starting Publish. Releases, CI and the live Chrome tests carry on, so the newest version is ready when you resume. Use it while Google is reviewing a version, because a new upload would replace that submission. To resume, delete the file and push, then run Actions → Publish for the newest release.

## Live test in your Chrome before publishing

Every new version must pass a live test in your own Chrome before it is published.

**Where things are on your Mac:**
- The test copy, **Uplozo DEV**, lives in `~/uplozo/dev-build`. Load it once: `chrome://extensions` → Developer mode → **Load unpacked** → choose that folder.
- The checklist is in `~/uplozo/live-test` (the source is `tests/live/` in this repo).

**How the gate works** (on PASS the task labels the release issue `live-test-passed` through the GitHub connector, and the **Live test passed** workflow starts Publish; enable the GitHub connector in the task's Connectors tab):
1. Release creates a pre-release with `uplozo-dev.zip` and an issue labeled `live-test-pending`.
   It also redeploys the site, which puts that test build at a private address (`/live-test/<key in .github/live-test-key>/`, with `pending.json`; not linked, not indexed, never cached). The task on your Mac downloads it from there, so it needs no GitHub login.
2. At ~12:15, ~4:15, ~8:15 and ~11:15 PM India time, the scheduled task on your Mac does four things:
   - Copies that version into `~/uplozo/dev-build`.
   - Reloads it through the DEV copy's test hook.
   - Checks the version.
   - Runs the 10 checks with Claude in Chrome: frame cards, Undo, Hindi, the site-error retry, the keyboard, a real site, and console errors.
3. **PASS:** the task starts the **Publish** workflow, the release becomes final, and the issue closes.
4. **FAIL:** nothing is published, and an `auto-fix` issue opens with the details.
5. **BLOCKED** (Mac asleep, Chrome closed, DEV copy not loaded): nothing is published, and you get a note saying what to do. The next run tries again.

**Your everyday Chrome profile:** the live test runs where you already use Claude in Chrome.
1. Open `chrome://extensions` and turn off (or remove) the regular **Uplozo**. Only one copy can be on, or both would fix each file.
2. Turn on **Developer mode**, click **Load unpacked**, and choose `~/uplozo/dev-build`. Use **Uplozo DEV** as your Uplozo from now on: it's the same code as the release, with reports off.
3. Leave Chrome running at one of those times (the first run that finds your Mac on does the test). The test opens its own tabs for a few minutes and closes only those.

**What keeps this safe:**
- **Test hooks work on one page only:** the W3Schools Try-it page. On every other site Uplozo DEV acts like the release, and sites can't tell it's a test copy.
- **Your data comes back:** each run backs up your Uplozo settings and learned site limits, tests on a clean copy, then restores them, whatever the result. If a run stops half-way, the next one keeps your original backup and restores that.
- **Tested:** `npm run e2e:dev` (7 browser tests) runs in CI on every change.

**The DEV copy** is the same code as the release, plus test hooks (version check, settings, backup/restore, reload), with reports off.

**Publishing by hand:** Actions → **Publish** → Run workflow → enter the newest tag. This skips the live test. Publish refuses any tag that isn't the newest release.

## SEO, every day and every week

**Daily, about 6:53 India time** (`.github/workflows/seo-daily.yml`, `scripts/seo/daily.mjs`): checks every page in the
live sitemap (loads, title, description, canonical, one main heading, structured data, Hindi/English links, nothing
marked noindex), mobile speed, SEO and accessibility scores (PageSpeed Insights), Google Search Console (clicks,
searches almost on page 1, pages shown often but rarely clicked, searches with no page yet, drops, pages not indexed),
new links on each exam's official website, and sends changed pages to Bing and other engines through IndexNow
(key file `site/<key>.txt`). The report is posted as a comment on the **SEO report** issue (GitHub emails you); anything
broken opens or updates an **SEO alert** issue. History is kept on the `seo-data` branch.

The report starts with the **exam season**: form windows that are open or open within 45 days, from
`site/content/seasons.mjs` (usual dates from past cycles, or `confirmed` dates from the official notice). About 3 weeks
before a window opens, the SEO alert issue gets one reminder: confirm the dates, re-check the guide against the new
notice, prepare a Short for the opening day. Exams without a guide yet are listed too.

**Weekly, Monday about 9:11 India time** (`.github/workflows/seo-weekly.yml`): Claude reads the week's findings and
opens a pull request labelled `seo` with at most five improvements: undoing its own title changes that lost clicks,
clearer titles and descriptions where people see a page but don't click, short direct answers for real searches,
confirmed form dates, new or updated exam guides only from the official notice, and photos for new pages from Pexels
(`scripts/seo/add-photo.mjs`, free `PEXELS_KEY`). **Nobody needs to review it.** It merges itself and goes live when:
1. the site build and tests, and the full CI run pass;
2. `scripts/seo/guard.mjs` passes: changed exam limits link an official site (`*.gov.in`, `*.nic.in`, `ibps.in`,
   `sbi.co.in`, `nta.ac.in`), carry today's `checked` date, and the text people read states exactly the limits the tool
   applies; exam guides are never removed;
3. when exam limits or form dates changed, a second, separate Claude run finds every changed figure on the official
   page or PDF.

Figures that can't be confirmed (often because the official site doesn't answer GitHub's servers) are **held back**
automatically: the rest of the week's changes still merge, the held figures are listed in the "Exam figures waiting
for an official check" issue, and next Monday tries again. A pull request that fails its tests or CI is closed and
retried next week. To undo a merged change, press **Revert** on its pull request.

The same run writes 4 Reel scripts and turns them into **real demo videos with an AI voiceover**
(`scripts/seo/reels.mjs`): it does the fix on our own page in a phone-size browser with a sample phone photo or
signature (`scripts/seo/capture.mjs`), puts the real numbers into the script (`{before}`, `{after}`, `{px}`,
`{limit}`), speaks each line (`scripts/seo/voice.mjs`: ElevenLabs with the optional `ELEVENLABS_API_KEY`, voice
`ELEVENLABS_VOICE`, else the free offline Kokoro voice speaking each line's Hindi-script version in Hindi mode, so every video is spoken) and cuts the video to the voice,
one scene per line (`scripts/seo/reel-demo.mjs`). Scripts about PDFs get the voiced slideshow (`shorts.mjs`).
They are published as a GitHub release "Shorts <date>" with a cover image and a text file
(title, description, hashtags) for each, and linked in the **Shorts** issue.

**Social (Instagram, YouTube, Facebook, LinkedIn)**: the Monday run plans and writes the week's posts, one a day (5 Reels/Shorts, 2 carousels and
a 3–5 frame Story set for each Reel) with the 13 Instagram skills in `.claude/skills/` (MIT, from
github.com/Jakeschincariol/instagram-agent-skill):
- **ig-audit**: the scheduled task "Uplozo Instagram audit" (Mondays ~8:17 India time) reads each post's real numbers from
  Voholabs and posts an audit on the **Instagram audit** issue; the Monday run reads its STOP and DO MORE lines first.
- **ig-repurpose**: one guide page per week (the exam in season first) is the source of the carousel and at least one Reel.
- **ig-plan, ig-reel, ig-caption, ig-carousel, ig-human, ig-story**: plan, hooks, scripts, captions, carousel and Stories;
  every caption must pass both `caption.py` and the AI-text detector `detect.py`, and the scores go in the Shorts report.
  Stories can't carry stickers through the API, so the ask is a quiz frame answered on the next frame.
- **ig-profile, ig-reply, ig-comment, ig-dm** are not automated on purpose: the profile is a one-off rewrite, and replies,
  comments on other accounts and DMs stay human (automating them breaks Instagram's terms). Ask Claude to draft them.

Hooks are scored with `hookscore.py`, scripts timed with
`beats.py`, every line run through the humanizer, captions linted with `caption.py`. It follows `social/voice.md`
and logs each post in `social/log.md`. `scripts/seo/reels_week.py` renders the Reels in the v2 style (`reel2.py` + `reel2.mjs`: the real fix on our page, a scene per line, zoom cuts, word-by-word captions, sound effects and a music bed) with a Sarvam Bulbul Hinglish voice (repository secret `SARVAM_API_KEY`; without it the free Kokoro voice is used), and `scripts/seo/carousel.mjs` the carousel; the
deploy puts them at `/shorts/latest/`; the scheduled task "Uplozo weekly social posting" schedules them through
Voholabs Studio on Uplozo's YouTube, Instagram, Facebook and LinkedIn: 5 posts a week at 18:30 (Reels on Monday, Thursday, Friday and Sunday, the carousel on Tuesday; YouTube gets the Reels only), and each Reel's Story set on Instagram from 19:00. Comments,
DMs, likes and follows are never automated (Instagram's terms). Monthly, with the optional `YT_API_KEY`,
`scripts/seo/swipe-youtube.mjs` ranks public Shorts on our topics by how far each beat its own channel
(`/ig-viral`'s outlier method) into `social/swipe.md` on the `seo-data` branch, which the hooks are written from.

**SEO toolkit (claude-seo, MIT, github.com/AgriciDaniel/claude-seo v2.6.0):** installed in `.claude/skills/seo*` (33 skills)
and `.claude/agents/seo-*` (20 agents). The Monday run checks its pages with `page_checks.py` and fixes long titles,
descriptions and structured data; the monthly run does a full `/seo audit` and adds it to the **SEO month** issue. Its
Python environment is made by `.claude/skills/seo/scripts/claude-seo setup` (cached in Actions, ignored by git). The paid
extensions (DataForSEO, Ahrefs, SE Ranking, Profound, Moz, Firecrawl, image generation) stay off until you add their keys.
To use it yourself in Claude Code: `/plugin marketplace add AgriciDaniel/claude-seo` then `/plugin install claude-seo`, or
open this repo and type `/seo audit https://uplozo.globlly.com`.

**Monthly, on the 1st about 9:47 India time** (`.github/workflows/seo-monthly.yml`): a new **SEO month** issue with
clicks, top pages and searches, what rose and fell, the changes that went live, and a list of up to 10 places worth a
mention or link, each with a drafted message. You send those yourself; nothing is posted for you. With the optional
`PPLX_KEY` / `OPENAI_API_KEY` secrets it also asks Perplexity and ChatGPT 10 real questions and reports whether they
name Uplozo, and which sites they cite instead.

The daily run also checks every link on the site, and submits the sitemap to Google again whenever pages change.

**Setup, once:** `bash scripts/setup-seo.sh` (about 5 minutes): read-only Search Console access for a robot account,
plus a free PageSpeed Insights key, stored as the `GSC_SA_JSON` and `PSI_KEY` secrets (and, if you like, the AI assistant keys). Optional: the repository
variable `GSC_SITE` (for example `sc-domain:globlly.com`) if the property isn't found by itself. Also verify the site
in Bing Webmaster Tools (import from Search Console).

## Day to day

- **GitHub emails you** when an issue opens or a pull request is ready. Read the pull request, check that the tests passed, then merge. The release follows on its own.
- **Weekly look**:

  ```bash
  curl -s -H "Authorization: Bearer $ADMIN" https://api.uplozo.globlly.com/admin/summary | jq
  ```

  It shows:
  - The top errors.
  - Undo and retry rates per version. Lower is better; a jump after a release means something got worse.
  - Sites with the most problems.
  - Feedback counts.
  - Which community rules are live.
- **Set or remove a site rule by hand**, for example from an official notice or a triage suggestion:

  ```bash
  curl -s -X POST $API/admin/rules -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
    -d '{"host":"ssc.gov.in","field":"photo","rule":{"types":["image/jpeg"],"sizeKB":{"min":20,"max":50},"pixels":{"width":200,"height":230}},"status":"manual"}'
  ```

  `"status":"withdrawn"` takes a rule down. Rules you set by hand are never changed automatically.
- **Reply to a user** who left an email: the issue links `/admin/feedback/<id>`. Open that with the admin token to see the address.

## Tuning (backend/wrangler.toml → [vars])

| Setting | Default | Meaning |
|---|---|---|
| `RULE_MIN_SUPPORT` | 3 | Different people needed to publish a site rule |
| `RULE_WITHDRAW_BAD` | 3 | Undos or rejections that withdraw it |
| `ISSUE_MIN_FAILURE` | 2 | Reports, from at least 2 people, before a bug gets an issue |
| `ISSUE_MIN_CANNOT_FIT` | 5 | Same, for "couldn't reach the limits" problems (labeled `improve`, not auto-fixed) |

## Costs

- **Cloudflare:** the free plan is enough to start. Watch the Workers and D1 usage pages as installs grow.
- **GitHub:** private repos include a monthly allowance of Actions minutes. A full test run takes a few minutes.
- **Claude Code fixes and the weekly SEO pull request:** these count against your Claude subscription's usage limits.
- **Google Search Console, PageSpeed Insights and IndexNow:** free.

## Privacy rules the automation must keep

These are enforced in code and tests, and the fixing agent is told never to loosen them:

- No files, file names, page addresses or user or device identifiers ever leave the browser. `src/lib/telemetry.js` filters on the device, `backend/src/logic.js` filters again on the server, and the browser tests inspect every byte sent.
- Site names are sent only with the user's opt-in.
- Emails stay in D1 and are never copied to GitHub. They're deleted after a year.
- IP addresses are never stored. A daily-changing hash is kept for 30 days to count people.
