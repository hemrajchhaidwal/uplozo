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
- [ ] NTA NEET UG (neet.nta.nic.in / exams.nta.ac.in): passport photo, postcard photo, signature, left thumb impression, category certificate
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

- IBPS (2026-11-13): photo, signature, left thumb impression, handwritten declaration. Source: https://www.ibps.in/wp-content/uploads/CRP-RRBs-XV-notification.pdf (dimensions are marked "preferred" in the notice).

## Notes

- UPSC (2026-11-13): not confirmed. The exam notices (e.g. CAPF 2026) only point to the upsconline.nic.in instruction page; the instruction PDF returns 404, and the OTRP FAQ (upsconline.gov.in) says 20–300 KB and 350–1000 px, which may be older than the 200 KB photo / 100 KB signature figures seen elsewhere. Needs a current official source.
- SSC: see the open SSC pull request (#20); its item is still unchecked here until that merges.
- IBPS: the guidelines PDF on ibpsreg.ibps.in fails TLS verification from the runner; the figures were read from the ibps.in notice instead. The photo capture (live webcam) has no upload rule.
