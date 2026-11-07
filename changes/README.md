# Change notes

Every pull request adds one small file here instead of editing CHANGELOG.md or the version number:

- File name: `changes/<branch-or-issue>.md`, for example `changes/issue-42.md`.
- Contents: one to three plain lines saying what changed for users, ending with "(#42)".

The Release workflow picks the next version number by itself (the last tag + 1). It collects the notes added since the last release into the GitHub release, so open pull requests never clash over the version or the changelog.
