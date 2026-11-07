# Automatic Chrome Web Store publishing

- New `scripts/setup-store-publish.sh`: guided one-time setup (Google Cloud project, Chrome Web Store API, consent screen in production, Desktop app OAuth client, one browser sign-in through a 127.0.0.1 listener with PKCE). It checks the key against the store item, then saves the five `CWS_*` repo secrets with `gh`.
- `publish.yml`: stops with a clear message if Google refuses the key, and skips the upload when the store already has the same or a newer version, so a version under review or uploaded by hand is never cancelled or replaced.
- AUTOMATION.md step 4 now points to the script instead of the OAuth Playground steps.
