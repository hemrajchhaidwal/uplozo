# Portal research queue

The ~2:37 PM scheduled run takes the first unchecked portal, finds its **official** upload rules, and adds them to `src/rules/portals.json` with `"verified": true`. "Official" means the portal itself or the body's own notice or PDF; never blogs or coaching sites.

**Before marking `verified: true`:**
- Every number comes from an official page or PDF.
- `sourceUrl` links to that page or PDF.
- `verifiedAt` is the date checked.

**If the rules can't be confirmed from an official source:** leave `verified: false`, note what's missing below, and move to the next portal.

Rules change with each recruitment notice. A portal checked more than 180 days ago goes back to the end of the queue.

## Queue (top = next)

- [ ] RRB (rrbapply.gov.in): photo, signature, SC/ST certificate
  - 2027-01-01 (afternoon run), still not confirmed: rrbapply, rrbcdg, rpsc, rsmssb, mppsc, esb.mp, joinindianarmy, afcat, agnipathvayu and joinindiannavy give no HTTP answer (curl code 000). Nothing added.
  - 2026-12-31 (afternoon run), still not confirmed: rrbcdg, rrbapply, rpsc, rsmssb, mppsc, esb.mp, joinindianarmy, afcat and joinindiannavy give no HTTP answer (curl code 000). Nothing added.
  - 2026-12-30 (afternoon run), still not confirmed: rrbapply, rrbcdg, rpsc, rsmssb, mppsc, joinindianarmy, afcat and joinindiannavy give no HTTP answer (curl code 000); ircc.canada.ca and gov.uk answer but were already judged (no single rule). Nothing added.
  - 2026-12-29 (second afternoon run), still not confirmed: rrbcdg, rrbapply, rpsc, rsmssb, mppsc, joinindianarmy, afcat and joinindiannavy give no HTTP answer (curl code 000); passportindia and proteantech answer but were already judged. Nothing added.
  - 2026-12-29 (afternoon run), still not confirmed: rrbapply, rrbcdg, rpsc, rsmssb/rssb, esb.mp, mppsc, joinindianarmy, afcat, agnipathvayu and joinindiannavy give no HTTP answer (curl code 000); sso.rajasthan.gov.in and bpsconline answer but were already judged. A search for RPSC/SSO Rajasthan limits shows only per-advertisement figures that differ (e.g. photo 20–50 KB / signature 10–20 KB in one, 50–100 KB / 10–50 KB in others), so no single rule. Nothing added.
  - 2026-12-27 (afternoon run), still not confirmed: rrbcdg, rrbapply, rpsc, rsmssb, mppsc, joinindianarmy, afcat and joinindiannavy give no HTTP answer (curl code 000); bpsconline answers but was already judged. Nothing added.
  - 2026-12-26 (afternoon run), still not confirmed: rrbcdg, rrbapply, rpsc and rsmssb give no HTTP answer (curl code 000). Nothing added.
  - 2026-12-25 (afternoon run), still not confirmed: rrbapply, rrbcdg, rpsc, rsmssb, mppsc, esb.mp, joinindianarmy, afcat and joinindiannavy still give no HTTP answer (curl code 000); travel.state.gov gives 403; digilocker answers but was already judged. Nothing added.
  - 2026-12-23 (afternoon run), still not confirmed: rrbapply, rrbcdg, rpsc, rsmssb, esb.mp, mppsc, joinindianarmy, afcat and joinindiannavy give no HTTP answer from the runner (the ALP PDF fetch timed out). The reachable ones (bpsconline, passportindia) were already judged. Nothing added.
  - 2026-12-22 (second afternoon run), still not confirmed: rrbcdg, rpsc, rsmssb, esb.mp, joinindianarmy, afcat.cdac and joinindiannavy still give no HTTP answer (curl code 000); travel.state.gov gives 403. Nothing added.
  - 2026-12-22 (afternoon run), still not confirmed: rrbcdg.gov.in, rpsc, rsmssb, esb.mp.gov.in, joinindianarmy.nic.in, afcat.cdac.in and joinindiannavy.gov.in still give no HTTP answer from the runner (curl code 000); bpsconline.bihar.gov.in answers but was already judged. Nothing added.
  - 2026-12-19 (afternoon run), still not confirmed: rrbcdg.gov.in PDF, rpsc, rsmssb, esb.mp.gov.in, joinindianarmy.nic.in and afcat.cdac.in give no HTTP answer from the runner (curl and fetch); rrbapply.gov.in gives 404. Other queued sites were already judged. Nothing added.
  - 2026-12-18 (afternoon run), still not confirmed: the ALP PDF, rrbapply.gov.in, rpsc, rsmssb, esb.mp.gov.in, joinindianarmy.nic.in, afcat.cdac.in and joinindiannavy.gov.in give no HTTP answer from the runner; the remaining queued sites were already judged on earlier days. Nothing added.
  - 2026-12-17 (afternoon run), still not confirmed: www.rrbcdg.gov.in, rsmssb.rajasthan.gov.in, joinindianarmy.nic.in and afcat.cdac.in give no answer from the runner (no HTTP response). Nothing added.
  - 2026-12-17, still not confirmed: www.rrbcdg.gov.in (ALP PDF), rpsc.rajasthan.gov.in, rsmssb.rajasthan.gov.in, joinindianarmy.nic.in and afcat.cdac.in all time out from the runner. Nothing added.
  - 2026-12-16, still not confirmed: the ALP CEN 01/2026 PDF still fails to fetch (fetch failed) and rpsc.rajasthan.gov.in gives no answer from the runner. Nothing added.
  - 2026-12-15, still not confirmed: the ALP CEN 01/2026 PDF (https://www.rrbcdg.gov.in/uploads/2026/01-ALP/012026ALP-CEN.pdf) still fails to fetch from the runner. Search shows the RRB limits differ per notice (NTPC 06/2024: 30–70 KB; NTPC 08/2024: photo 50–100 KB, signature 30–50 KB; ALP 01/2026: signature 30–49 KB, min 140×60) and 2026 photos are captured live, so no single rule can be confirmed. Nothing added; the other queued sites were already judged on 2026-12-14.
  - 2026-12-14, still not confirmed: www.rrbcdg.gov.in, rpsc.rajasthan.gov.in, rsmssb.rajasthan.gov.in, esb.mp.gov.in, joinindianarmy.nic.in, afcat.cdac.in and joinindiannavy.gov.in all give no answer from the runner; the reachable ones (bpsconline, proteantech, digilocker, ircc) were already judged on earlier days. Nothing added.
  - 2026-12-13, still not confirmed: www.rrbcdg.gov.in gives no answer and rpsc.rajasthan.gov.in times out from the runner. Nothing added.
  - 2026-12-12, still not confirmed: www.rrbcdg.gov.in gives no answer from the runner. Also tried today with no answer: rpsc.rajasthan.gov.in, rsmssb.rajasthan.gov.in, mppsc.mp.gov.in, esb.mp.gov.in, joinindianarmy.nic.in, afcat.cdac.in, agnipathvayu.cdac.in, joinindiannavy.gov.in. Nothing added.
  - 2026-12-11, still not confirmed: www.rrbcdg.gov.in times out from the runner (CEN 01/2026 ALP PDF could not be read). Nothing added.
  - 2026-12-05, still not confirmed: rrbcdg.gov.in and rrbahmedabad.gov.in PDFs fail from the runner (fetch failed / no answer). Search summary of CEN 03/2026 FAQ repeats signature JPG 30–49 KB, min 140×60 px; no 2026 photo limits (live capture). Nothing added.
  - 2026-11-25, not confirmed: rrbcdg.gov.in (CEN 01/2026 ALP notice) refuses connections from the runner, so the PDF could not be read. A search summary of it says signature JPG 30–49 KB, at least 140×60 px, 100 DPI, and that the photo is captured live; photo limits not seen. Nothing added.
- [ ] RPSC (rpsc.rajasthan.gov.in, SSO Rajasthan sso.rajasthan.gov.in): photo, signature
  - 2026-11-25, not confirmed: the RPSC manuals could not be fetched from the runner, and search shows no RPSC-specific KB or pixel limits (the application takes a live photo). Nothing added.
- [ ] RSMSSB (rsmssb.rajasthan.gov.in): photo, signature
  - 2026-11-26, not confirmed: rsmssb.rajasthan.gov.in refuses connections from the runner (ECONNREFUSED); search shows only blogs, no official notice. Nothing added. UPPSC not tried (its site failed TLS checks on 2026-11-24).
- [ ] BPSC (bpsc.bih.nic.in / onlinebpsc.bihar.gov.in): photo, signature
  - 2026-11-27, not confirmed: the official user manual (https://bpsconline.bihar.gov.in/downloads/User_Manual.pdf) says the photo is taken live and gives only the signature image as under 20 KB, width 150–220 and height 250–320 (odd for a signature, no file type), while a BPSC notice says 50–300 KB. Sources disagree. Nothing added.
- [ ] MPPSC / MPESB (mppsc.mp.gov.in, esb.mp.gov.in): photo, signature
  - 2026-11-29, not confirmed: esb.mp.gov.in and mppsc.mp.gov.in time out from the runner. Search shows the 2026 MPESB rulebooks only say photo and signature are scanned and attached, with no KB or pixel limits. Nothing added.
- [ ] Agniveer / Indian Army (joinindianarmy.nic.in): photo, signature
  - 2026-11-29, not confirmed: joinindianarmy.nic.in, afcat.cdac.in and joinindiannavy.gov.in all time out from the runner. Nothing added.
- [ ] AFCAT / Agniveer Vayu (afcat.cdac.in, agnipathvayu.cdac.in): photo, signature, thumb
  - 2026-12-01, not confirmed: afcat.cdac.in and agnipathvayu.cdac.in refuse connections from the runner. A search summary of the Agniveer Vayu upload page says signature and thumb JPEG 10–50 KB; photo limits not seen. Nothing added.
- [ ] Indian Navy (joinindiannavy.gov.in): photo, signature
  - 2026-12-02, not confirmed: joinindiannavy.gov.in times out and the notice PDF on sailornavy.cdac.in printed no text from the runner. Search shows official sources disagreeing (FAQ: photo under 10 KB; SSR Med 02/2025 notice: 10–50 KB). Nothing added.
- [ ] Passport Seva (passportindia.gov.in): supporting documents
  - 2026-12-03, not confirmed: passportindia.gov.in is reachable, but the official instruction booklet (ApplicationformInstructionBooklet-V3.0.pdf) and FAQ pages state no file type or KB limit for the supporting-document upload (search only shows an older appeal FAQ saying 1 MB). Nothing added.
- [ ] PAN (onlineservices.proteantech.in, utiitsl.com): photo, signature, documents
  - 2026-12-03, not confirmed: Protean's DSC-route page (https://tin.tin.proteantech.in/pan/InstructionDSC.html) says JPEG, photo 20 KB, signature 10 KB at 200 DPI, while its scanned-route article says 50 KB for both; the route decides the limit and the current upload page was not seen. Nothing added.
- [ ] DigiLocker uploads (digilocker.gov.in): documents
  - 2026-12-04, not confirmed: digilocker.gov.in FAQ pages return no text on upload limits and the older digitallocker.gov.in FAQ hosts do not resolve from the runner. A search summary says 10 MB and pdf/jpeg/png, but I could not read it on an official page. Nothing added.
- [ ] US visa DS-160 photo (ceac.state.gov): digital photo requirements
  - 2026-12-04, not confirmed: travel.state.gov returns 403 to the runner. A search summary of its digital image page says JPEG, square 600–1200 px, up to 240 KB, but I could not read the page itself. Nothing added.
- [ ] UK visa (gov.uk visa application photo): digital photo
  - 2026-12-05, not confirmed: gov.uk has no single visa-photo upload page with one host; the only official limits found are for the passport photo (https://www.gov.uk/photos-for-passports: at least 600×750 px, 50 KB–10 MB, no file type stated), which is a different service. Nothing added to portals.json.
- [ ] Canada IRCC portal (ircc.canada.ca): documents and photo
  - 2026-12-04, not confirmed as one rule: the IRCC help pages (https://ircc.canada.ca/english/helpcentre/answer.asp?qnum=1123 and qnum=1124) give different limits per account (4 MB for the secure account, Asylum and PR portals; 5 MB for the IRCC Portal) and different file types, with no host named, so no single entry fits. Nothing added.

## Done

- 2026-12-11 UPPSC (one-time registration): photo under 50 KB, 5 × 6 cm; signature under 30 KB, 6 × 3 cm; 200 DPI, true colour. At 200 DPI that is at most 394×472 px (photo) and 472×236 px (signature). Source: https://uppsc.up.nic.in/CMS/OTR_DOC/OTR_PHOTO_INSTRUCTION.pdf (readable today; RRB and RPSC still time out). File type is not stated, so JPEG is assumed (Uplozo outputs JPEG); KB minimum not stated, 1 KB floor used. Host uppsc.up.nic.in; the upload page itself was not seen or tested. Earlier search summaries with other figures (20 KB, 35 KB) were not official and are ignored.
- 2026-12-02 National Scholarship Portal: scanned bank passbook with photograph, PDF or JPEG, max 200 KB (no minimum stated, 1 KB used as a floor; no pixels). Source: https://scholarships.gov.in/public/FAQ/NSP_SOP.pdf (SOP, p. 6). Matched by the label word "passbook"; income certificate, photo and bonafide certificate limits are not stated there, so not added. Not tested against the live portal.
- 2026-12-01 GATE 2027 (IIT Madras): photo JPG 5–600 KB, 200×260 to 530×690 px; signature JPG 3–300 KB, 250×80 to 580×180 px. Source: https://gate2027.iitm.ac.in/photograph_and_signature. Host gate2027.iitm.ac.in (the page's own host; the GOAPS login host was not confirmed), not tested against the live portal. Aspect ratio rules (photo 0.66–0.89, signature height:width 1:2.75–3.75) and face/signature coverage are not enforced. The page has no category certificate rule, so none added.

- 2026-11-27 UPSC: photo JPG 20–200 KB (colour, 3/4 face, white background), signature JPG 20–100 KB (three signatures stacked vertically in one image). Source: https://upsconline.nic.in/caf/assets/PDF/instruction-photo-signature-upload-upsc.pdf (UPSC "Instructions for uploading the photo & signature"). Host upsconline.nic.in, not tested against the live portal. Signature "350–500 pixels" is stated without saying width or height, so no pixel rule was added. ID proof has no stated limit; the live photo capture has no upload rule.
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
