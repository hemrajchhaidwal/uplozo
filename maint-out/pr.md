## What changed
- Built-in limits for IBPS fields (JPEG): photo 20–50 KB (200×230), signature 10–20 KB (140×60), left thumb 20–50 KB (240×240), handwritten declaration 50–100 KB (800×400).
- Source: https://www.ibps.in/wp-content/uploads/CRP-RRBs-XV-notification.pdf (pixel sizes are "preferred" in the notice).
- New `tests/unit/portals.test.mjs` (same generic checks as the SSC PR #20; one copy will conflict, keep either).
- UPSC skipped: official sources conflict (FAQ 300 KB vs newer 200/100 KB; instruction PDF 404). Noted in docs/portal-research.md.

## Tests
Unit 147/147, e2e 55/55, e2e:ask 4/4, backend see report. All five builds OK. Real-site spot check not run.
