// Makes a scanned 20-page PDF (images only, no text layer, about 30 MB): each page is a noisy 1650x2340 JPEG of
// drawn "text" lines, like an office scanner at high quality. Generated shapes only.
// Usage: node make-scan-20-pages.mjs [output.pdf]   (default: a temp file; prints the path)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || join(tmpdir(), 'uplozo-scan-20-pages.pdf');
const b = await chromium.launch({ channel: 'chromium' });
const p = await b.newPage();
const doc = await PDFDocument.create();
for (let n = 0; n < 20; n++) {
  const b64 = await p.evaluate(async (n) => {
    const W = 1650, H = 2340, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.fillStyle = '#f4f2ec'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#222'; x.font = 'bold 48px sans-serif'; x.fillText('Marksheet page ' + (n + 1) + ' of 20', 150, 200);
    x.font = '34px serif';
    for (let y = 300, i = 0; y < 2200; y += 60, i++) x.fillText('Subject ' + i + '   Theory 0' + (i % 9) + '   Practical 7' + (i % 5) + '   Result PASS', 150, y);
    let s = 1234 + n; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const im = x.getImageData(0, 0, W, H), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const v = (r() - 0.5) * 120; d[i] += v; d[i + 1] += v; d[i + 2] += v; }  // scanner grain
    x.putImageData(im, 0, 0);
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.8));
    const a = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < a.length; i += 0x8000) t += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(t);
  }, n);
  const img = await doc.embedJpg(Buffer.from(b64, 'base64'));
  const pg = doc.addPage([595, 842]); pg.drawImage(img, { x: 0, y: 0, width: 595, height: 842 });
}
await b.close();
writeFileSync(out, await doc.save());
console.log(out);
