// Makes transparent-photo.png: a drawn head-and-shoulders cut-out (face, hair, dark shirt) on a fully TRANSPARENT
// background, 900x1100, like a PNG from a background-remover app. Generated shapes only.
// Usage: node make-transparent-photo.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ channel: 'chromium' });
const p = await b.newPage();
const b64 = await p.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 900; c.height = 1100; const x = c.getContext('2d');
  x.clearRect(0, 0, 900, 1100);
  x.fillStyle = '#2f3f56'; x.beginPath(); x.ellipse(450, 1100, 380, 330, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#c99774'; x.beginPath(); x.ellipse(450, 520, 210, 270, 0, 0, 7); x.fill();
  x.fillStyle = '#2a1d17'; x.beginPath(); x.ellipse(450, 340, 220, 140, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#222'; for (const dx of [-80, 80]) { x.beginPath(); x.ellipse(450 + dx, 500, 26, 14, 0, 0, 7); x.fill(); }
  x.strokeStyle = '#7a3b32'; x.lineWidth = 10; x.beginPath(); x.arc(450, 640, 70, 0.2, Math.PI - 0.2); x.stroke();
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const a = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s);
});
await b.close();
writeFileSync(fileURLToPath(new URL('./transparent-photo.png', import.meta.url)), Buffer.from(b64, 'base64'));
