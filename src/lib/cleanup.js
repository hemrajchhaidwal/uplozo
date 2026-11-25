// Cleans a photographed signature or thumb impression: white paper, dark ink, cropped tight.
// Pure canvas maths (no models): runs in the sandbox, nothing leaves the device.
//
// 1. Paper brightness is estimated per area (the brightest pixels of each block, smoothed), so shadows,
//    yellow paper and uneven light divide out.
// 2. Ink is what stays clearly darker than its paper; Otsu picks the cut, with a soft edge so strokes keep
//    their smooth outline.
// 3. Specks, the table and the paper's own edges are dropped; the rest is cropped with a small margin.

const WORK = 1600; // longest side we process at; plenty for any upload size portals ask for

function luma(r, g, b) { return 0.299 * r + 0.587 * g + 0.114 * b; }

/** Paper brightness at each pixel: max over 16x16 blocks, widened, blurred, sampled bilinearly. */
function paper(L, w, h) {
  const S = 16, gw = Math.ceil(w / S), gh = Math.ceil(h / S);
  let g = new Float32Array(gw * gh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((y / S) | 0) * gw + ((x / S) | 0);
    if (L[y * w + x] > g[i]) g[i] = L[y * w + x];
  }
  // widen (max of neighbours) so blocks fully covered by a thick stroke still see paper
  const grow = (a) => { const o = new Float32Array(a.length); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < gh && xx >= 0 && xx < gw && a[yy * gw + xx] > m) m = a[yy * gw + xx]; } o[y * gw + x] = m; } return o; };
  const blur = (a) => { const o = new Float32Array(a.length); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < gh && xx >= 0 && xx < gw) { s += a[yy * gw + xx]; n++; } } o[y * gw + x] = s / n; } return o; };
  g = blur(blur(grow(g)));
  const B = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(gh - 1, Math.max(0, (y + 0.5) / S - 0.5)), y0 = fy | 0, y1 = Math.min(gh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(gw - 1, Math.max(0, (x + 0.5) / S - 0.5)), x0 = fx | 0, x1 = Math.min(gw - 1, x0 + 1), tx = fx - x0;
      const a = g[y0 * gw + x0] * (1 - tx) + g[y0 * gw + x1] * tx, b = g[y1 * gw + x0] * (1 - tx) + g[y1 * gw + x1] * tx;
      B[y * w + x] = Math.max(1, a * (1 - ty) + b * ty);
    }
  }
  return B;
}

/** Ruled notebook lines are light blue-grey (about 0.6-0.8 of the paper), far lighter than pen ink. If the pixels below the cut
 *  split into a dark pen group and a much larger light group, cut between them so the lines go to paper. */
function skipRuling(N, T) {
  const dark = [];
  for (let p = 0; p < N.length; p++) if (N[p] < T) dark.push(N[p]);
  if (dark.length < 50) return T;
  const t2 = otsu(Float32Array.from(dark));
  let lo = 0, nLo = 0, hi = 0, nHi = 0;
  for (const v of dark) if (v < t2) { lo += v; nLo++; } else { hi += v; nHi++; }
  if (!nLo || !nHi) return T;
  return lo / nLo < 0.35 && hi / nHi > 0.55 && nHi > nLo * 2 && t2 > 0.3 ? t2 : T;
}

function otsu(v) {
  const hist = new Float64Array(256);
  for (let i = 0; i < v.length; i++) hist[Math.min(255, (v[i] * 255) | 0)]++;
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, t = 200;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue;
    const wF = v.length - wB; if (!wF) break;
    sB += i * hist[i];
    const mB = sB / wB, mF = (sum - sB) / wF, between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; t = i; }
  }
  return t / 255;
}

