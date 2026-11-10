# Uplozo social

State for the weekly Shorts / Reels and carousel, written by the SEO weekly run (`.github/workflows/seo-weekly.yml`)
with the Instagram skills in `.claude/skills/` (MIT, see `LICENSE-instagram-agent-skill` there). Those skills say
`~/.claude/instagram/<file>`; in this project the same files live here:

- `voice.md`: how Uplozo talks on screen and in captions. The skills read it before writing anything.
- `log.md`: one line per published Reel or carousel (date, type, hook formula, first line). Stops repeats and gives
  `/ig-audit` a history.
- `plan.md`: this week's plan (`/ig-plan`), rewritten every Monday.
- Swipe file (`/ig-viral`, monthly): `social/swipe.md` on the `seo-data` branch, from public YouTube Shorts data.

Posting is done by the scheduled task "Uplozo weekly Shorts posting" through Voholabs Studio (official platform
connections). Comments, DMs, follows and likes are never automated: that breaks Instagram's terms.
