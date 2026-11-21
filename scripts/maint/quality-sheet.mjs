// Turns a quality-review folder (made by QUALITY_OUT=<folder> node tests/e2e/portals.mjs) into one picture of every
// before/after pair, and prints a table the Maintainer reads before judging the results by eye.
//   node scripts/maint/quality-sheet.mjs <folder>
// Writes <folder>/sheet.png and <folder>/summary.md. Needs pdftoppm and pdftotext (poppler-utils) for PDFs.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join, extname } from 'node:path';

const dir = process.argv[2];
if (!dir || !existsSync(join(dir, 'quality.json'))) { console.error('Usage: node scripts/maint/quality-sheet.mjs <folder with quality.json>'); process.exit(2); }
const items = JSON.parse(readFileSync(join(dir, 'quality.json'), 'utf8'));

const run = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: 'buffer', maxBuffer: 64 << 20 }); } catch { return null; } };
// A picture of the file for the sheet: images as they are, the first page of a PDF, nothing for HEIC (Chromium can't show it).
function picture(file) {
  const p = join(dir, file), e = extname(file).toLowerCase();
  if (e === '.jpg' || e === '.jpeg' || e === '.png') return `data:image/${e === '.png' ? 'png' : 'jpeg'};base64,` + readFileSync(p).toString('base64');
  if (e === '.pdf') {
    const out = join(dir, '.page-' + file);   // pdftoppm adds .png
    run('pdftoppm', ['-png', '-r', '50', '-f', '1', '-l', '1', '-singlefile', p, out]);
    return existsSync(out + '.png') ? 'data:image/png;base64,' + readFileSync(out + '.png').toString('base64') : null;
  }
  return null;
}
// For PDFs: how much of the original's text is still readable as text after the fix (a scan has none either way).
function textKept(before, after) {
  if (extname(before).toLowerCase() !== '.pdf' || extname(after).toLowerCase() !== '.pdf') return null;
  const t = (f) => String(run('pdftotext', ['-q', join(dir, f), '-']) || '').replace(/\s+/g, '');
  const a = t(before), b = t(after);
  return a.length ? Math.round((Math.min(b.length, a.length) / a.length) * 100) : null;
}

const rows = items.map((it) => ({ ...it, textKept: textKept(it.before, it.after), pb: picture(it.before), pa: picture(it.after) }));
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const html = `<!doctype html><meta charset=utf-8><style>
body{font:13px system-ui,sans-serif;margin:16px;background:#fff;color:#111;width:1100px}
.row{display:grid;grid-template-columns:260px 1fr 1fr;gap:12px;align-items:center;border-top:1px solid #ddd;padding:10px 0}
img{max-width:100%;max-height:220px;border:1px solid #ccc;background:repeating-conic-gradient(#eee 0 25%,#fff 0 50%) 0 0/16px 16px}
.na{color:#888;font-style:italic}.bad{color:#b00020;font-weight:600}h1{font-size:18px}
</style><h1>Uplozo quality review: before (left) and after (right)</h1>
${rows.map((r) => `<div class=row><div><b>${esc(r.id)}</b><br>${esc(r.field)}<br>${r.kbBefore} KB → ${r.kbAfter} KB, ${esc(r.type)}
${r.ssim != null ? `<br>detail kept: <span class="${r.ssim < 0.88 ? 'bad' : ''}">${r.ssim}</span>` : ''}${r.textKept != null ? `<br>PDF text kept: <span class="${r.textKept < 95 ? 'bad' : ''}">${r.textKept}%</span>` : ''}
<br><small>${esc(r.card)}</small></div>
<div>${r.pb ? `<img src="${r.pb}">` : `<span class=na>${esc(r.before)} (can't be shown here)</span>`}</div>
<div>${r.pa ? `<img src="${r.pa}">` : `<span class=na>${esc(r.after)}</span>`}</div></div>`).join('')}`;

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1140, height: 800 } });
await page.setContent(html, { waitUntil: 'load' });
await page.screenshot({ path: join(dir, 'sheet.png'), fullPage: true });
await browser.close();

const md = ['| Field | Before → after | Type | Detail kept | PDF text kept |', '|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.id} | ${r.kbBefore} → ${r.kbAfter} KB | ${r.type} | ${r.ssim ?? '-'} | ${r.textKept != null ? r.textKept + '%' : '-'} |`)].join('\n');
writeFileSync(join(dir, 'summary.md'), md + '\n');
console.log(md + `\n\nSheet: ${join(dir, 'sheet.png')} (look at it: faces centred and big enough, signatures readable, PDF text sharp).`);
