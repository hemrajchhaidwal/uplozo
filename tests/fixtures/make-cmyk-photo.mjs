// Makes cmyk-photo.jpg: a drawn head-and-shoulders picture (800x1000) saved as a 4-channel CMYK JPEG with an Adobe
// marker, like a scan from a print shop. Generated shapes only. A tiny baseline encoder with its own Huffman tables
// (no dependencies). Usage: node make-cmyk-photo.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const W = 800, H = 1000;
// --- picture, as RGB ---
const rgb = new Uint8Array(W * H * 3).fill(238);
const px = (x, y, c) => { const i = (y * W + x) * 3; rgb[i] = c[0]; rgb[i + 1] = c[1]; rgb[i + 2] = c[2]; };
const ell = (cx, cy, rx, ry, c, top) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (x - cx) / rx, dy = (y - cy) / ry; if (dx * dx + dy * dy <= 1 && (!top || y <= cy)) px(x, y, c); } };
ell(400, 1000, 340, 300, [47, 63, 86]);
ell(400, 470, 190, 245, [201, 151, 116]);
ell(400, 300, 200, 130, [42, 29, 23], true);
for (const dx of [-70, 70]) ell(400 + dx, 450, 24, 13, [34, 34, 34]);
ell(400, 590, 60, 12, [122, 59, 50]);
// --- RGB -> CMYK, stored inverted (Adobe convention) ---
const ch = [new Uint8Array(W * H), new Uint8Array(W * H), new Uint8Array(W * H), new Uint8Array(W * H)];
for (let i = 0; i < W * H; i++) {
  const r = rgb[i * 3] / 255, g = rgb[i * 3 + 1] / 255, b = rgb[i * 3 + 2] / 255, k = 1 - Math.max(r, g, b), d = 1 - k || 1;
  const c = (1 - r - k) / d, m = (1 - g - k) / d, y = (1 - b - k) / d;
  ch[0][i] = 255 - Math.round(c * 255); ch[1][i] = 255 - Math.round(m * 255); ch[2][i] = 255 - Math.round(y * 255); ch[3][i] = 255 - Math.round(k * 255);
}
// --- encoder ---
const ZZ = [0,1,8,16,9,2,3,10,17,24,32,25,18,11,4,5,12,19,26,33,40,48,41,34,27,20,13,6,7,14,21,28,35,42,49,56,57,50,43,36,29,22,15,23,30,37,44,51,58,59,52,45,38,31,39,46,53,60,61,54,47,55,62,63];
const Q = 6;
const dcSyms = [...Array(12).keys()];
const acSyms = [0x00, 0xf0]; for (let r = 0; r < 16; r++) for (let s = 1; s <= 10; s++) acSyms.push(r << 4 | s);
const dcCode = new Map(dcSyms.map((s, i) => [s, i])), acCode = new Map(acSyms.map((s, i) => [s, i])); // dc: 4-bit codes, ac: 8-bit codes
const out = []; let acc = 0, nb = 0;
const put = (v, n) => { for (let i = n - 1; i >= 0; i--) { acc = acc << 1 | (v >> i & 1); if (++nb === 8) { out.push(acc); if (acc === 255) out.push(0); acc = 0; nb = 0; } } };
const cat = (v) => { v = Math.abs(v); let n = 0; while (v) { n++; v >>= 1; } return n; };
const bits = (v, n) => v >= 0 ? v : v + (1 << n) - 1;
const cos = Array.from({ length: 8 }, (_, u) => Array.from({ length: 8 }, (_, x) => Math.cos((2 * x + 1) * u * Math.PI / 16) * (u ? 1 : Math.SQRT1_2) / 2));
const pred = [0, 0, 0, 0];
const block = (plane, bx, by, c) => {
  const f = new Float64Array(64), t = new Float64Array(64), q = new Int32Array(64);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) f[y * 8 + x] = plane[Math.min(H - 1, by * 8 + y) * W + Math.min(W - 1, bx * 8 + x)] - 128;
  for (let v = 0; v < 8; v++) for (let x = 0; x < 8; x++) { let s = 0; for (let y = 0; y < 8; y++) s += f[y * 8 + x] * cos[v][y]; t[v * 8 + x] = s; }
  for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) { let s = 0; for (let x = 0; x < 8; x++) s += t[v * 8 + x] * cos[u][x]; q[v * 8 + u] = Math.round(s / Q); }
  const dc = q[0] - pred[c]; pred[c] = q[0]; const n = cat(dc);
  put(dcCode.get(n), 4); if (n) put(bits(dc, n), n);
  let run = 0;
  for (let k = 1; k < 64; k++) {
    const v = q[ZZ[k]]; if (!v) { run++; continue; }
    while (run > 15) { put(acCode.get(0xf0), 8); run -= 16; }
    const s = Math.min(10, cat(v)); put(acCode.get(run << 4 | s), 8); put(bits(v, s), s); run = 0;
  }
  if (run) put(acCode.get(0x00), 8);
};
const seg = (m, d) => [0xff, m, (d.length + 2) >> 8, (d.length + 2) & 255, ...d];
const head = [0xff, 0xd8, ...seg(0xee, [65, 100, 111, 98, 101, 0, 100, 0, 0, 0, 0, 0])]; // Adobe, transform 0 = CMYK
head.push(...seg(0xdb, [0, ...ZZ.map(() => Q)]));
head.push(...seg(0xc0, [8, H >> 8, H & 255, W >> 8, W & 255, 4, 1, 0x11, 0, 2, 0x11, 0, 3, 0x11, 0, 4, 0x11, 0]));
head.push(...seg(0xc4, [0x00, 0, 0, 0, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...dcSyms])); // 12 codes of length 4
const acCounts = Array(16).fill(0); acCounts[7] = acSyms.length; // all of length 8
head.push(...seg(0xc4, [0x10, ...acCounts, ...acSyms]));
head.push(...seg(0xda, [4, 1, 0, 2, 0, 3, 0, 4, 0, 0, 63, 0]));
for (let by = 0; by < Math.ceil(H / 8); by++) for (let bx = 0; bx < Math.ceil(W / 8); bx++) for (let c = 0; c < 4; c++) block(ch[c], bx, by, c);
if (nb) put(0x7f, 8 - nb);
writeFileSync(fileURLToPath(new URL('./cmyk-photo.jpg', import.meta.url)), Buffer.from([...head, ...out, 0xff, 0xd9]));
