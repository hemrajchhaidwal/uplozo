// Passport-style photo help: a white background and a face-centred crop. Runs on the device with Google's
// MediaPipe models, shipped inside the extension (models/, vendor/): no image ever leaves the computer.
import { FilesetResolver, FaceDetector, ImageSegmenter } from '@mediapipe/tasks-vision';

let ready = null;
const url = (p) => (globalThis.__uplozoAsset ? globalThis.__uplozoAsset(p) : new URL(p, self.location.href).href);

async function load(path) {
  const r = await fetch(url(path));
  if (!r.ok) throw new Error('model ' + path + ' ' + r.status);
  return new Uint8Array(await r.arrayBuffer());
}

/** Loads the models once per page. Throws if they can't be loaded; callers fall back to a plain resize. */
export function vision() {
  if (!ready) {
    ready = (async () => {
      const files = { wasmLoaderPath: url('vendor/vision_wasm_internal.js'), wasmBinaryPath: url('vendor/vision_wasm_internal.wasm') };
      const [faceModel, segModel] = await Promise.all([load('models/blaze_face_short_range.tflite'), load('models/selfie_segmenter.tflite')]);
      const face = await FaceDetector.createFromOptions(files, { baseOptions: { modelAssetBuffer: faceModel, delegate: 'CPU' }, runningMode: 'IMAGE', minDetectionConfidence: 0.5 });
      const seg = await ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetBuffer: segModel, delegate: 'CPU' }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false });
      return { face, seg };
    })();
    ready.catch(() => { ready = null; });
  }
  return ready;
}
// Keeps FilesetResolver in the bundle for callers that prefer it (and documents where the wasm lives).
export { FilesetResolver };

function small(src, max) {
  const s = Math.min(1, max / Math.max(src.width, src.height));
  const c = new OffscreenCanvas(Math.max(1, Math.round(src.width * s)), Math.max(1, Math.round(src.height * s)));
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return { c, s };
}

/**
 * The largest face, in source pixels: {x, y, w, h} (forehead to chin, cheek to cheek), or null.
 * @param {ImageBitmap|OffscreenCanvas} src
 */
export async function findFace(src) {
  const { face } = await vision();
  const { c, s } = small(src, 1024);
  const res = face.detect(c);
  const list = (res.detections || []).map((d) => d.boundingBox).filter(Boolean);
  if (!list.length) return null;
  const b = list.sort((a, b) => b.width * b.height - a.width * a.height)[0];
  return { x: b.originX / s, y: b.originY / s, w: b.width / s, h: b.height / s, count: list.length };
}

/**
 * Crop around the face so the head fills `fill` of the height (0.5-0.85), centred, with a little space above the
 * hair. Returns the crop box in source pixels for the target aspect (w/h), or null without a face.
 */
export function faceBox(face, W, H, aspect, fill = 0.62) {
  // The detector's box runs about eyebrows to chin; the whole head (hair to chin) is about 1.55 times as tall.
  const head = face.h * 1.55;
  let ch = head / fill, cw = ch * aspect;
  // A crop larger than the photo: shrink it to fit (the face then fills a bit more than asked).
  const k = Math.min(1, W / cw, H / ch);
  cw *= k; ch *= k;
  const cx = face.x + face.w / 2;
  const top = face.y + face.h - head; // top of the hair
  let x = cx - cw / 2;
  let y = top - (ch - head) * 0.4; // a little more space below the chin (shoulders) than above the hair
  x = Math.max(0, Math.min(W - cw, x)); y = Math.max(0, Math.min(H - ch, y));
  return { sx: Math.round(x), sy: Math.round(y), sw: Math.round(cw), sh: Math.round(ch) };
}

/**
 * Replace the background with white. Returns {canvas, changed}; changed is false when the background is
 * already white enough (nothing to do).
 */
export async function whiteBackground(src) {
  const { seg } = await vision();
  const { c } = small(src, 512);
  const res = seg.segment(c);
  const masks = res.confidenceMasks || [];
  const m = masks[0];
  if (!m) return { canvas: src, changed: false };
  const mw = m.width, mh = m.height, conf = m.getAsFloat32Array();
  // The person's mask as an alpha channel, then scaled to full size with smoothing (soft hair edges).
  const a = new OffscreenCanvas(mw, mh), ax = a.getContext('2d');
  const id = ax.createImageData(mw, mh);
  for (let i = 0; i < mw * mh; i++) { const v = Math.max(0, Math.min(1, (conf[i] - 0.15) / 0.7)); id.data[i * 4 + 3] = Math.round(v * 255); }
  ax.putImageData(id, 0, 0);
  masks.forEach((x) => x.close && x.close());

  // Is the background already white? Look at the source where the mask says "not person".
  const sx = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0, sum = 0, sat = 0;
  const am = ax.getImageData(0, 0, mw, mh).data;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const mi = (Math.min(mh - 1, Math.floor(y * mh / c.height)) * mw + Math.min(mw - 1, Math.floor(x * mw / c.width))) * 4 + 3;
    if (am[mi] > 40) continue;
    const i = (y * c.width + x) * 4, r = sx[i], g = sx[i + 1], b = sx[i + 2];
    sum += 0.299 * r + 0.587 * g + 0.114 * b; sat += Math.max(r, g, b) - Math.min(r, g, b); n++;
  }
  if (!n || (sum / n > 232 && sat / n < 18)) return { canvas: src, changed: false };

  const W = src.width, H = src.height;
  const out = new OffscreenCanvas(W, H), o = out.getContext('2d');
  // person layer = source masked by alpha; then white behind it
  o.drawImage(src, 0, 0);
  o.globalCompositeOperation = 'destination-in';
  o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high';
  o.filter = 'blur(' + Math.max(1, Math.round(W / 600)) + 'px)';
  o.drawImage(a, 0, 0, W, H);
  o.filter = 'none';
  o.globalCompositeOperation = 'destination-over';
  o.fillStyle = '#fff'; o.fillRect(0, 0, W, H);
  o.globalCompositeOperation = 'source-over';
  out.close = () => { out.width = 0; out.height = 0; };
  return { canvas: out, changed: true };
}
