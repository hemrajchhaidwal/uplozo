// Image conversion. Runs in the sandboxed converter page (canvas + WASM), never on the page.
import { toLuma, ssim } from './quality.js';
import { t } from './i18n.js';

const ENCODABLE = ['image/jpeg', 'image/png', 'image/webp'];
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export function isHeic(mime, name) {
  return /image\/hei[cf]/i.test(mime || '') || /\.(heic|heif)$/i.test(name || '');
}

let heifModule = null;
function heif() {
  // libheif-bundle.js is loaded by offscreen.html and exposes a factory as `libheif`.
  if (!heifModule) heifModule = self.libheif();
  return heifModule;
}

/** Decode any supported image to an ImageBitmap, with EXIF orientation applied. */
export async function decode(bytes, mime, name) {
  if (isHeic(mime, name)) {
    const lib = heif();
    const decoder = new lib.HeifDecoder();
    const images = decoder.decode(bytes);
    if (!images || !images.length) throw Object.assign(new Error(t('heicUnreadable')), { code: 'heicUnreadable' });
    const img = images[0];
    const w = img.get_width(), h = img.get_height();
    // Decode synchronously (the library's display() waits on a timer, which Chrome throttles in hidden pages).
    const k = lib.heif_js_decode_image2(img.handle, lib.heif_colorspace.heif_colorspace_RGB, lib.heif_chroma.heif_chroma_interleaved_RGBA);
    if (!k || k.code) throw Object.assign(new Error(t('heicUnreadable')), { code: 'heicUnreadable' });
    const data = new Uint8ClampedArray(w * h * 4);
    for (const ch of k.channels) {
      if (ch.id !== lib.heif_channel.heif_channel_interleaved) continue;
      if (ch.stride === ch.width * 4) data.set(ch.data);
      else for (let row = 0; row < ch.height; row++) data.set(ch.data.slice(row * ch.stride, row * ch.stride + ch.width * 4), row * ch.width * 4);
    }
    lib.heif_image_release(k.image);
    // A canvas works anywhere an ImageBitmap does, and putImageData is synchronous (createImageBitmap gets throttled).
    const c = new OffscreenCanvas(w, h);
    c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0);
    c.close = () => { c.width = 0; c.height = 0; };
    img.free && img.free();
    return c;
  }
  return createImageBitmap(new Blob([bytes], { type: mime || 'image/jpeg' }), { imageOrientation: 'from-image' });
}

/** Which format to write: keep the original if allowed, else JPEG if allowed, else the first allowed encodable type. */
export function pickType(rule, mime, name) {
  const allowed = (rule.types || []).filter((t) => ENCODABLE.includes(t));
  const cur = isHeic(mime, name) ? null : mime;
  if (!rule.types || !rule.types.length) return cur && ENCODABLE.includes(cur) ? cur : 'image/jpeg';
  if (cur && allowed.includes(cur)) return cur;
  if (allowed.includes('image/jpeg')) return 'image/jpeg';
  return allowed[0] || null;
}

function fitsPixels(w, h, px) {
  if (!px) return true;
  if (px.mode === 'max') return w <= px.width && h <= px.height;
  if (px.mode === 'min') return w >= px.width && h >= px.height;
  return w === px.width && h === px.height;
}

function fitsSize(bytes, kb) {
  if (!kb) return true;
  const k = bytes / 1024;
  return (kb.min == null || k >= kb.min) && (kb.max == null || k <= kb.max);
}

/** Target canvas size and source crop for the rule. */
export function plan(srcW, srcH, px) {
  if (!px) return { sx: 0, sy: 0, sw: srcW, sh: srcH, w: srcW, h: srcH };
  if (px.mode === 'max') {
    const s = Math.min(1, px.width / srcW, px.height / srcH);
    return { sx: 0, sy: 0, sw: srcW, sh: srcH, w: Math.max(1, Math.round(srcW * s)), h: Math.max(1, Math.round(srcH * s)) };
  }
  if (px.mode === 'min') {
    const s = Math.max(1, px.width / srcW, px.height / srcH);
    return { sx: 0, sy: 0, sw: srcW, sh: srcH, w: Math.round(srcW * s), h: Math.round(srcH * s) };
  }
  // exact: crop to the target shape around the centre, then scale
  const want = px.width / px.height, have = srcW / srcH;
  let sw = srcW, sh = srcH;
  if (have > want) sw = Math.round(srcH * want); else sh = Math.round(srcW / want);
  return { sx: Math.round((srcW - sw) / 2), sy: Math.round((srcH - sh) / 2), sw, sh, w: px.width, h: px.height };
}

