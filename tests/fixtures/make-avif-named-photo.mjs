// Makes avif-named-photo.avif: a drawn portrait-like picture, 1200x1600, saved with an .avif name (real AVIF cannot be written here: no encoder; the bytes are PNG, which Chromium decodes by content), to check Uplozo recognises .avif files.
// Generated shapes only. Usage: node make-avif-named-photo.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ channel: 'chromium' });
const p = await b.newPage();
const b64 = await p.evaluate(async () => {
  const W = 1200, H = 1600, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#dfe8f0'); g.addColorStop(1, '#a9b8c6');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#2f3f56'; x.beginPath(); x.ellipse(600, 1560, 460, 420, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#c99774'; x.beginPath(); x.ellipse(600, 700, 270, 350, 0, 0, 7); x.fill();
  x.fillStyle = '#2a1d17'; x.beginPath(); x.ellipse(600, 470, 285, 175, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#222'; for (const dx of [-100, 100]) { x.beginPath(); x.ellipse(600 + dx, 670, 30, 20, 0, 0, 7); x.fill(); }
  x.strokeStyle = '#7a3b32'; x.lineWidth = 14; x.beginPath(); x.arc(600, 820, 90, 0.2, Math.PI - 0.2); x.stroke();
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const a = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s);
});
await b.close();
writeFileSync(fileURLToPath(new URL('./avif-named-photo.avif', import.meta.url)), Buffer.from(b64, 'base64'));
