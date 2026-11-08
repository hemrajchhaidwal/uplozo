# PDF minimum size and DPI

- PDFs below a field's minimum ("PDF, 50 KB to 300 KB") are padded up to it with an XMP metadata packet; pages and content are unchanged. If it can't reach the minimum, the card says so.
- Photos, signatures and scans now carry their DPI inside the file (JPEG JFIF density, PNG pHYs): the DPI the page states ("200 DPI", "scanned at 300 DPI", or the DPI in a cm/mm size), otherwise 200. Pixels are never changed by this, and it is skipped if it would push a file over the maximum.
- JPEG padding now sits after the JFIF header, so strict checkers still see JFIF first.
- "Declaration" fields are treated as documents (file name `document.jpg`).
- Portal look-alikes: 13 checks (new: 1 KB PDF into a 50-300 KB field; "scanned at 300 DPI"; 200 DPI on IBPS thumb and declaration).
