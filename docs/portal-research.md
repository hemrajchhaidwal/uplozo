# Portal research queue

The ~2:37 PM scheduled run takes the first unchecked portal, finds its **official** upload rules, and adds them to `src/rules/portals.json` with `"verified": true`. "Official" means the portal itself or the body's own notice or PDF; never blogs or coaching sites.

**Before marking `verified: true`:**
- Every number comes from an official page or PDF.
- `sourceUrl` links to that page or PDF.
- `verifiedAt` is the date checked.

**If the rules can't be confirmed from an official source:** leave `verified: false`, note what's missing below, and move to the next portal.

Rules change with each recruitment notice. A portal checked more than 180 days ago goes back to the end of the queue.

## Queue (top = next)

- [ ] UPSC (upsconline.nic.in / upsconline.gov.in): photo, signature, ID proof
  - 2026-11-15, not confirmed: the official upsconline.gov.in OTRP FAQ says JPG, 20-300 KB, 350x350 to 1000x1000 px, but the 2026 notices (CAPF, IES/ISS) are reported as photo 20-200 KB and signature 20-100 KB. The CAPF notice text has no KB numbers, the IES/ISS and ESE notice PDFs returned HTTP 504, and the instruction PDF returned 404. Needs one readable current notice to settle.
  - 2026-11-21, still blocked: the CAPF and IES/ISS notice PDFs and the upsconline.nic.in instruction PDF all return HTTP 404 from the runner. Search snippets repeat 20-200 KB photo and 20-100 KB signature but the text could not be read, so nothing was added.
  - 2026-11-24, skipped: still no readable current UPSC notice; took SBI instead.
  - 2026-11-25, skipped: not tried again (all official PDF hosts timed out or refused from the runner today); tried RRB and RPSC instead.
- [ ] RRB (rrbapply.gov.in): photo, signature, SC/ST certificate
  - 2026-11-25, not confirmed: rrbcdg.gov.in (CEN 01/2026 ALP notice) refuses connections from the runner, so the PDF could not be read. A search summary of it says signature JPG 30–49 KB, at least 140×60 px, 100 DPI, and that the photo is captured live; photo limits not seen. Nothing added.
- [ ] RPSC (rpsc.rajasthan.gov.in, SSO Rajasthan sso.rajasthan.gov.in): photo, signature
  - 2026-11-25, not confirmed: the RPSC manuals could not be fetched from the runner, and search shows no RPSC-specific KB or pixel limits (the application takes a live photo). Nothing added.
- [ ] RSMSSB (rsmssb.rajasthan.gov.in): photo, signature
  - 2026-11-26, not confirmed: rsmssb.rajasthan.gov.in refuses connections from the runner (ECONNREFUSED); search shows only blogs, no official notice. Nothing added. UPPSC not tried (its site failed TLS checks on 2026-11-24).
- [ ] UPPSC (uppsc.up.nic.in): photo, signature
- [ ] BPSC (bpsc.bih.nic.in / onlinebpsc.bihar.gov.in): photo, signature
- [ ] MPPSC / MPESB (mppsc.mp.gov.in, esb.mp.gov.in): photo, signature
- [ ] Agniveer / Indian Army (joinindianarmy.nic.in): photo, signature
- [ ] AFCAT / Agniveer Vayu (afcat.cdac.in, agnipathvayu.cdac.in): photo, signature, thumb
- [ ] Indian Navy (joinindiannavy.gov.in): photo, signature
- [ ] GATE (GOAPS portal for the current year): photo, signature, category certificate
- [ ] National Scholarship Portal (scholarships.gov.in): documents
- [ ] Passport Seva (passportindia.gov.in): supporting documents
- [ ] PAN (onlineservices.proteantech.in, utiitsl.com): photo, signature, documents
- [ ] DigiLocker uploads (digilocker.gov.in): documents
- [ ] US visa DS-160 photo (ceac.state.gov): digital photo requirements
- [ ] UK visa (gov.uk visa application photo): digital photo
- [ ] Canada IRCC portal (ircc.canada.ca): documents and photo

## Done

- 2026-11-24 SBI PO (June 2026 notice): photo JPG 20–50 KB 200×230, signature JPG 10–20 KB 140×60, left thumb JPG 20–50 KB 240×240, handwritten declaration JPG 50–100 KB 800×400 (all marked "preferred" in the notice). Source: https://ibpsreg.ibps.in/sbipojun26/uploads/loadpdf.php?file=k7m5p+fQ15e7vNTj0NPa2JucmdWyp5rXppSo3aRx&t=1LHArOLA2di0yczXwNDa083LmNWypw%3D%3D (Annexure II guidelines). Entries use host ibpsonline.ibps.in, path /sbipojun26 (same figures as the IBPS entries; path not tested against the live portal). The notice also asks for a live webcam photo, which has no upload rule.
- 2026-11-22 NTA CUET (UG): photo JPG 10–200 KB, signature JPG 10–50 KB, disability/UDID certificate PDF 50–300 KB, identity proof JPG 10–200 KB; no pixel sizes stated. Source: https://cdnbbsr.s3waas.gov.in/s3d1a21da7bca4abff8b0b61b87597de73/uploads/2026/01/202601031633478370.pdf (CUET (UG) 2026 Information Bulletin, p. 8). Host cuet.nta.nic.in (as named in the bulletin), not tested against the live portal.
- 2026-11-21 NTA JEE Main: photo JPG 10–200 KB, signature JPG 10–100 KB, Class 10 / disability / physical-limitation certificate and non-Indian passport PDF 50–300 KB; no pixel sizes stated. Source: https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf (Information Bulletin JEE (Main) 2027). Host jeemain.nta.nic.in (as named in the bulletin), not tested against the live portal.
- 2026-11-11 SSC signature: JPEG 10–20 KB, about 6.0 × 2.0 cm (no resolution stated, so no pixels). Source: https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_chsle_2026.pdf
- 2026-11-13 IBPS: photo, signature, left thumb impression, handwritten declaration. Source: https://www.ibps.in/wp-content/uploads/CRP-RRBs-XV-notification.pdf (dimensions are marked "preferred" in the notice).
- 2026-11-14 NTA NEET UG: photo JPG 10–200 KB, signature JPG 10–100 KB, category certificate PDF 50–300 KB. Source: https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/02/202602231394640855.pdf (Information Bulletin NEET (UG)-2026, linked from neet.nta.nic.in/document/information-bulletin-english/).

## Notes

- SSC photo: the 2026 notice (para 9.4) says the photo is captured live by the application, not uploaded, so no photo rule was added. Older notices mention 20–50 KB, about 3.5 × 4.5 cm; not confirmed for current forms.
- IBPS: the guidelines PDF on ibpsreg.ibps.in fails TLS verification from the runner; the figures were read from the ibps.in notice instead. The live webcam photo capture has no upload rule.
- NEET UG thumb impression: the bulletin contradicts itself (10–200 KB in the upload list, 50–300 KB in a later note), so it stays unverified. No pixel sizes are stated. The postcard photo is a printed photo, not an upload. Entries use host exams.nta.ac.in, path /NEET-UG (the application portal); not tested against the live portal.
