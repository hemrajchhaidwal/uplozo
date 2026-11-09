// Word (.docx) and Excel (.xlsx) to PDF, inside the offscreen document (an extension page with a real DOM).
// Nothing leaves the computer. The file is laid out as pages (Word: docx-preview; Excel: a table built from
// ExcelJS), each page is drawn to a canvas through an SVG snapshot, and the pages become a PDF under the field's
// limit. The text in the PDF is a picture of the page: forms only look at it, and this keeps fonts exact.
import { renderAsync } from 'docx-preview';
import ExcelJS from 'exceljs';
import { PDFDocument } from 'pdf-lib';

const PX_PER_PT = 96 / 72;
const A4 = { w: 595.28, h: 841.89 }; // points
const MAX_PAGES = 30;

function stage(width) {
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:-100000px;top:0;width:' + (width ? width + 'px' : 'auto') + ';background:#fff;';
  document.body.appendChild(host);
  return host;
}

const blobToDataUrl = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });

// Images inside the snapshot must be data: URLs (an SVG image can't load anything else).
async function inlineImages(root) {
  for (const img of root.querySelectorAll('img')) {
    if (img.src.startsWith('data:')) continue;
    try { img.src = await blobToDataUrl(await (await fetch(img.src)).blob()); } catch { img.removeAttribute('src'); }
  }
}

