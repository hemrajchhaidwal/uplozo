// Prints the text of an official notice PDF, so the Maintainer can read upload limits from it.
//   node scripts/maint/pdf-text.mjs <https URL of the PDF> [max characters, default 60000]
// Only official Indian domains (gov.in, nic.in, ac.in, edu.in, res.in, ibps.in), up to 25 MB. Needs pdftotext (poppler-utils).
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const OFFICIAL = ['gov.in', 'nic.in', 'ac.in', 'edu.in', 'res.in', 'ibps.in'];
export function officialUrl(u) {
  let url; try { url = new URL(u); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  const h = url.hostname.toLowerCase();
  return OFFICIAL.some((d) => h === d || h.endsWith('.' + d)) ? url : null;
}

async function main() {
  const [u, max = '60000'] = process.argv.slice(2);
  const url = officialUrl(u);
  if (!url) { console.error('Only https links on official domains: ' + OFFICIAL.join(', ')); process.exit(2); }
  const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(90000), headers: { 'user-agent': 'Mozilla/5.0 (uplozo-maintainer; reads exam notices)' } });
  if (!r.ok) { console.error('HTTP ' + r.status); process.exit(1); }
  if (!officialUrl(r.url)) { console.error('Redirected off the official site: ' + r.url); process.exit(1); }
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > 25 * 1024 * 1024) { console.error('PDF larger than 25 MB'); process.exit(1); }
  if (buf.subarray(0, 5).toString() !== '%PDF-') { console.error('Not a PDF (' + (r.headers.get('content-type') || 'unknown type') + ')'); process.exit(1); }
  const dir = mkdtempSync(join(tmpdir(), 'pdf-'));
  try {
    writeFileSync(join(dir, 'a.pdf'), buf);
    const text = execFileSync('pdftotext', ['-layout', join(dir, 'a.pdf'), '-'], { maxBuffer: 64 * 1024 * 1024 }).toString();
    const out = text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
    console.log(`[${url.href} · ${Math.round(buf.length / 1024)} KB · ${out.length} characters]\n`);
    console.log(out.slice(0, Number(max) || 60000));
    if (out.length > Number(max)) console.log(`\n[cut at ${max} characters: search with a larger limit if needed]`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
if (import.meta.url === 'file://' + process.argv[1]) await main();
