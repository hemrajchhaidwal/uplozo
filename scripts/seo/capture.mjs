// Records a REAL fix on an Uplozo page, the way a visitor on a phone does it, for the demo Reels (reel-demo.mjs):
// phone-size screenshots of each step (1-empty, 2-file, 3-preset, 4-busy, 5-done.png), where the file, the preset
// chip, the button, the result and the preview sit on screen (boxes.json, screenshot pixels), the fixed file
// (fixed.jpg) and the result line (result.txt, e.g. "355 KB → 20 KB · 746 × 358 px").
//   node scripts/seo/capture.mjs <built site dir> <out dir> <file> [page] [preset id]
import { chromium } from 'playwright';
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

export async function capture({ root = 'dist-site', out, file, page = '/exams/jee-main/', preset }) {
  mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, r) => {
    let p = join(root, decodeURIComponent(q.url.split('?')[0]));
    if (!p.startsWith(join(root))) { r.statusCode = 403; return r.end(); }
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
    if (!existsSync(p)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', TYPES[extname(p)] || 'application/octet-stream'); r.end(readFileSync(p));
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const pg = await ctx.newPage();
    await pg.goto(base + page); await pg.waitForSelector('#uz-file', { state: 'attached' });
    await pg.evaluate(() => document.fonts.ready);
    const shot = (n) => pg.screenshot({ path: join(out, n + '.png') });
    const boxes = {};
    const box = async (k, sel) => { const r = await pg.locator(sel).first().boundingBox(); if (r) boxes[k] = { x: r.x * 3, y: r.y * 3, w: r.width * 3, h: r.height * 3 }; };
    await pg.evaluate(() => { document.querySelector('.tool').scrollIntoView({ block: 'start' }); window.scrollBy(0, -60); });
    await pg.waitForTimeout(300); await shot('1-empty');
    preset = preset || await pg.locator('input[name="uz-p"]').first().getAttribute('value');
    await pg.setInputFiles('#uz-file', file); await pg.waitForTimeout(500); await shot('2-file');
    await box('file', '.uz-files li'); await box('chip', 'input[value="' + preset + '"] + span'); await box('go', '#uz-go');
    await pg.check('input[value="' + preset + '"]', { force: true }); await pg.waitForTimeout(300); await shot('3-preset');
    await pg.click('#uz-go'); await pg.waitForTimeout(80); await shot('4-busy');
    await pg.waitForSelector('#uz-dl', { timeout: 90000 }); await pg.waitForTimeout(500);
    await pg.evaluate(() => { document.querySelector('.uz-done').scrollIntoView({ block: 'start' }); window.scrollBy(0, -40); });
    await pg.waitForTimeout(400); await shot('5-done'); await box('result', '.uz-done'); await box('preview', '.uz-prev');
    const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#uz-dl')]); await dl.saveAs(join(out, 'fixed.jpg'));
    writeFileSync(join(out, 'boxes.json'), JSON.stringify(boxes, null, 1));
    const text = await pg.evaluate(() => document.querySelector('.uz-done').innerText.replace(/\s+/g, ' '));
    writeFileSync(join(out, 'result.txt'), text);
    return { preset, boxes, ...parseResult(text) };
  } finally { await b.close(); srv.close(); }
}

// "✓ Ready 355 KB → 20 KB · 746 × 358 px Download …" → { before: "355 KB", after: "20 KB", px: "746 × 358 px" }
export function parseResult(text) {
  const m = String(text).match(/([\d.,]+\s?[KM]B)\s*→\s*([\d.,]+\s?[KM]B)(?:\s*·\s*(\d+\s*×\s*\d+\s*px))?/);
  return m ? { before: m[1].replace(/\s?([KM]B)/, ' $1'), after: m[2].replace(/\s?([KM]B)/, ' $1'), px: m[3] || '' } : { before: '', after: '', px: '' };
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const [root, out, file, page, preset] = process.argv.slice(2);
  const r = await capture({ root, out, file, page, preset });
  console.log(r.before + ' → ' + r.after + (r.px ? ' · ' + r.px : '') + '  (preset ' + r.preset + ')');
}