/** Draws one element (a page) to a canvas at `scale` device pixels per CSS pixel, with the given CSS rules. */
async function snapshot(el, css, w, h, scale) {
  const xml = new XMLSerializer().serializeToString(el);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><foreignObject x="0" y="0" width="100%" height="100%">' +
    '<div xmlns="http://www.w3.org/1999/xhtml" style="width:' + w + 'px;height:' + h + 'px;overflow:hidden;background:#fff"><style>' + css.replace(/<\/style/gi, '') + '</style>' + xml + '</div></foreignObject></svg>';
  const img = new Image();
  img.decoding = 'sync';
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

function jpeg(canvas, q) {
  const url = canvas.toDataURL('image/jpeg', q);
  const bin = atob(url.slice(url.indexOf(',') + 1));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Share of non-white pixels: a page that came out blank is a failed conversion, never handed to a form. */
function ink(canvas) {
  const s = 64, c = document.createElement('canvas'); c.width = s; c.height = s;
  const x = c.getContext('2d'); x.drawImage(canvas, 0, 0, s, s);
  const d = x.getImageData(0, 0, s, s).data; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 700) n++;
  return n / (s * s);
}

// ---- Word ---------------------------------------------------------------------------------------

const SYMBOL_BULLETS = { '\uf0b7': '\u2022', '\uf0a7': '\u25aa', '\uf0d8': '\u27a2', '\uf076': '\u2756', '\uf0fc': '\u2713', '\uf06f': '\u25e6', '\uf0a8': '\u25a1', '\uf0e8': '\u2794' };
export function plainBullets(css) {
  return css
    .replace(/[\uf020-\uf0ff]/g, (c) => SYMBOL_BULLETS[c] || '\u2022')
    .replace(/font-family:\s*['"]?(Symbol|Wingdings[^;'"]*)['"]?\s*;?/gi, '');
}

async function wordPages(bytes) {
  const host = stage();
  const styles = document.createElement('div');
  host.appendChild(styles);
  const body = document.createElement('div');
  host.appendChild(body);
  await renderAsync(new Blob([bytes]), body, styles, {
    inWrapper: false, ignoreWidth: false, ignoreHeight: false, breakPages: true, ignoreLastRenderedPageBreak: false,
    renderHeaders: true, renderFooters: true, renderFootnotes: true, renderEndnotes: true, useBase64URL: true, experimental: true,
  });
  // Pictures never wider than the page's text area (some apps save them far larger than the page).
  const fit = document.createElement('style');
  fit.textContent = 'section.docx img, section.docx svg, section.docx div:has(> img), section.docx div:has(> svg) { max-width: 100% !important; height: auto !important; }';
  styles.appendChild(fit);
  // List bullets in Word use Symbol/Wingdings characters, which most computers can't draw: use real bullets.
  for (const st of host.querySelectorAll('style')) st.textContent = plainBullets(st.textContent);
  await inlineImages(body);
  try { await document.fonts.ready; } catch { /* fonts are best effort */ }
  const css = [...host.querySelectorAll('style')].map((s) => s.textContent).join('\n');
  const pages = [];
  for (const sec of body.querySelectorAll('section.docx')) {
    sec.style.margin = '0'; sec.style.boxShadow = 'none';
    // A file without a page size (made by some apps) gets A4 with 2 cm margins.
    if (sec.getBoundingClientRect().width < 400) { sec.style.width = '794px'; sec.style.padding = '76px'; sec.style.boxSizing = 'border-box'; }
    const cs = getComputedStyle(sec);
    const w = Math.ceil(sec.getBoundingClientRect().width);
    const ph = Math.ceil(parseFloat(cs.minHeight) > 300 ? parseFloat(cs.minHeight) : w * 297 / 210);
    const padT = parseFloat(cs.paddingTop) || 0, padB = parseFloat(cs.paddingBottom) || 0;
    const H = Math.ceil(sec.getBoundingClientRect().height);
    if (H <= ph * 1.02) { pages.push({ el: sec, w, h: ph }); continue; }
    // Word only marks page breaks it has drawn itself; a long section is split here, between paragraphs,
    // table rows or pictures, with the page margins repeated on every page.
    const top = sec.getBoundingClientRect().top;
    const cuts = [...sec.querySelectorAll('p, tr, img, h1, h2, h3, h4, li')].map((e) => Math.round(e.getBoundingClientRect().top - top)).filter((y) => y > padT).sort((a, b) => a - b);
    let y = 0, first = true;
    while (y < H - padB - 2 && pages.length < MAX_PAGES) {
      const room = first ? ph - padB : ph - padT - padB;
      let end = y + room;
      const fit = cuts.filter((c) => c > y + room * 0.5 && c <= end);
      if (fit.length && end < H - padB) end = fit[fit.length - 1];
      const page = document.createElement('div');
      page.style.cssText = 'width:' + w + 'px;height:' + ph + 'px;position:relative;overflow:hidden;background:#fff';
      const win = document.createElement('div');
      win.style.cssText = 'position:absolute;left:0;top:' + (first ? 0 : padT) + 'px;width:' + w + 'px;height:' + (end - y) + 'px;overflow:hidden';
      const clone = sec.cloneNode(true);
      clone.style.cssText += ';position:absolute;left:0;top:' + (-y) + 'px;margin:0;min-height:0';
      win.appendChild(clone); page.appendChild(win);
      pages.push({ el: page, w, h: ph });
      y = end; first = false;
    }
  }
  return { host, css, pages };
}

// ---- Excel --------------------------------------------------------------------------------------

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const argb = (c) => (c && typeof c.argb === 'string' && c.argb.length >= 6 ? '#' + c.argb.slice(-6) : null);

function cellCss(cell) {
  const s = [];
  const f = cell.font || {};
  if (f.bold) s.push('font-weight:700');
  if (f.italic) s.push('font-style:italic');
  if (f.underline) s.push('text-decoration:underline');
  if (f.size) s.push('font-size:' + Math.round(f.size * PX_PER_PT) + 'px');
  const fc = argb(f.color); if (fc && fc !== '#000000') s.push('color:' + fc);
  const fill = cell.fill && cell.fill.type === 'pattern' && cell.fill.pattern === 'solid' ? argb(cell.fill.fgColor) : null;
  if (fill) s.push('background:' + fill);
  const a = cell.alignment || {};
  const h = a.horizontal || (typeof cell.value === 'number' ? 'right' : null);
  if (h && h !== 'general') s.push('text-align:' + (h === 'centerContinuous' ? 'center' : h === 'distributed' || h === 'justify' ? 'justify' : h));
  if (a.vertical) s.push('vertical-align:' + (a.vertical === 'middle' ? 'middle' : a.vertical));
  if (a.wrapText) s.push('white-space:pre-wrap');
  const b = cell.border || {};
  for (const side of ['top', 'right', 'bottom', 'left']) {
    const e = b[side];
    if (e && e.style) s.push('border-' + side + ':' + (e.style === 'thick' ? 2 : 1) + 'px ' + (e.style === 'dashed' || e.style === 'dotted' ? e.style : 'solid') + ' ' + (argb(e.color) || '#000'));
  }
  return s.join(';');
}

async function excelPages(bytes) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes);
  const host = stage();
  const css = 'table{border-collapse:collapse;font-family:Calibri,Carlito,Arial,sans-serif;font-size:15px;color:#000;table-layout:fixed}' +
    'td{padding:2px 4px;overflow:hidden;white-space:nowrap;border:0.5px solid #d9d9d9;vertical-align:bottom;line-height:1.2}' +
    'h2{font:600 14px Arial,sans-serif;margin:0 0 6px;color:#333}';
  const pages = [];
  for (const ws of wb.worksheets) {
    if (ws.state && ws.state !== 'visible') continue;
    const maxR = Math.min(ws.actualRowCount ? ws.rowCount : 0, 3000), maxC = Math.min(ws.columnCount, 60);
    if (!maxR || !maxC) continue;
    // Last column and row that hold anything, so empty formatted areas don't make blank pages.
    let lastR = 0, lastC = 0;
    for (let r = 1; r <= maxR; r++) ws.getRow(r).eachCell({ includeEmpty: false }, (c, col) => { if (c.text !== '' && col <= maxC) { lastR = r; lastC = Math.max(lastC, col); } });
    if (!lastR) continue;
    const widths = [];
    for (let c = 1; c <= lastC; c++) { const col = ws.getColumn(c); widths.push(col.hidden ? 0 : Math.round(((col.width || 8.43) * 7 + 5))); }
    const covered = new Set();
    const span = new Map();
    for (const m of Object.values(ws._merges || {})) {
      const mm = m.model || m;
      if (!mm || !mm.top) continue;
      span.set(mm.top + ':' + mm.left, { rs: mm.bottom - mm.top + 1, cs: mm.right - mm.left + 1 });
      for (let r = mm.top; r <= mm.bottom; r++) for (let c = mm.left; c <= mm.right; c++) if (r !== mm.top || c !== mm.left) covered.add(r + ':' + c);
    }
    let html = '<table><colgroup>' + widths.map((w) => '<col style="width:' + w + 'px">').join('') + '</colgroup>';
    for (let r = 1; r <= lastR; r++) {
      const row = ws.getRow(r);
      if (row.hidden) continue;
      html += '<tr data-r="' + r + '"' + (row.height ? ' style="height:' + Math.round(row.height * PX_PER_PT) + 'px"' : '') + '>';
      for (let c = 1; c <= lastC; c++) {
        if (covered.has(r + ':' + c)) continue;
        const cell = row.getCell(c), sp = span.get(r + ':' + c);
        html += '<td' + (sp ? ' rowspan="' + sp.rs + '" colspan="' + Math.min(sp.cs, lastC - c + 1) + '"' : '') + ' style="' + cellCss(cell) + '">' + esc(cell.text) + '</td>';
      }
      html += '</tr>';
    }
    html += '</table>';
    const sheet = document.createElement('div');
    sheet.style.cssText = 'display:inline-block;padding:0;background:#fff';
    sheet.innerHTML = (wb.worksheets.length > 1 ? '<h2>' + esc(ws.name) + '</h2>' : '') + html;
    host.appendChild(sheet);
    // (No requestAnimationFrame: it never fires in the hidden offscreen page. Reading sizes lays the table out.)
    const tw = sheet.scrollWidth;
    // Portrait A4 if it fits, else landscape; wider than that is scaled down to the page width.
    const land = tw > (A4.w - 72) * PX_PER_PT;
    const pw = (land ? A4.h : A4.w) * PX_PER_PT, ph = (land ? A4.w : A4.h) * PX_PER_PT, m = 36 * PX_PER_PT;
    const scale = Math.min(1, (pw - 2 * m) / tw);
    const usable = (ph - 2 * m) / scale;
    // Break between rows, never through one.
    const rows = [...sheet.querySelectorAll('tr')].map((tr) => ({ top: tr.offsetTop + sheet.querySelector('table').offsetTop, h: tr.offsetHeight }));
    let start = 0;
    while (start < sheet.scrollHeight && pages.length < MAX_PAGES) {
      let end = start + usable;
      const cut = rows.filter((r) => r.top > start && r.top + r.h > end).map((r) => r.top)[0];
      if (cut && cut > start + 10) end = cut;
      const page = document.createElement('div');
      page.style.cssText = 'width:' + pw + 'px;height:' + ph + 'px;background:#fff;position:relative;overflow:hidden';
      const inner = document.createElement('div');
      inner.style.cssText = 'position:absolute;left:' + m + 'px;top:' + m + 'px;width:' + (tw + 2) + 'px;height:' + (end - start) + 'px;overflow:hidden;transform-origin:0 0;transform:scale(' + scale + ')';
      const clone = sheet.cloneNode(true);
      clone.style.cssText = 'display:block;margin-top:' + (-start) + 'px';
      inner.appendChild(clone);
      page.appendChild(inner);
      pages.push({ el: page, w: Math.round(pw), h: Math.round(ph) });
      start = end;
    }
  }
  return { host, css, pages };
}

