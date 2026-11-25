// Makes lined-signature-photo.jpg: a signature on lined notebook paper (blue ruled lines, red margin line), 1600x1200, even light.
// Generated shapes only. Usage: node make-lined-signature-photo.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ channel: 'chromium' });
const p = await b.newPage();
const b64 = await p.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const x = c.getContext('2d');
  x.fillStyle = '#e9e6df'; x.fillRect(0, 0, 1600, 1200);                // desk
  x.fillStyle = '#fbfaf5'; x.fillRect(100, 100, 1400, 1000);            // paper
  x.strokeStyle = '#8fb4e0'; x.lineWidth = 3;
  for (let y = 180; y < 1100; y += 60) { x.beginPath(); x.moveTo(100, y); x.lineTo(1500, y); x.stroke(); }  // ruled lines
  x.strokeStyle = '#e08f8f'; x.beginPath(); x.moveTo(220, 100); x.lineTo(220, 1100); x.stroke();            // margin
  x.strokeStyle = '#171d33'; x.lineWidth = 8; x.lineCap = 'round'; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(320, 600);
  for (let i = 0; i < 8; i++) x.bezierCurveTo(350 + i * 110, 470, 400 + i * 110, 730, 440 + i * 110, 580);
  x.stroke();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
  const a = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s);
});
await b.close();
writeFileSync(fileURLToPath(new URL('./lined-signature-photo.jpg', import.meta.url)), Buffer.from(b64, 'base64'));
