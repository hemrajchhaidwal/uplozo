// Cards for fields inside frames are shown by the main page instead, so the outer page's own
// banners, cookie bars and overlays can't cover them, and they aren't clipped by a small frame.
//
//   frame content script --(chrome.runtime, via background)--> top frame content script: draw this card
//   top frame            --(chrome.runtime, via background)--> frame: the user pressed this button
//
// File bytes and card text only travel through the extension's own messaging. The field's position
// travels up the frame chain with window.postMessage, and that message holds nothing but a box and an id.
import { toB64, fromB64 } from '../lib/b64.js';

const ANCHOR = { __anchor: 1 };
const isEl = (v) => typeof Element !== 'undefined' && v instanceof Element;

// ---- Packing card arguments for messaging (JSON only) ----------------------------------

async function pack(v, fns) {
  if (typeof v === 'function') { fns.push(v); return { __fn: fns.length - 1 }; }
  if (isEl(v)) return ANCHOR;
  if (typeof Blob !== 'undefined' && v instanceof Blob) return { __blob: toB64(new Uint8Array(await v.arrayBuffer())), type: v.type, name: v.name || null };
  if (v instanceof ArrayBuffer) return { __bytes: toB64(new Uint8Array(v)) };
  if (ArrayBuffer.isView(v)) return { __bytes: toB64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
  if (Array.isArray(v)) return Promise.all(v.map((x) => pack(x, fns)));
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = await pack(x, fns);
    return out;
  }
  return v;
}

function unpack(v, makeFn, anchor) {
  if (Array.isArray(v)) return v.map((x) => unpack(x, makeFn, anchor));
  if (v && typeof v === 'object') {
    if ('__fn' in v) return makeFn(v.__fn);
    if (v.__anchor) return anchor;
    if ('__blob' in v) {
      const bytes = fromB64(v.__blob);
      return v.name ? new File([bytes], v.name, { type: v.type }) : new Blob([bytes], { type: v.type });
    }
    if ('__bytes' in v) return fromB64(v.__bytes);
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = unpack(x, makeFn, anchor);
    return out;
  }
  return v;
}

// ---- Where the field is, in the main page's coordinates ----------------------------------

function frameBox(source) {
  for (const f of document.querySelectorAll('iframe, frame')) {
    let w = null;
    try { w = f.contentWindow; } catch { /* detached */ }
    if (w && w === source) {
      const b = f.getBoundingClientRect(), cs = getComputedStyle(f);
      return { x: b.left + f.clientLeft + (parseFloat(cs.paddingLeft) || 0), y: b.top + f.clientTop + (parseFloat(cs.paddingTop) || 0) };
    }
  }
  return null;
}

const rects = new Map(); // top frame only: card id -> {left, top, right, bottom}
const rectWaiters = new Map();

/** Every frame runs this: add the child frame's offset and pass the box up, until the main page has it. */
export function relayRects() {
  window.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || typeof d !== 'object' || !d.__uplozoRect || typeof d.id !== 'string') return;
    const off = frameBox(e.source);
    if (!off) return;
    const r = d.__uplozoRect;
    const moved = { left: r.left + off.x, top: r.top + off.y, right: r.right + off.x, bottom: r.bottom + off.y };
    if (window === window.top) {
      rects.set(d.id, moved);
      const w = rectWaiters.get(d.id); if (w) { rectWaiters.delete(d.id); w(moved); }
      if (rects.size > 50) rects.delete(rects.keys().next().value);
    } else {
      try { window.parent.postMessage({ __uplozoRect: moved, id: d.id }, '*'); } catch { /* no parent */ }
    }
  }, true);
}

function rectFor(id, ms) {
  if (rects.has(id)) return Promise.resolve(rects.get(id));
  return new Promise((resolve) => {
    rectWaiters.set(id, resolve);
    setTimeout(() => { if (rectWaiters.get(id) === resolve) { rectWaiters.delete(id); resolve(null); } }, ms);
  });
}

// ---- Frame side: a stand-in with the same methods as the real card UI ----------------------------

const METHODS = ['working', 'fixed', 'confirm', 'stamp', 'password', 'readability', 'pages', 'retry', 'siteSaid', 'error'];

/**
 * @param {() => Promise<object>} getLocal makes the real in-frame UI, used if the main page can't show cards
 * @returns {object} the same API as createUI()
 */
export function createRemoteUI(getLocal) {
  let callbacks = [];
  let local = null; // set once the main page fails to answer; from then on this frame draws its own cards
  let queue = Promise.resolve();
  let lastAnchor = null;

  try {
    chrome.runtime.onMessage.addListener((msg) => {
      if (!msg || msg.type !== 'uplozo:cb') return false;
      const fn = callbacks[msg.fn];
      if (fn) {
        // A button on the main page's card was pressed: bring focus back to the field in this frame for keyboard users.
        if (lastAnchor && lastAnchor.isConnected) { try { lastAnchor.focus({ preventScroll: true }); } catch { /* fine */ } }
        fn(...(msg.args || []));
      }
      return false;
    });
  } catch { /* context gone */ }

  async function useLocal() { if (!local) local = await getLocal(); return local; }

  function send(method, args) {
    queue = queue.then(async () => {
      if (local) return local[method](...args);
      const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
      const anchor = args.find(isEl) || null;
      if (anchor) {
        lastAnchor = anchor;
        const b = anchor.getBoundingClientRect();
        try { window.parent.postMessage({ __uplozoRect: { left: b.left, top: b.top, right: b.right, bottom: b.bottom }, id }, '*'); } catch { /* no parent */ }
      }
      const fns = [];
      const packed = await pack(args, fns);
      if (method !== 'hide') callbacks = fns; // a new card replaces the old one's buttons
      let ok = false;
      try {
        const res = await Promise.race([
          chrome.runtime.sendMessage({ type: 'uplozo:card', id, method, args: packed }),
          new Promise((r) => setTimeout(() => r(null), 1500)),
        ]);
        ok = !!(res && res.ok);
      } catch { ok = false; }
      if (!ok && method !== 'hide') (await useLocal())[method](...args);
    }).catch(() => {});
    return queue;
  }

  const api = { hide: () => send('hide', []), focusCard: () => (local ? local.focusCard() : false), remote: true };
  METHODS.forEach((m) => { api[m] = (...args) => { send(m, args); }; });
  return api;
}

// ---- Main page side: draw cards that frames send ------------------------------------------

/** @param {() => Promise<object>} getUI the main page's own card UI */
export function hostRemoteCards(getUI) {
  try {
    chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
      if (!msg || msg.type !== 'uplozo:card' || window !== window.top) return false;
      (async () => {
        const ui = await getUI();
        if (msg.method === 'hide') { ui.hide(); reply({ ok: true }); return; }
        if (typeof ui[msg.method] !== 'function') { reply({ ok: false }); return; }
        const box = await rectFor(msg.id, 200);
        const anchor = box ? { getBoundingClientRect: () => ({ ...box, width: box.right - box.left, height: box.bottom - box.top }) } : null;
        // A button pressed here runs the frame's own handler, through the background page.
        const makeFn = (n) => (...args) => {
          chrome.runtime.sendMessage({ type: 'uplozo:cb', to: msg.from, fn: n, args: JSON.parse(JSON.stringify(args)) }).catch(() => {});
        };
        ui[msg.method](...unpack(msg.args, makeFn, anchor));
        reply({ ok: true });
      })().catch(() => reply({ ok: false }));
      return true;
    });
  } catch { /* context gone */ }
}
