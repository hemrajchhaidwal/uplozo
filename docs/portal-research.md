# Portal research queue

The ~2:37 PM scheduled run takes the first unchecked portal, finds its **official** upload rules, and adds them to `src/rules/portals.json` with `"verified": true`. "Official" means the portal itself or the body's own notice or PDF; never blogs or coaching sites.

**Before marking `verified: true`:**
- Every number comes from an official page or PDF.
- `sourceUrl` links to that page or PDF.
- `verifiedAt` is the date checked.

**If the rules can't be confirmed from an official source:** leave `verified: false`, note what's missing below, and move to the next portal.

Rules change with each recruitment notice. A portal checked more than 180 days ago goes back to the end of the queue.

## Queue (top = next)

- [ ] SSC (ssc.gov.in): photo, signature
- [ ] UPSC (upsconline.nic.in / upsconline.gov.in): photo, signature, ID proof
- [ ] IBPS (ibpsonline.ibps.in): photo, signature, left thumb impression, handwritten declaration
- [ ] NTA JEE Main (jeemain.nta.ac.in): photo, signature, category certificate
- [ ] NTA CUET (cuet.nta.nic.in): photo, signature
- [ ] SBI careers (sbi.co.in/web/careers, ibpsonline.ibps.in/sbi*): photo, signature, thumb, declaration
- [ ] RRB (rrbapply.gov.in): photo, signature, SC/ST certificate
- [ ] RPSC (rpsc.rajasthan.gov.in, SSO Rajasthan sso.rajasthan.gov.in): photo, signature
- [ ] RSMSSB (rsmssb.rajasthan.gov.in): photo, signature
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

- NTA NEET UG (2026-11-14): photo JPG 10–200 KB, signature JPG 10–100 KB, category certificate PDF 50–300 KB. Source: https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/02/202602231394640855.pdf (Information Bulletin NEET (UG)-2026, linked from neet.nta.nic.in/document/information-bulletin-english/).

## Notes

- NEET UG thumb impression: the bulletin contradicts itself (10–200 KB in the upload list, 50–300 KB in the later note), so it stays unverified. No pixel sizes are stated, so none added. The postcard photo is a printed photo, not an upload. The photo is also captured live at application time.
- Entries use host exams.nta.ac.in, path /NEET-UG (the application portal); not tested against the live portal.
