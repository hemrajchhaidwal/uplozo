// Big files cross extension messaging in parts. Chrome refuses a single message over 64 MiB, and files travel as
// base64 (a third bigger), so anything over INLINE_MAX goes in CHUNK-sized parts and is joined on the other side.
export const CHUNK = 8 * 1024 * 1024;
export const INLINE_MAX = 16 * 1024 * 1024;

export const chunkCount = (size) => Math.max(1, Math.ceil(size / CHUNK));

/** Join parts back into one array of exactly `size` bytes; throws when a part is missing or the size is wrong. */
export function joinChunks(parts, size) {
  const out = new Uint8Array(size);
  let at = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p) throw new Error('part ' + i + ' missing');
    if (at + p.length > size) throw new Error('parts add up to more than ' + size + ' bytes');
    out.set(p, at);
    at += p.length;
  }
  if (at !== size) throw new Error('parts add up to ' + at + ' of ' + size + ' bytes');
  return out;
}

/**
 * Parts in flight, in memory only. Entries left behind (a tab closed mid-way) are dropped after `ttl`.
 * put/take for files coming in; keep/part for results going out.
 */
export function partStore(ttl = 10 * 60 * 1000, now = () => Date.now()) {
  const inbox = new Map();
  const outbox = new Map();
  const sweep = () => {
    const t = now();
    for (const m of [inbox, outbox]) for (const [k, v] of m) if (t - v.at > ttl) m.delete(k);
  };
  return {
    put(id, index, total, bytes) {
      sweep();
      if (typeof id !== 'string' || !Number.isInteger(index) || !Number.isInteger(total) || index < 0 || index >= total) throw new Error('bad part');
      let e = inbox.get(id);
      if (!e) { e = { parts: new Array(total), at: now() }; inbox.set(id, e); }
      e.parts[index] = bytes;
      e.at = now();
    },
    take(id, size) {
      const e = inbox.get(id);
      if (!e) throw new Error('file parts not found');
      inbox.delete(id);
      return joinChunks(e.parts, size);
    },
    keep(bytes) {
      sweep();
      const id = 'r' + now().toString(36) + Math.random().toString(36).slice(2, 10);
      outbox.set(id, { bytes, at: now() });
      return { ref: id, size: bytes.length, parts: chunkCount(bytes.length) };
    },
    part(id, index) {
      const e = outbox.get(id);
      if (!e) throw new Error('result parts not found');
      const n = chunkCount(e.bytes.length);
      const out = e.bytes.subarray(index * CHUNK, Math.min(e.bytes.length, (index + 1) * CHUNK));
      if (index >= n - 1) outbox.delete(id); else e.at = now();
      return out;
    },
    drop(id) { inbox.delete(id); outbox.delete(id); },
    get sizes() { return { inbox: inbox.size, outbox: outbox.size }; },
  };
}
