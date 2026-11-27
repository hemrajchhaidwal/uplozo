// Makes a PDF 1.7 with object streams, a fillable form (text field with a value, checkbox), a link annotation
// and two noisy image pages (~3 MB), like an application form saved from a PDF editor. Generated shapes only.
// Usage: node make-form-pdf.mjs [output.pdf]   (default: a temp file; prints the path)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument, PDFName, PDFString, StandardFonts } from 'pdf-lib';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || join(tmpdir(), 'uplozo-form.pdf');
const b = await chromium.launch({ channel: 'chromium' });
const p = await b.newPage();
const doc = await PDFDocument.create();
const font = await doc.embedFont(StandardFonts.Helvetica);
for (let n = 0; n < 2; n++) {
  const b64 = await p.evaluate(async (n) => {
    const W = 1240, H = 1754, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    let s = 99 + n; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const im = x.getImageData(0, 0, W, H), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const v = 200 + r() * 55; d[i] = v; d[i + 1] = v - 6; d[i + 2] = v - 14; }
    x.putImageData(im, 0, 0);
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.95));
    const a = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < a.length; i += 0x8000) t += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(t);
  }, n);
  const img = await doc.embedJpg(Buffer.from(b64, 'base64'));
  const pg = doc.addPage([595, 842]); pg.drawImage(img, { x: 0, y: 0, width: 595, height: 842 });
  pg.drawText('Application form page ' + (n + 1), { x: 60, y: 780, size: 20, font });
  if (n === 0) {
    const form = doc.getForm();
    const name = form.createTextField('applicant.name'); name.setText('Asha Verma (sample)'); name.addToPage(pg, { x: 60, y: 700, width: 260, height: 24 });
    const agree = form.createCheckBox('agree'); agree.check(); agree.addToPage(pg, { x: 60, y: 650, width: 18, height: 18 });
    const link = doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [60, 600, 260, 620], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of('https://example.com/terms') } });
    pg.node.set(PDFName.of('Annots'), doc.context.obj([...(pg.node.Annots()?.asArray() || []), doc.context.register(link)]));
  }
}
await b.close();
writeFileSync(out, await doc.save({ useObjectStreams: true }));
console.log(out);
