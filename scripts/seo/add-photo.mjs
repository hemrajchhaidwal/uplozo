// Finds and adds a free-licence photo from Pexels (https://www.pexels.com/license/) for a tool or exam page, so new
// pages get their own picture without anyone picking one by hand. Used by the Monday SEO run; needs the free
// PEXELS_KEY secret (https://www.pexels.com/api/).
//
//   node scripts/seo/add-photo.mjs search "student passport photo phone"
//        → 8 portrait candidates: id, Pexels' description, and a small preview saved to photo-candidates/<id>.jpg
//          (look at them before choosing: no logos, brand names, readable text, uniforms of a real exam body, or
//          children)
//   node scripts/seo/add-photo.mjs add <id> --exam <slug> | --tool <slug> [--alt "English alt"] [--alt-hi "हिन्दी"]
//        → site/media/photos/<id>.webp (760 × 950) and site/content/photos/<id>.webp (1000 px, for share images),
//          and the entries in site/content/photos.mjs
// Images are resized and converted in Playwright's Chromium (no extra packages).
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

// Adds the photo to site/content/photos.mjs: its alt texts in PHOTOS, and the page → photo entry in EXAM_PHOTO / TOOL_PHOTO.
export function updatePhotos(s, id, en, hi, map, slug) {
  const q = (t) => "'" + String(t).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  if (!s.includes("'" + id + "':")) s = s.replace(/(export const PHOTOS = \{[\s\S]*?)\n\};/, (m, body) => body + '\n  ' + q(id) + ': { en: ' + q(en) + ', hi: ' + q(hi) + ' },\n};');
  return s.replace(new RegExp('(export const ' + map + ' = \\{)([^}]*)(\\};)'), (m, a, body, c) => {
    const entries = body.split(',').map((x) => x.trim()).filter(Boolean).filter((x) => !x.startsWith(q(slug) + ':'));
    entries.push(q(slug) + ': ' + q(id));
    return a + ' ' + entries.join(', ') + ' ' + c;
  });
}

const main = import.meta.url === 'file://' + process.argv[1];
const KEY = process.env.PEXELS_KEY;
const [cmd, arg, ...rest] = main ? process.argv.slice(2) : [];
const opt = (name) => { const i = rest.indexOf('--' + name); return i >= 0 ? rest[i + 1] : null; };
const die = (m) => { console.error(m); process.exit(1); };
if (main && !KEY) die('PEXELS_KEY is not set: add the free key from https://www.pexels.com/api/ as a repository secret. Reuse a photo already in site/content/photos.mjs instead.');
const api = async (path) => {
  const r = await fetch((process.env.PEXELS_API || 'https://api.pexels.com/v1/') + path, { headers: { authorization: KEY } });
  if (!r.ok) die('Pexels answered ' + r.status + ': ' + (await r.text()).slice(0, 200));
  return r.json();
};
const bytes = async (url) => Buffer.from(await (await fetch(url)).arrayBuffer());

if (!main) { /* imported by the tests */ } else if (cmd === 'search') {
  if (!arg) die('Usage: search "<what the photo should show>"');
  const j = await api('search?per_page=8&orientation=portrait&size=medium&query=' + encodeURIComponent(arg));
  mkdirSync('photo-candidates', { recursive: true });
  for (const p of j.photos || []) {
    writeFileSync('photo-candidates/' + p.id + '.jpg', await bytes(p.src.medium));
    console.log(p.id + '\t' + (p.alt || '(no description)') + '\tphoto-candidates/' + p.id + '.jpg');
  }
  if (!(j.photos || []).length) console.log('Nothing found; try simpler words.');
} else if (cmd === 'add') {
  const id = String(arg || '').replace(/\D/g, '');
  const exam = opt('exam'), tool = opt('tool');
  if (!id || (!exam && !tool)) die('Usage: add <id> --exam <slug> | --tool <slug> [--alt "..."] [--alt-hi "..."]');
  const p = await api('photos/' + id);
  const src = 'data:image/jpeg;base64,' + (await bytes(p.src.large2x || p.src.original)).toString('base64');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const out = await page.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const draw = (w, h, crop) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (crop) { const r = w / h; if (sw / sh > r) { sw = sh * r; sx = (img.naturalWidth - sw) / 2; } else { sh = sw / r; sy = (img.naturalHeight - sh) / 2; } }
      g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      return c.toDataURL('image/webp', crop ? 0.7 : 0.78).split(',')[1];
    };
    const s = Math.min(1, 1000 / img.naturalWidth);
    return { page: draw(760, 950, true), share: draw(Math.round(img.naturalWidth * s), Math.round(img.naturalHeight * s), false) };
  }, src);
  await browser.close();
  writeFileSync('site/media/photos/' + id + '.webp', Buffer.from(out.page, 'base64'));
  writeFileSync('site/content/photos/' + id + '.webp', Buffer.from(out.share, 'base64'));

  const f = 'site/content/photos.mjs';
  const en = opt('alt') || p.alt || 'Photo';
  writeFileSync(f, updatePhotos(readFileSync(f, 'utf8'), id, en, opt('alt-hi') || en, exam ? 'EXAM_PHOTO' : 'TOOL_PHOTO', exam || tool));
  console.log('Added Pexels photo ' + id + ' (' + en + ') for ' + (exam ? 'exam ' + exam : 'tool ' + tool) + '. Pexels page: ' + p.url);
} else die('Usage: search "<words>" | add <id> --exam <slug> | --tool <slug>');
