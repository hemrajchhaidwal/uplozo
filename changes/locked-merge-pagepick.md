# Locked PDFs, joining files, choosing the page

- **Locked PDFs (e-Aadhaar):** a PDF that needs a password to open now gets a card asking for it, with the e-Aadhaar format as a hint (first 4 letters of the name in capitals + birth year). Up to 3 tries; a wrong one is explained. The PDF is unlocked on the computer and the form gets an unlocked copy fitted to its limits. The password is only passed to the converter on this computer: never saved, logged or sent. PDFs with only editing limits (open without a password) are left alone when they already fit.
- **Several files into one PDF:** picking several PDFs and/or photos for a PDF-only field joins them into one PDF in the order picked (PDF pages kept, photos on A4 pages), then fits the size. A locked one in the set asks for its own password. When the field says "all marksheets in a single PDF" (or "combine/merge … as one PDF") but takes one file, a card offers "Add files" to pick the others there, joined after the first in name order (main page only; not for fields inside frames).
- **Which page becomes the picture:** a PDF with several pages going into a JPG/PNG field now asks which page to use (radio buttons with thumbnails) instead of always taking page 1.
- Fix: pictures already within the limits failed to go into a PDF ("An image couldn't be added"); they are now always converted.
- Privacy policy: explains how PDF passwords are handled.
- Tests: 4 new portal checks (20), an accessibility check for the password, page-choice and add-files cards (55 browser checks).