/** High-quality downscale: halve step by step, then a final pass. */
export function draw(bmp, p, flatten) {
  let src = bmp, sx = p.sx, sy = p.sy, sw = p.sw, sh = p.sh;
  while (sw / 2 >= p.w && sh / 2 >= p.h) {
    const c = new OffscreenCanvas(Math.round(sw / 2), Math.round(sh / 2));
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
    src = c; sx = 0; sy = 0; sw = c.width; sh = c.height;
  }
  const out = new OffscreenCanvas(p.w, p.h);
  const ctx = out.getContext('2d');
  if (flatten) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, p.w, p.h); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, sx, sy, sw, sh, 0, 0, p.w, p.h);
  return out;
}

// Chrome throttles async work in hidden pages (each convertToBlob waits ~1 s there), so in a document we
// encode synchronously with toDataURL on a regular canvas. Workers/tests without a document use convertToBlob.
const docCanvas = new WeakMap();
function asDocCanvas(src) {
  let c = docCanvas.get(src);
  if (!c) {
    c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
    docCanvas.set(src, c);
  }
  return c;
}
function dataUrlBytes(url) {
  const b64 = url.slice(url.indexOf(',') + 1);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function encode(canvas, type, quality) {
  if (typeof document !== 'undefined' && document.createElement) {
    return dataUrlBytes(asDocCanvas(canvas).toDataURL(type, quality));
  }
  const blob = await canvas.convertToBlob({ type, quality });
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Grow a JPEG to a minimum size without touching a pixel, by adding a comment (COM) segment.
 * Portals that demand e.g. "at least 10 KB" for a tiny signature only check the byte count.
 */
export function padJpeg(bytes, targetBytes) {
  const need = targetBytes - bytes.length;
  if (need <= 0) return bytes;
  const segs = [];
  let left = need;
  while (left > 0) {
    const body = Math.min(65533, Math.max(1, left - 4));
    const seg = new Uint8Array(body + 4);
    seg[0] = 0xff; seg[1] = 0xfe; seg[2] = ((body + 2) >> 8) & 0xff; seg[3] = (body + 2) & 0xff;
    seg.fill(0x20, 4);
    segs.push(seg);
    left -= seg.length;
  }
  const total = bytes.length + segs.reduce((a, s) => a + s.length, 0);
  const out = new Uint8Array(total);
  out.set(bytes.subarray(0, 2), 0); // SOI
  let o = 2;
  for (const s of segs) { out.set(s, o); o += s.length; }
  out.set(bytes.subarray(2), o);
  return out;
}

/** Encode, searching JPEG/WebP quality so the file lands inside the KB range. */
export async function encodeToRange(canvas, type, kb) {
  if (!kb) {
    const b = await encode(canvas, type, type === 'image/png' ? undefined : 0.9);
    return { bytes: b, quality: type === 'image/png' ? 1 : 0.9 };
  }
  if (type === 'image/png') {
    // PNG has no quality setting: if it's too big, the caller shrinks the pixels and tries again.
    const b = await encode(canvas, type);
    if (kb.max != null && b.length > kb.max * 1024 * 0.97) return null;
    if (kb.min != null && b.length < kb.min * 1024) return { bytes: b, quality: 1, tooSmall: true };
    return { bytes: b, quality: 1 };
  }
  const minB = kb.min != null ? kb.min * 1024 : 0;
  const maxB = kb.max != null ? kb.max * 1024 : Infinity;
  // Aim inside the range, a little under the max, so rounding on the portal's side never tips us over.
  const ceil = maxB === Infinity ? Infinity : maxB * 0.97;
  let lo = 0.3, hi = 0.95, best = null;
  const top = await encode(canvas, type, hi);
  if (top.length <= ceil) best = { bytes: top, quality: hi };
  else {
    for (let i = 0; i < 7; i++) {
      const q = (lo + hi) / 2;
      const b = await encode(canvas, type, q);
      if (b.length <= ceil) { best = { bytes: b, quality: q }; lo = q; } else hi = q;
    }
    if (!best) {
      const b = await encode(canvas, type, 0.3);
      if (b.length <= maxB) best = { bytes: b, quality: 0.3 };
    }
  }
  if (!best) return null; // too big even at the lowest quality: caller shrinks the pixels
  if (best.bytes.length < minB) {
    const full = await encode(canvas, type, 1.0);
    if (full.length >= minB && full.length <= maxB) return { bytes: full, quality: 1 };
    if (type === 'image/jpeg') {
      const target = Math.min(maxB * 0.97, minB * 1.05 + 512);
      return { bytes: padJpeg(full.length <= maxB ? full : best.bytes, Math.ceil(target)), quality: full.length <= maxB ? 1 : best.quality, padded: true };
    }
    return { ...best, tooSmall: true };
  }
  return best;
}

/** Draw any image source to a canvas no larger than `max` on its longest side. */
function small(src, w, h, max) {
  const s = Math.min(1, max / Math.max(w, h));
  const c = new OffscreenCanvas(Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/** SSIM between the reference canvas and the encoded bytes, measured at up to 1024 px (smaller hides artifacts). */
export async function measure(reference, bytes, type) {
  const out = await createImageBitmap(new Blob([bytes], { type }));
  const a = small(reference, reference.width, reference.height, 1024);
  const b = small(out, out.width, out.height, 1024);
  out.close();
  const w = a.width, h = a.height;
  const da = a.getContext('2d').getImageData(0, 0, w, h).data;
  const db = b.getContext('2d').getImageData(0, 0, w, h).data;
  return +ssim(toLuma(da, w, h), toLuma(db, w, h), w, h).toFixed(3);
}

async function thumb(bmp, max) {
  return encode(small(bmp, bmp.width, bmp.height, max), 'image/jpeg', 0.85);
}

function safeName(kind, type) {
  const base = kind === 'signature' ? 'signature' : kind === 'thumb' ? 'thumb' : kind === 'document' ? 'document' : 'photo';
  return base + '.' + EXT[type];
}

/**
 * Convert one image to fit a rule.
 * @returns {Promise<{ok:true, unchanged?:boolean, bytes?:Uint8Array, mime?:string, name?:string, report:object} | {ok:false, reason:string}>}
 */
export async function convertImage({ bytes, mime, name, rule }) {
  let type = pickType(rule, mime, name);
  // Under a size limit, a PNG photo almost always fits far better as JPEG. Switch when the field allows it.
  const jpegOk = !rule.types || !rule.types.length || rule.types.includes('image/jpeg');
  if (type === 'image/png' && rule.sizeKB && rule.sizeKB.max != null && jpegOk && bytes.length > rule.sizeKB.max * 1024) type = 'image/jpeg';
  if (!type) return { ok: false, code: 'noImages', reason: t('noImages') };
  const T = { start: performance.now() };
  const bmp = await decode(bytes, mime, name);
  T.decode = performance.now();
  const srcW = bmp.width, srcH = bmp.height;
  const report = { fromType: isHeic(mime, name) ? 'HEIC' : ((mime || '').split('/')[1] || 'file').replace('jpeg', 'jpg').toUpperCase(), fromBytes: bytes.length, fromW: srcW, fromH: srcH };

  // Already fine? Leave it alone.
  // HEIC is never treated as fine: almost no website accepts it.
  const typeOk = !isHeic(mime, name) && (!rule.types || !rule.types.length || rule.types.includes(mime));
  if (typeOk && fitsSize(bytes.length, rule.sizeKB) && fitsPixels(srcW, srcH, rule.pixels) && !rule.fallback) {
    bmp.close();
    return { ok: true, unchanged: true, report };
  }

  let p = plan(srcW, srcH, rule.pixels);
  // With only a size limit, start near the right pixel count instead of encoding a 12 MP photo over and over.
  // A JPEG at quality ~0.8 costs roughly 0.3 bytes per pixel for photos.
  // Very large images (panoramas, scans) are first brought under 24 megapixels so the canvas stays safe and fast.
  const MAX_PX = 24e6;
  if ((!rule.pixels || rule.pixels.mode === 'max') && p.w * p.h > MAX_PX) {
    const s = Math.sqrt(MAX_PX / (p.w * p.h));
    p = { ...p, w: Math.round(p.w * s), h: Math.round(p.h * s) };
  }
  if (rule.sizeKB && rule.sizeKB.max != null && (!rule.pixels || rule.pixels.mode === 'max')) {
    const budgetPx = (rule.sizeKB.max * 1024) / (type === 'image/png' ? 1.5 : 0.3);
    if (p.w * p.h > budgetPx) {
      const s = Math.max(0.05, Math.sqrt(budgetPx / (p.w * p.h)));
      p = { ...p, w: Math.max(64, Math.round(p.w * s)), h: Math.max(64, Math.round(p.h * s)) };
    }
  }
  const flatten = type === 'image/jpeg';
  let result = null, canvas = null;
  const floor = rule.pixels && rule.pixels.mode !== 'max' ? rule.pixels : null;
  let attempts = 0;
  for (let attempt = 0; attempt < 12; attempt++) {
    attempts++;
    canvas = draw(bmp, p, flatten);
    result = await encodeToRange(canvas, type, rule.sizeKB);
    if (result) break;
    if (rule.pixels && rule.pixels.mode === 'exact') break; // can't shrink pixels the portal fixed
    const nw = Math.round(p.w * 0.85), nh = Math.round(p.h * 0.85);
    if (floor && (nw < floor.width || nh < floor.height)) break;
    if (nw < 64 || nh < 64) break;
    p = { ...p, w: nw, h: nh };
  }
  if (!result) { bmp.close(); return { ok: false, code: 'imgTooBig', reason: t('imgTooBig', { max: rule.sizeKB.max }) }; }
  if (result.tooSmall) { bmp.close();  return { ok: false, code: 'imgTooSmall', reason: t('imgTooSmall', { min: rule.sizeKB.min, type: EXT[type].toUpperCase() }) }; }
  // Final check: never call a file "fixed" unless it really meets every limit.
  if (!fitsSize(result.bytes.length, rule.sizeKB)) { bmp.close(); return { ok: false, code: 'imgOutside', reason: t('imgOutside', { kb: Math.round(result.bytes.length / 1024), min: rule.sizeKB.min, max: rule.sizeKB.max }) }; }
  if (!fitsPixels(p.w, p.h, rule.pixels)) { bmp.close(); return { ok: false, code: 'imgPixels', reason: t('imgPixels', { w: rule.pixels.width, h: rule.pixels.height }) }; }
  if (rule.types && rule.types.length && !rule.types.includes(type)) { bmp.close(); return { ok: false, code: 'imgType', reason: t('imgType', { type: EXT[type].toUpperCase() }) }; }
  // Quality: compare the saved file with the ideal picture at the same size (before compression).
  T.encode = performance.now();
  let score = null;
  try { score = await measure(canvas, result.bytes, type); } catch { /* scoring is best effort */ }
  // A small preview of the original, so the card can show before and after (the page can't decode HEIC).
  let before = null;
  T.measure = performance.now();
  try { before = await thumb(bmp, 480); } catch { /* preview is best effort */ }
  bmp.close();
  T.thumb = performance.now();
  const timings = { decode: Math.round(T.decode - T.start), encode: Math.round(T.encode - T.decode), measure: Math.round(T.measure - T.encode), thumb: Math.round(T.thumb - T.measure) };
  return {
    ok: true,
    bytes: result.bytes,
    mime: type,
    name: safeName(rule.kind, type),
    before,
    report: { ...report, toType: EXT[type].toUpperCase(), toBytes: result.bytes.length, toW: p.w, toH: p.h, quality: result.quality, padded: !!result.padded, ssim: score, timings, attempts, shrunk: !rule.pixels || rule.pixels.mode !== 'exact' ? p.w < srcW : false },
  };
}