/** Connected ink regions (8-neighbour). Returns per-pixel labels and per-label boxes and areas. */
function regions(mask, w, h) {
  const lab = new Int32Array(w * h), boxes = [null];
  const stack = new Int32Array(w * h);
  let n = 0;
  for (let p = 0; p < w * h; p++) {
    if (!mask[p] || lab[p]) continue;
    n++;
    let sp = 0, area = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    stack[sp++] = p; lab[p] = n;
    while (sp) {
      const q = stack[--sp], qx = q % w, qy = (q / w) | 0;
      area++; if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = qx + dx, ny = qy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const r = ny * w + nx;
        if (mask[r] && !lab[r]) { lab[r] = n; stack[sp++] = r; }
      }
    }
    boxes.push({ area, x0, y0, x1, y1 });
  }
  return { lab, boxes };
}

/**
 * @param {ImageBitmap|OffscreenCanvas} src
 * @param {{aspect?:number, outW?:number}} [opts] aspect = target width/height (the result is padded with white to
 *   it); outW = the width the file will end up at, so thin strokes can be thickened to stay readable
 * @returns {{canvas: OffscreenCanvas, changed: boolean}|null} null when no ink could be found
 */
export function cleanInk(src, opts = {}) {
  const s = Math.min(1, WORK / Math.max(src.width, src.height));
  const w = Math.max(1, Math.round(src.width * s)), h = Math.max(1, Math.round(src.height * s));
  const c = new OffscreenCanvas(w, h);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); // transparent signatures sit on white
  x.drawImage(src, 0, 0, w, h);
  const img = x.getImageData(0, 0, w, h), d = img.data;
  const L = new Float32Array(w * h);
  for (let i = 0, p = 0; p < w * h; p++, i += 4) L[p] = luma(d[i], d[i + 1], d[i + 2]);
  const B = paper(L, w, h);
  const N = new Float32Array(w * h);
  for (let p = 0; p < w * h; p++) N[p] = Math.min(1, L[p] / B[p]);

  // The cut between ink and paper. Clean scans give a clear gap; keep the cut sensible either way.
  let T = Math.min(0.82, Math.max(0.45, otsu(N)));
  T = skipRuling(N, T);
  const mask = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) mask[p] = N[p] < T ? 1 : 0;
  const { lab, boxes } = regions(mask, w, h);
  const edge = 0.15;
  // The paper's outline against the table (or a frame around it): long and thin near the photo's edge, or a
  // ring around nearly the whole photo that is mostly empty inside.
  const outline = boxes.map((b, id) => {
    if (!b) return false;
    const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
    const nearEdge = b.x1 < w * edge || b.x0 > w * (1 - edge) || b.y1 < h * edge || b.y0 > h * (1 - edge);
    const wide = bw > w * 0.8 && bh > h * 0.8;
    const sparse = b.area < bw * bh * 0.25;
    if ((bw > w * 0.5 || bh > h * 0.5) && (nearEdge || (wide && sparse))) return true;
    // Dim paper on a dark table: the sheet's outline is a thin ring that doesn't reach the photo's edge.
    return bw > w * 0.5 && bh > h * 0.5 && sparse && thinRing(lab, id, b, w);
  });
  let biggest = 0, big = 0;
  for (let i = 1; i < boxes.length; i++) if (!outline[i] && boxes[i].area > biggest) { biggest = boxes[i].area; big = i; }
  if (!biggest) return null;
  const keep = new Uint8Array(boxes.length);
  for (let i = 1; i < boxes.length; i++) {
    const b = boxes[i];
    const speck = b.area < Math.max(12, biggest * 0.004);
    const touches = b.x0 === 0 || b.y0 === 0 || b.x1 === w - 1 || b.y1 === h - 1;
    keep[i] = speck || outline[i] || (touches && i !== big) ? 0 : 1;
  }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 1; i < boxes.length; i++) if (keep[i]) {
    const b = boxes[i];
    x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1);
  }
  if (x1 < 0) return null;

  // Soft edge: fully white above hi, full ink below lo, smooth between.
  const lo = T * 0.8, hi = Math.min(0.97, T + (1 - T) * 0.45);
  const ink = 22;
  for (let p = 0, i = 0; p < w * h; p++, i += 4) {
    let v = 255;
    const l = lab[p];
    // Pixels next to kept strokes keep their soft edge; everything else becomes paper.
    if ((l && keep[l]) || (!l && N[p] < hi && near(lab, keep, p, w, h))) {
      const n = N[p];
      v = n <= lo ? ink : n >= hi ? 255 : Math.round(ink + (255 - ink) * ((n - lo) / (hi - lo)));
    }
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  // Small fields (140 x 60) shrink a signature 5-10 times; thin pen lines would fade to grey. Thicken the ink
  // first so strokes are still about 2 px wide in the file the portal gets.
  if (opts.outW) {
    const cropW = x1 - x0 + 1 + 2 * Math.max(6, Math.round((y1 - y0 + 1) * 0.08));
    const f = Math.min(1, opts.outW / cropW);
    const sw = strokeWidth(d, w, h);
    const r = sw ? Math.ceil((2.2 / f - sw) / 2) : 0;
    if (r > 0) thicken(d, w, h, Math.min(r, 12));
  }
  x.putImageData(img, 0, 0);

  // Crop with a margin of 8% of the signature's height (at least 6 px), then pad to the field's shape.
  const m = Math.max(6, Math.round((y1 - y0 + 1) * 0.08));
  const cx0 = Math.max(0, x0 - m), cy0 = Math.max(0, y0 - m), cx1 = Math.min(w - 1, x1 + m), cy1 = Math.min(h - 1, y1 + m);
  let cw = cx1 - cx0 + 1, ch = cy1 - cy0 + 1, ow = cw, oh = ch;
  if (opts.aspect) { if (cw / ch < opts.aspect) ow = Math.round(ch * opts.aspect); else oh = Math.round(cw / opts.aspect); }
  const out = new OffscreenCanvas(ow, oh);
  const o = out.getContext('2d');
  o.fillStyle = '#fff'; o.fillRect(0, 0, ow, oh);
  o.drawImage(c, cx0, cy0, cw, ch, Math.round((ow - cw) / 2), Math.round((oh - ch) / 2), cw, ch);
  out.close = () => { out.width = 0; out.height = 0; };
  return { canvas: out, changed: true };
}

