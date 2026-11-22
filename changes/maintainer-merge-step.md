# Maintainer: the "merge older green pull requests" step no longer fails the run

- Run #24 (22 Nov, night) did all its work (PR #35 made, tested and merged, report posted) but ended red: the clean-up step asked GitHub for a pull request's check results with AUTOMATION_PAT, which has no permission for checks ("Resource not accessible by personal access token").
- That step now reads pull requests and their checks with the run's own token (which has checks and statuses read) and uses the PAT only to merge. It skips pull requests that are already merged, and a read problem is a warning, never a failed run.
