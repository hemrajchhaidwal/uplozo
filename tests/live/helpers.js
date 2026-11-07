// Pasted into the W3Schools Tryit page (top frame) by the live tester through Claude in Chrome's JavaScript tool.
// Builds test photos in the page and "picks" them into fields inside the result frame, the way a real pick does.
window.UZ = {
  frameDoc: () => document.getElementById('iframeResult').contentDocument,
  frameWin: () => document.getElementById('iframeResult').contentWindow,
  async photo(name, w, h) {
    const d = UZ.frameDoc(), c = d.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#cfe3ee'); g.addColorStop(1, '#e8eef2'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#26547c'; x.beginPath(); x.ellipse(w / 2, h * 0.98, w * 0.42, h * 0.28, 0, 0, 7); x.fill();
    x.fillStyle = '#d6a07c'; x.beginPath(); x.ellipse(w / 2, h * 0.43, w * 0.2, h * 0.21, 0, 0, 7); x.fill();
    const img = x.getImageData(0, 0, w, h); for (let i = 0; i < img.data.length; i += 4) { const n = (Math.random() - 0.5) * 40; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; } x.putImageData(img, 0, 0);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95));
    return new File([blob], name, { type: 'image/jpeg' });
  },
  pick(id, file) {
    const inp = UZ.frameDoc().getElementById(id), dt = new DataTransfer();
    if (file) dt.items.add(file);
    inp.files = dt.files;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  },
  got: () => UZ.frameWin().got,
  // DEV copy commands: status | settings | backup | reset | restore | reload (src/background.js, DEV only;
  // they answer only on this W3Schools Try-it page)
  dev: (cmd, patch) => new Promise((resolve) => {
    addEventListener('message', function h(e) { if (e.data && e.data.__uplozoDevReply === cmd) { removeEventListener('message', h); resolve(e.data); } });
    postMessage({ __uplozoDev: cmd, patch }, '*');
    setTimeout(() => resolve({ ok: false, timeout: true }), 4000);
  }),
  card: () => !!document.querySelector('uplozo-card'),
  cardInFrame: () => !!UZ.frameDoc().querySelector('uplozo-card'),
};
'UZ ready';
