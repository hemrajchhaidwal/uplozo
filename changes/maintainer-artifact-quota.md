# Maintainer: quality pictures no longer fill the Actions storage

- Since 17 Dec the Maintainer runs did their work (pull requests made, tested and merged, reports posted) but ended red: "Artifact storage quota has been hit". Every run uploaded the whole quality folder (about 37 MB) and kept it 30 days.
- Now only the before/after sheet and its table are uploaded (they already show every pair), kept for 7 days, and a full storage can no longer fail the run.
- A new step deletes quality pictures older than 7 days, so the space frees up by itself (the job may now delete artifacts: actions: write).
