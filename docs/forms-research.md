# New forms to research

The Maintainer's "new form" job (every few days) takes the first unchecked item, finds one real public form of that kind
whose upload field shows its limits without logging in (or an official notice that states them), and copies the field's
wording and limits into a fictional look-alike in `tests/test-site/portals.html` with a case in `tests/e2e/portals.mjs`.
It never logs in, never submits, never picks a file on the real site (some sites upload the moment a file is chosen),
and uses no logos or real body names on the look-alike.

## Queue (top = next)

- [ ] State police or teacher recruitment: photo, signature, thumb
  - 2027-01-01, night run: jkbopee.gov.in (fetch: no data in 30 s), recruitment.itbpolice.nic.in, edistrict.delhi.gov.in and rrbcdg.gov.in (curl code 000) all unreachable from the runner. Nothing read, no look-alike added. Stays on top.
  - 2026-12-29, second afternoon run: jkbopee.gov.in/html/ImageGuidelines.htm gave no data in 30 s again; a search found only other bodies' pages and summaries, not an official police or teacher page read in full. Nothing added. Stays on top.
  - 2026-12-29, afternoon run: jkbopee.gov.in, edistrict.delhi.gov.in, recruitment.itbpolice.nic.in and naukri.com give no HTTP answer from the runner (curl code 000); foundit.in gives 403. Nothing read, no look-alike added. Stays on top.
  - 2026-12-27, night run: jkbopee.gov.in/html/ImageGuidelines.htm fetch timed out, recruitment.crpf.gov.in PDF gave HTTP 403 and wbpolice.gov.in timed out. Search summaries only (J&K thumb 10-50 KB, Rajasthan thumb 20-50 KB), not the pages' own wording, so no look-alike added. Stays on top.
  - 2026-12-26, afternoon run: itbpolice, edistrict.delhi, jkbopee, prb.wb and cisfrectt still time out. Took a police-university recruitment form instead (see Done); the item stays open for thumb impression and teacher forms.
  - 2026-12-24, night run: recruitment.itbpolice.nic.in timed out again. Took a different police form instead (see Done: Puducherry IRBn constable); the item stays open for thumb impression and teacher forms.
  - 2026-12-21, night run: recruitment.itbpolice.nic.in fetch timed out again (30 s). Search only gave a summary (ITBP photo 30-100 KB, signature 15-30 KB JPG; not the page's own wording), so no look-alike added. Stays on top.
  - 2026-12-18, night run: recruitment.itbpolice.nic.in fetch timed out (30 s). Also tried the RRB ALP CEN 01/2026 notice (https://www.rrbcdg.gov.in/uploads/2026/01-ALP/012026ALP-CEN.pdf): pdf-text printed nothing; search summary says signature JPG 30-49 KB, min 140x60 px, but that is not the notice's own wording, so no look-alike added. Stays on top.
  - 2026-12-17, afternoon run: recruitment.itbpolice.nic.in, edistrict.delhi.gov.in and www.rrbcdg.gov.in all time out from the runner. Nothing read, no look-alike added. Stays on top.
  - 2026-12-16, night run: recruitment.itbpolice.nic.in fetch timed out again (no answer in 30 s). Nothing read, no look-alike added. Stays on top.
  - 2026-12-15, night run: search lists CISF, ITBP (recruitment.itbpolice.nic.in), WB police and jkbopee.gov.in guideline pages, but fetch timed out for jkbopee and the PDF script timed out connecting to itbpolice.nic.in. Nothing read from an official page, so no look-alike added. Stays on top.
  - 2026-12-12, night run: still blocked (prb.wb.gov.in PDF fetch timed out, pdf-text printed nothing for WB and Odisha police PDFs). Stays on top.
  - 2026-12-04, not retried (night run; official police and teacher recruitment sites have refused the runner on every earlier try). Stays on top.
  - 2026-11-30, still blocked: odishapolice.gov.in, svmcm.wb.gov.in refuse connections (ECONNREFUSED); pdf-text printed nothing for the Odisha and WB police PDFs. Stays on top.
  - 2026-11-29, not tried again: government recruitment sites (rsmssb, esb.mp.gov.in) time out from the runner; the item stays at the top.
- [ ] DigiLocker-style document upload or e-district certificate application: PDF size limits
  - 2026-12-30, night run: General_Faq.pdf fetch gave no data in 30 s again. Search summary only ("file size should not be more than 100 KB, clearly legible"; Kerala e-District differs: 100 KB per page, 10 pages), not the page's own wording, so no look-alike added. Police item also still unreachable (curl code 000 for jkbopee and itbpolice).
  - 2026-12-11, not done: search points to the Delhi e-District FAQ (https://edistrict.delhi.gov.in/Downloads/Instruction/General_Faq.pdf, said to say about 100 KB) but the site times out from the runner, so the wording could not be read. No look-alike added.
- [ ] Job portals with resume upload (PDF/DOCX limits)
- [ ] Railway (RRB/RRC) group D or ALP: signature, SC/ST certificate

## Done

- 2026-12-26 Police university recruitment, forensic lab assistants (Rajasthan): https://www.policeuniversity.ac.in/univ_uploads/sfsl_recruitment/Guidelines%20for%20Document%20upload%20Latest.pdf (official ac.in PDF, read with pdf-text; limits come from the same PDF): signature "between 10kb - 20kb and Dimensions 140 x 60 pixels", documents "All Documents must be in PDF format... Size of the file should not be exceeding 500 KB". Look-alike "Forensic lab assistant application style" in tests/test-site/portals.html, cases lab-sig and lab-doc. Uplozo did not read "should not be exceeding" (with "be") as a maximum; fixed in src/lib/parse-text.js with cases in tests/unit/parse-text.test.mjs.
- 2026-12-24 Police constable application (Puducherry police, IRBn constable form, no login): https://www.py.gov.in/sites/default/files/police20102014recuitirbnpcapp.pdf (official py.gov.in PDF, read with pdf-text): "Photograph 150 KB (JPEG File format)" and "Signature of the Candidate (Within 150 kb JPEG file". Look-alike "Police constable application style" in tests/test-site/portals.html, cases pol-photo (big photo -> 47 KB JPG) and pol-sig (PNG signature -> 29.5 KB JPG): passed, no change to src/.
- 2026-12-12 School admission (RTE lottery, taken because the police item is blocked): Madhya Pradesh RTE portal https://rteportal.mp.gov.in/Lottery/Public/OnlineApplication.aspx, wording read from search excerpts (the runner could not open the page): child's photo "(100 KB, Only .jpg/.jpeg/.png files)", reserved-category document "(500 KB, Only .pdf file)". Look-alike "Child admission style" in tests/test-site/portals.html, cases adm-photo and adm-doc. Uplozo did not read a size written bare in brackets as a maximum; fixed in src/lib/parse-text.js with cases in tests/unit/parse-text.test.mjs.
- 2026-12-06 Bank recruitment outside IBPS (taken because the police item is blocked): RBI Services Board scanning guidelines https://rbidocs.rbi.org.in/rdocs/content/pdfs/RPJECE07012019_AN1.pdf (also LIC notices at licindia.in): photograph JPG/JPEG 20KB-50KB, signature JPG/JPEG 10KB-20KB (pixel sizes only "preferred"). Wording read from search excerpts of the official PDF (the runner could not open it directly). Look-alike "Bank recruitment style" in tests/test-site/portals.html, cases bank-photo and bank-sig: passed, no change to src/. Thumb and declaration were already covered by the existing banking cases.
- 2026-12-05 Government digital passport photo (taken because the police and bank items are blocked): official page https://www.gov.uk/photos-for-passports, "at least 600 pixels wide and 750 pixels tall" and "at least 50KB and no more than 10MB" (no file type stated). Look-alike "Online photo style" in tests/test-site/portals.html, case dig-photo (120×150 photo). Uplozo found the file size but did not read "wide and tall" wording as a pixel minimum, so the photo stayed 120×150; fixed in src/lib/parse-text.js with a test in tests/unit/pixels-range.test.mjs.

(The run moves items here with the date, the form's address, and the source of the limits.)

- 2026-11-30 National Scholarship Portal (taken because the police item is blocked): scholarships.gov.in, scanned bank passbook "in PDF or JPEG format (Maximum size 200 KB)". Source: official NSP SOP https://scholarships.gov.in/public/FAQ/NSP_SOP.pdf. Look-alike "Scholarship application style" in tests/test-site/portals.html, case schol-pass (820 KB PDF -> 178 KB): passed, no change to src/. Income certificate and photo limits not confirmed (state portals unreachable).

- 2026-11-26 State police or teacher recruitment (not done): official recruitment sites (rsmssb.rajasthan.gov.in) refuse connections from the runner and search shows only blogs; no look-alike added.
- 2026-11-24 State public service commission: Rajasthan recruitment portal (recruitment.rajasthan.gov.in), photo 3.5x4.5 cm JPG 240x320 to 480x640 px, 50-100 KB; signature JPG 280x80 to 560x160 px, 10-50 KB. Source: official upload steps PDF https://recruitment.rajasthan.gov.in/downloadservlet?docId=2665&rectId=2284 (read from a saved copy; the runner could not reach the site directly). Look-alike "State commission style" in tests/test-site/portals.html, cases sc-photo and sc-sig: passed, no change to src/.

- 2026-11-27 University admission: Jharkhand State Open University form instructions https://jsou.ac.in/form-instructions/ (official ac.in page, no login): passport photo max 50 KB, signatures max 30 KB each, qualifying mark-sheet max 100 KB; no type or pixel rule stated. Look-alike "University admission style" in tests/test-site/portals.html, cases uni-photo and uni-marks: passed, no change to src/. Signature field not added (same shape as existing ones).

## Notes

- 2026-11-28 State police or teacher recruitment (still not done, stays on top): search now lists recruitment.py.gov.in (Puducherry police) and wbpolice.gov.in notices, but both refuse connections from the runner (fetch: ECONNREFUSED; PDF script printed nothing). Search summary only (unconfirmed): WB police photo 10-50 KB, signature 5-20 KB; Puducherry photo under 50 KB, signature under 30 KB.

(Forms that need a login or hid their limits, and why an item was skipped.)

- 2026-11-27 State police or teacher recruitment (still not done, stays on top): wbpolice.gov.in (West Bengal Police Recruitment Board, 2019 excise constable notice) times out / refuses connections from the runner, both by script and by fetch. Search snippet says photo 10-50 KB, signature 5-20 KB but unconfirmed.

- 2026-11-24 State public service commission (not done, item stays on top): the runner could not read an official source. hppsc.hp.gov.in did not resolve (DNS error), uppsc.up.nic.in and jkssb.nic.in failed TLS certificate checks, the TNPSC 2024 notice PDF has no upload wording, and the UPSC instruction PDF returns 404. Search snippets quote HPPSC "not exceed 40 KB, photo 140x110 px, signature 110x140 px" but that was not confirmed from the page itself, so no look-alike was added.
