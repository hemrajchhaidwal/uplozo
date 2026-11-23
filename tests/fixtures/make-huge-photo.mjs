// Makes huge-photo.jpg: a drawn portrait-like picture, 12000x9000 pixels (108 MP, like a 48 MP phone's full-size output),
// smooth shapes only so the file stays a few MB. Generated shapes, no real person. Usage: node make-huge-photo.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ channel: 'chromium', args: ['--js-flags=--max-old-space-size=4096'] });
const p = await b.newPage();
const b64 = await p.evaluate(async () => {
  const W = 12000, H = 9000, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#dfe8f0'); g.addColorStop(1, '#a9b8c6');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#2f3f56'; x.beginPath(); x.ellipse(W / 2, H + 100, 2800, 2400, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#c99774'; x.beginPath(); x.ellipse(W / 2, 3900, 1500, 1900, 0, 0, 7); x.fill();
  x.fillStyle = '#2a1d17'; x.beginPath(); x.ellipse(W / 2, 2600, 1560, 950, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#222'; for (const dx of [-560, 560]) { x.beginPath(); x.ellipse(W / 2 + dx, 3780, 180, 100, 0, 0, 7); x.fill(); }
  x.strokeStyle = '#7a3b32'; x.lineWidth = 70; x.beginPath(); x.arc(W / 2, 4700, 500, 0.2, Math.PI - 0.2); x.stroke();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8));
  const a = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s);
});
await b.close();
writeFileSync(fileURLToPath(new URL('./huge-photo.jpg', import.meta.url)), Buffer.from(b64, 'base64'));
