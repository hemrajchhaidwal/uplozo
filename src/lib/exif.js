// When a photo was taken, from its EXIF data (JPEG APP1, or the Exif item inside a HEIC). Pure byte reading:
// nothing else in the EXIF block (camera, place) is looked at or kept.

/** @returns {string|null} 'YYYY-MM-DD' */
export function takenDate(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const end = Math.min(b.length - 14, 1024 * 1024);
  for (let i = 0; i < end; i++) {
    // "Exif\0\0" followed by a TIFF header ("II*\0" or "MM\0*")
    if (b[i] !== 0x45 || b[i + 1] !== 0x78 || b[i + 2] !== 0x69 || b[i + 3] !== 0x66 || b[i + 4] || b[i + 5]) continue;
    const t = i + 6;
    const le = b[t] === 0x49 && b[t + 1] === 0x49 && b[t + 2] === 0x2a && b[t + 3] === 0;
    const be = b[t] === 0x4d && b[t + 1] === 0x4d && b[t + 2] === 0 && b[t + 3] === 0x2a;
    if (!le && !be) continue;
    const d = readTiff(b, t, le);
    if (d) return d;
  }
  return null;
}

function readTiff(b, t, le) {
  const u16 = (o) => (le ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]);
  const u32 = (o) => (le ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0 : ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0);
  const ok = (o, n) => o >= 0 && o + n <= b.length;
  const ascii = (o, n) => { let s = ''; for (let k = 0; k < n && b[o + k]; k++) s += String.fromCharCode(b[o + k]); return s; };
  const tags = (ifd) => {
    const out = {};
    const at = t + ifd;
    if (!ok(at, 2)) return out;
    const n = u16(at);
    for (let k = 0; k < n && k < 400; k++) {
      const e = at + 2 + k * 12;
      if (!ok(e, 12)) break;
      const tag = u16(e), type = u16(e + 2), count = u32(e + 4);
      if (type === 2 && count >= 19) { const o = t + u32(e + 8); if (ok(o, 19)) out[tag] = ascii(o, 19); }
      else if (type === 4 || type === 13) out[tag] = u32(e + 8);
    }
    return out;
  };
  const ifd0 = tags(u32(t + 4));
  const sub = ifd0[0x8769] ? tags(ifd0[0x8769]) : {};
  const raw = sub[0x9003] || sub[0x9004] || ifd0[0x0132];
  const m = typeof raw === 'string' && raw.match(/^(\d{4}):(\d{2}):(\d{2})/);
  if (!m || m[1] === '0000') return null;
  return m[1] + '-' + m[2] + '-' + m[3];
}
