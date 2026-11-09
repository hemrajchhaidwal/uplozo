# Word and Excel to PDF

- A Word (.docx) or Excel (.xlsx) file picked for a PDF-only field is now made into a PDF on the computer, under the field's size limit, instead of only explaining "Save as PDF". Word: laid out with docx-preview (Apache 2.0), long sections split into A4 pages between paragraphs and table rows, pictures kept inside the page, list bullets drawn with real bullet characters. Excel: every visible sheet as a table (fonts, fills, borders, merged cells, column widths), portrait or landscape by width, page breaks between rows (ExcelJS, MIT).
- The PDF's pages are pictures of the laid-out pages (150 DPI, less if the limit needs it). A blank result is never handed to a form; "up to N pages" is respected.
- The card says "Made into a PDF on this computer: check that it looks right", and Preview shows page 1 with "Save a copy" for the PDF. If something looks wrong, Undo and Save as PDF in Word or Excel. PowerPoint, OpenDocument and old .doc/.xls files still get the steps.
- Fix: the converter frame now announces when it is ready. Before, the offscreen page waited for the frame's load event, which could fire before the (now larger) script was listening, leaving every image job waiting until it timed out.
- Tests: Word and Excel into a PDF-only field (54 browser checks); fixtures `marks.xlsx`, `resume-text.docx`.
