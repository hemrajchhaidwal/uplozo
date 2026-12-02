// Makes tiny-photo.jpg: a drawn portrait-like picture, only 120x150 pixels and about 6 KB, like a thumbnail saved
// from a chat or an old profile picture. Generated shapes only. Usage: node make-tiny-photo.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ channel: 'chromium' });
const p = await b.newPage();
const b64 = await p.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 120; c.height = 150; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 150); g.addColorStop(0, '#dfe8f0'); g.addColorStop(1, '#a9b8c6');
  x.fillStyle = g; x.fillRect(0, 0, 120, 150);
  x.fillStyle = '#2f3f56'; x.beginPath(); x.ellipse(60, 146, 46, 40, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#c99774'; x.beginPath(); x.ellipse(60, 68, 27, 34, 0, 0, 7); x.fill();
  x.fillStyle = '#2a1d17'; x.beginPath(); x.ellipse(60, 45, 28, 17, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#222'; for (const dx of [-10, 10]) { x.beginPath(); x.ellipse(60 + dx, 65, 3, 2, 0, 0, 7); x.fill(); }
  x.strokeStyle = '#7a3b32'; x.lineWidth = 1.5; x.beginPath(); x.arc(60, 80, 9, 0.2, Math.PI - 0.2); x.stroke();
  const id = x.getImageData(0, 0, 120, 150); // light grain so the file is about 6 KB, not 3
  for (let i = 0; i < id.data.length; i += 4) { const n = ((i * 2654435761) >>> 24) % 41 - 20; id.data[i] += n; id.data[i + 1] += n; id.data[i + 2] += n; }
  x.putImageData(id, 0, 0);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8));
  const a = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s);
});
await b.close();
writeFileSync(fileURLToPath(new URL('./tiny-photo.jpg', import.meta.url)), Buffer.from(b64, 'base64'));