/** True when nearly all of a region's pixels lie along the edge of its own box: the outline of a sheet, not a signature. */
function thinRing(lab, id, b, w) {
  const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1, m = Math.max(4, Math.round(0.06 * Math.min(bw, bh)));
  let on = 0;
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
    if (lab[y * w + x] !== id) continue;
    if (x - b.x0 < m || b.x1 - x < m || y - b.y0 < m || b.y1 - y < m) on++;
  }
  return on >= b.area * 0.85;
}

function near(lab, keep, p, w, h) {
  const x = p % w, y = (p / w) | 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    const l = lab[ny * w + nx];
    if (l && keep[l]) return true;
  }
  return false;
}

/** Typical stroke width: the median length of dark runs along rows. */
function strokeWidth(d, w, h) {
  const runs = [];
  for (let y = 0; y < h; y += 2) {
    let run = 0;
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4] < 128) run++;
      else if (run) { runs.push(run); run = 0; }
    }
  }
  if (!runs.length) return 0;
  runs.sort((a, b) => a - b);
  return runs[runs.length >> 1];
}

/** Grey-level dilation of the ink (a min filter, rows then columns) by r pixels. */
function thicken(d, w, h, r) {
  const g = new Uint8ClampedArray(w * h), t = new Uint8ClampedArray(w * h);
  for (let p = 0; p < w * h; p++) g[p] = d[p * 4];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 255; for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) { const v = g[y * w + k]; if (v < m) m = v; } t[y * w + x] = m; }
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) { let m = 255; for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) { const v = t[k * w + x]; if (v < m) m = v; } g[y * w + x] = m; }
  for (let p = 0; p < w * h; p++) d[p * 4] = d[p * 4 + 1] = d[p * 4 + 2] = g[p];
}
