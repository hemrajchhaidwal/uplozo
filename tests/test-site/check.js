// The "website's" own checks: what a portal would do with the file it receives.
window.__results = {};
async function inspect(file) {
  let w = 0, h = 0, dpi = null;
  try { const b = await createImageBitmap(file); w = b.width; h = b.height; } catch {}
  // The DPI written in a JPEG's JFIF header (units 1 = dots per inch), as some portals check it.
  try { const x = new Uint8Array(await file.slice(0, 20).arrayBuffer()); if (x[2] === 0xff && x[3] === 0xe0 && x[6] === 0x4a && x[13] === 1) dpi = (x[14] << 8) | x[15]; } catch {}
  return { name: file.name, type: file.type, kb: +(file.size / 1024).toFixed(1), w, h, dpi };
}
function verdict(info, rule) {
  const errs = [];
  if (rule.types && !rule.types.includes(info.type)) errs.push('type');
  if (rule.min != null && info.kb < rule.min) errs.push('too small');
  if (rule.max != null && info.kb > rule.max) errs.push('too big');
  if (rule.w && (info.w !== rule.w || info.h !== rule.h)) errs.push('pixels');
  if (rule.maxW && (info.w > rule.maxW || info.h > rule.maxH)) errs.push('pixels');
  if (rule.minW && (info.w < rule.minW || info.h < rule.minH)) errs.push('pixels');
  if (rule.square && info.w !== info.h) errs.push('not square');
  if (rule.dpi && info.dpi !== rule.dpi) errs.push('dpi');
  return errs;
}
async function record(id, files, rule, how) {
  const info = await inspect(files[0]);
  const errs = verdict(info, rule);
  window.__results[id] = { ...info, how, accepted: !errs.length, errs, count: files.length };
  const out = document.getElementById(id + '-out');
  if (out) out.textContent = (errs.length ? 'Rejected (' + errs.join(', ') + ')' : 'Accepted') + ': ' + info.name + ' ' + info.type + ' ' + info.kb + ' KB ' + info.w + 'x' + info.h;
}
document.querySelectorAll('[data-check]').forEach((el) => {
  const rule = JSON.parse(el.dataset.check);
  const id = el.id;
  if (el.tagName === 'INPUT') {
    // Like many portals, read the file in the change handler.
    el.addEventListener('change', () => el.files.length && record(id, el.files, rule, 'change'));
  } else {
    el.addEventListener('dragover', (e) => e.preventDefault());
    el.addEventListener('drop', (e) => { e.preventDefault(); record(id, e.dataTransfer.files, rule, 'drop'); });
  }
});
// A React-style app reading files at the document level in the capture phase.
document.addEventListener('change', (e) => {
  if (e.target.id === 'react') window.__results.reactSawFirst = window.__results.reactSawFirst || e.target.files[0].name;
}, true);
