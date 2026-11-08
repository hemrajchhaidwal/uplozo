# Real portals

The limits in `tests/test-site/portals.html` come from the 2026 notices as reported by:

| Portal | Field | Limit | Source |
| --- | --- | --- | --- |
| UPSC | Photo | JPG, 20–200 KB | https://blog.visionias.in/blog/english/upsc-new-photo-signature-rules-2026-dos-and-donts |
| UPSC | Signature (three, stacked) | JPG, 20–100 KB | same |
| NEET UG | Passport and postcard photo | JPG, 10–200 KB | https://www.pw.live/news/neet-ug-2026-registration-documents-required-size-format-nta |
| NEET UG | Signature | JPG, 4–30 KB | same |
| NEET UG | Certificates | PDF, 50–300 KB | same |
| IBPS | Photo / signature | JPG 20–50 KB 200x230 / JPG 10–20 KB 140x60 | https://iformat.io/blog/ibps-photo-signature-upload-guide-2026 |
| IBPS | Thumb / declaration | JPG 20–50 KB 240x240 / JPG 50–100 KB 800x400 (IBPS notices) | same, plus the notice |
| SSC | Signature | JPG 10–20 KB, about 4.0 x 2.0 cm (photo is live capture) | https://www.pw.live/ssc/exams/ssc-cgl-photo-and-signature-size-2026 |
| RRB NTPC | Signature | JPG 30–49 KB, at least 140x60 (photo is live capture) | https://www.pw.live/railway/exams/rrb-ntpc-photo-and-signature-size |
| Passport | Photo | JPG 20–100 KB, square, 350–1000 px | https://iformat.io/blog/indian-passport-photo-size-digital-upload-guide-2026 |

Manual checks on the real sites: the "Uplozo real-portal test checklist" doc (never submit a form while testing).
When a real portal rejects a fixed file, add its wording to `portals.html` and a case to `tests/e2e/portals.mjs` first, then fix.
