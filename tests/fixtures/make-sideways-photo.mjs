// Makes sideways-photo.jpg: a drawn portrait-like picture (light background on top, dark shoulders at the bottom)
// stored as a 1600x1200 landscape JPEG with EXIF "Orientation 6" (rotate 90 degrees clockwise to view), like a
// phone photo taken sideways. Generated shapes only. Usage: node make-sideways-photo.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ channel: 'chromium' });
const p = await b.newPage();
const b64 = await p.evaluate(async () => {
  const up = document.createElement('canvas'); up.width = 1200; up.height = 1600; const x = up.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 1600); g.addColorStop(0, '#dfe8f0'); g.addColorStop(1, '#a9b8c6');
  x.fillStyle = g; x.fillRect(0, 0, 1200, 1600);
  x.fillStyle = '#2f3f56'; x.beginPath(); x.ellipse(600, 1560, 460, 420, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#c99774'; x.beginPath(); x.ellipse(600, 700, 270, 340, 0, 0, 7); x.fill();
  x.fillStyle = '#2a1d17'; x.beginPath(); x.ellipse(600, 470, 280, 170, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#222'; for (const dx of [-100, 100]) { x.beginPath(); x.ellipse(600 + dx, 680, 32, 18, 0, 0, 7); x.fill(); }
  x.strokeStyle = '#7a3b32'; x.lineWidth = 12; x.beginPath(); x.arc(600, 850, 90, 0.2, Math.PI - 0.2); x.stroke();
  // Stored sideways: turn the upright picture 90 degrees anticlockwise; Orientation 6 turns it back clockwise.
  const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const y = c.getContext('2d');
  y.translate(0, 1200); y.rotate(-Math.PI / 2); y.drawImage(up, 0, 0);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
  const a = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s);
});
await b.close();
const jpg = Buffer.from(b64, 'base64');
// EXIF APP1 with one IFD0 entry: Orientation (0x0112) = 6.
const tiff = Buffer.from([0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]);
const body = Buffer.concat([Buffer.from('Exif\0\0'), tiff]);
const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255]), body]);
const at = jpg[2] === 0xff && jpg[3] === 0xe0 ? 4 + jpg.readUInt16BE(4) : 2; // after SOI (and JFIF if present)
writeFileSync(fileURLToPath(new URL('./sideways-photo.jpg', import.meta.url)), Buffer.concat([jpg.subarray(0, at), app1, jpg.subarray(at)]));