/**
 * @param {{bytes:Uint8Array, name:string, rule:object}} job
 * @returns {Promise<object>} ok with PDF bytes, a page-1 picture for the preview, and a report; or ok:false with a code
 */
export async function officeToPdf({ bytes, name, rule }) {
  const kind = /\.xlsx$/i.test(name) ? 'excel' : 'word';
  let laid;
  try { laid = kind === 'excel' ? await excelPages(bytes) : await wordPages(bytes); }
  catch { return { ok: false, code: 'officeUnreadable' }; }
  const { host, css, pages } = laid;
  try {
    if (!pages.length) return { ok: false, code: 'officeEmpty' };
    const maxB = rule.sizeKB && rule.sizeKB.max != null ? rule.sizeKB.max * 1024 : 1024 * 1024;
    const maxPages = rule.pages || null;
    if (maxPages && pages.length > maxPages) return { ok: false, code: 'officeTooManyPages', pages: pages.length, maxPages };
    // Draw every page once at 150 DPI (sharp text), then find the quality and size that fit the limit.
    const shots = [];
    for (const p of pages) shots.push({ c: await snapshot(p.el, css, p.w, p.h, 150 / 96), wPt: p.w / PX_PER_PT, hPt: p.h / PX_PER_PT });
    if (ink(shots[0].c) < 0.002) return { ok: false, code: 'officeBlank' };
    const thumbC = document.createElement('canvas');
    const tS = Math.min(1, 480 / shots[0].c.width);
    thumbC.width = Math.round(shots[0].c.width * tS); thumbC.height = Math.round(shots[0].c.height * tS);
    thumbC.getContext('2d').drawImage(shots[0].c, 0, 0, thumbC.width, thumbC.height);
    const thumb = jpeg(thumbC, 0.85);
    const overhead = 2000 + shots.length * 600;
    for (const s of [1, 0.8, 0.66, 0.5, 0.4]) {
      const per = (maxB * 0.95 - overhead) / shots.length;
      const out = await PDFDocument.create();
      let ok = true, minQ = 1;
      for (const sh of shots) {
        let c = sh.c;
        if (s < 1) { c = document.createElement('canvas'); c.width = Math.round(sh.c.width * s); c.height = Math.round(sh.c.height * s); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(sh.c, 0, 0, c.width, c.height); }
        let best = null, lo = 0.2, hi = 0.9;
        const top = jpeg(c, hi);
        if (top.length <= per) best = { b: top, q: hi };
        else for (let k = 0; k < 6; k++) { const q = (lo + hi) / 2, b = jpeg(c, q); if (b.length <= per) { best = { b, q }; lo = q; } else hi = q; }
        if (!best) { ok = false; break; }
        minQ = Math.min(minQ, best.q);
        out.addPage([sh.wPt, sh.hPt]).drawImage(await out.embedJpg(best.b), { x: 0, y: 0, width: sh.wPt, height: sh.hPt });
      }
      if (!ok) continue;
      out.setTitle(name.replace(/\.[^.]+$/, ''));
      out.setProducer('Uplozo'); out.setCreator('Uplozo');
      const pdf = new Uint8Array(await out.save({ useObjectStreams: true }));
      if (pdf.length > maxB) continue;
      return {
        ok: true, bytes: pdf, mime: 'application/pdf', name: name.replace(/\.[^.]+$/, '') + '.pdf', thumb,
        report: { fromType: kind === 'excel' ? 'XLSX' : 'DOCX', toType: 'PDF', fromBytes: bytes.length, toBytes: pdf.length, toPages: shots.length, how: 'office-to-pdf', dpi: Math.round(150 * s), quality: minQ, cleaned: ['officePdf'], ink: +ink(shots[0].c).toFixed(3) },
      };
    }
    return { ok: false, code: 'officePdfTooBig', max: Math.round(maxB / 1024), pages: shots.length };
  } finally {
    host.remove();
  }
}
