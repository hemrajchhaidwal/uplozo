// Makes dark-signature-photo.jpg: a signature photographed in low light. 1600x1200, grey-brown page (dim, about 25% bright)
// with a heavy shadow across one side and a blue-black pen scribble, on a darker table. Generated shapes only.
// Usage: node make-dark-signature-photo.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ channel: 'chromium' });
const p = await b.newPage();
const b64 = await p.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const x = c.getContext('2d');
  x.fillStyle = '#15110e'; x.fillRect(0, 0, 1600, 1200);               // table
  x.fillStyle = '#6d6a64'; x.fillRect(120, 260, 1360, 680);             // dim grey page
  const sh = x.createLinearGradient(120, 0, 1480, 0); sh.addColorStop(0, 'rgba(0,0,0,0.55)'); sh.addColorStop(0.5, 'rgba(0,0,0,0.1)'); sh.addColorStop(1, 'rgba(0,0,0,0.35)');
  x.fillStyle = sh; x.fillRect(120, 260, 1360, 680);                    // shadow
  x.strokeStyle = '#171d33'; x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(300, 640);
  for (let i = 0; i < 9; i++) x.bezierCurveTo(330 + i * 110, 480, 380 + i * 110, 800, 420 + i * 110, 600);
  x.stroke();
  x.beginPath(); x.moveTo(320, 760); x.lineTo(1250, 700); x.stroke();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8));
  const a = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s);
});
await b.close();
writeFileSync(fileURLToPath(new URL('./dark-signature-photo.jpg', import.meta.url)), Buffer.from(b64, 'base64'));
