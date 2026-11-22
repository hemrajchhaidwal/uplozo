// Makes whatsapp-photo.jpg: a drawn portrait-like picture, 1200x1600, saved as a heavily compressed JPEG with no
// EXIF, like a photo that was forwarded through WhatsApp. Generated shapes only. Usage: node make-whatsapp-photo.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ channel: 'chromium' });
const p = await b.newPage();
const b64 = await p.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 1600; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 1600); g.addColorStop(0, '#dfe8f0'); g.addColorStop(1, '#a9b8c6');
  x.fillStyle = g; x.fillRect(0, 0, 1200, 1600);
  x.fillStyle = '#2f3f56'; x.beginPath(); x.ellipse(600, 1560, 460, 420, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#c99774'; x.beginPath(); x.ellipse(600, 700, 270, 340, 0, 0, 7); x.fill();
  x.fillStyle = '#2a1d17'; x.beginPath(); x.ellipse(600, 470, 280, 170, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#222'; for (const dx of [-100, 100]) { x.beginPath(); x.ellipse(600 + dx, 680, 32, 18, 0, 0, 7); x.fill(); }
  x.strokeStyle = '#7a3b32'; x.lineWidth = 12; x.beginPath(); x.arc(600, 850, 90, 0.2, Math.PI - 0.2); x.stroke();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.3));
  const a = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s);
});
await b.close();
writeFileSync(fileURLToPath(new URL('./whatsapp-photo.jpg', import.meta.url)), Buffer.from(b64, 'base64'));
