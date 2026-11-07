// Image quality: how close is the fixed file to what it should look like at its new size?
// SSIM (structural similarity) on brightness, 0 to 1. 1 = identical.
// Pure functions on pixel arrays, so they run in Node tests and in the converter.

/** RGBA bytes -> luma (0..255) as Float32Array. */
export function toLuma(rgba, w, h) {
  const out = new Float32Array(w * h);
  for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
  return out;
}

/**
 * Mean SSIM over 8x8 windows (stride 4) of two same-size luma images.
 * @returns {number} 0..1
 */
export function ssim(a, b, w, h) {
  const C1 = (0.01 * 255) ** 2, C2 = (0.03 * 255) ** 2;
  const win = Math.max(2, Math.min(8, w, h)), step = Math.max(1, win >> 1);
  let sum = 0, n = 0;
  for (let y = 0; y + win <= h; y += step) {
    for (let x = 0; x + win <= w; x += step) {
      let ma = 0, mb = 0;
      for (let yy = 0; yy < win; yy++) for (let xx = 0; xx < win; xx++) { const k = (y + yy) * w + x + xx; ma += a[k]; mb += b[k]; }
      const N = win * win; ma /= N; mb /= N;
      let va = 0, vb = 0, cov = 0;
      for (let yy = 0; yy < win; yy++) for (let xx = 0; xx < win; xx++) {
        const k = (y + yy) * w + x + xx, da = a[k] - ma, db = b[k] - mb;
        va += da * da; vb += db * db; cov += da * db;
      }
      va /= N - 1; vb /= N - 1; cov /= N - 1;
      sum += ((2 * ma * mb + C1) * (2 * cov + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2));
      n++;
    }
  }
  return n ? Math.max(0, Math.min(1, sum / n)) : 1;
}

/** Plain words for a score. */
export function qualityWords(score) {
  if (score == null) return null;
  if (score >= 0.95) return { level: 'good', text: 'Looks the same' };
  if (score >= 0.88) return { level: 'ok', text: 'Slightly softer' };
  return { level: 'poor', text: 'Visibly softer' };
}

// Below this, the card warns before uploading. Calibrated so JPEG quality ~10 and worse is flagged.
export const QUALITY_WARN = 0.88;
