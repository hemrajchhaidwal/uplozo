// Adds ?v=<content hash> to every local CSS and JS link in the built site's pages, so after a deploy no browser or
// Cloudflare cache can serve new pages with an old stylesheet or script (they keep the same file names and are cached
// for a day). Run at the end of scripts/build-site.mjs.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';

export function versionLinks(html, resolve) {
  return html.replace(/\b(src|href)="((?!https?:|\/\/|data:)[^"?#]+\.(?:css|js))"/g, (m, attr, url) => {
    const v = resolve(url);
    return v ? attr + '="' + url + '?v=' + v + '"' : m;
  });
}

export function versionAssets(root) {
  const cache = new Map();
  const hash = (file) => {
    if (!cache.has(file)) { let h = ''; try { h = createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 10); } catch {} cache.set(file, h); }
    return cache.get(file);
  };
  const walk = (d) => readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : f.endsWith('.html') ? [f] : []; });
  let n = 0;
  for (const f of walk(root)) {
    const html = readFileSync(f, 'utf8');
    const out = versionLinks(html, (url) => { const v = hash(url.startsWith('/') ? join(root, url) : join(dirname(f), url)); if (v) n++; return v; });
    if (out !== html) writeFileSync(f, out);
  }
  return n;
}
