// Builds the unpacked extension into dist/. No remote code: everything ships in the package.
import { build, transform } from 'esbuild';
import { cpSync, mkdirSync, rmSync, copyFileSync, existsSync } from 'node:fs';

import { readFileSync, writeFileSync } from 'node:fs';
import { checkReadable } from './scripts/check-readable.mjs';

const TEST = process.argv.includes('--test');
// --ask: the "ask per site" variant. No access to any site until the user allows it from the popup.
const ASK = process.argv.includes('--ask');
// --dev: the copy loaded in your own Chrome for live testing before publishing ("Uplozo DEV": test hooks on, reports off).
const DEV = process.argv.includes('--dev');
const OUT = DEV ? 'dist-dev' : (ASK ? 'dist-ask' : 'dist') + (TEST ? '-test' : '');
// Where reports go and community rules come from. Tests use a local stand-in; override with UPLOZO_API=...
const API = TEST ? 'http://localhost:8125' : process.env.UPLOZO_API || 'https://api.uplozo.globlly.com';
// The Chrome Web Store rejects code it can't read (the minified legacy pdf.js worker was flagged as obfuscated, 4 Dec 2026).
// So the extension uses pdf.js's modern build, which needs no polyfills (Chrome 119+), and ships every file readable.
// ExcelJS and JSZip point browsers at their .min builds; the "bare" and plain builds are the same code without
// polyfills and with readable layout.
const ALIAS = {
  'pdfjs-dist/legacy/build/pdf.mjs': 'pdfjs-dist/build/pdf.mjs',
  exceljs: 'exceljs/dist/exceljs.bare.js',
  jszip: 'jszip/dist/jszip.js',
};
const DEFINE = { UPLOZO_API: JSON.stringify(API), UPLOZO_DEV: DEV ? 'true' : 'false', ...(TEST ? { SHADOW_MODE: '"open"' } : {}) };
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT + '/vendor', { recursive: true });

await build({
  entryPoints: { 'main-world': 'src/main-world.js', background: 'src/background.js', offscreen: 'src/offscreen.js', sandbox: 'src/sandbox.js', popup: 'src/popup.js', options: 'src/options.js', welcome: 'src/welcome.js', feedback: 'src/feedback.js' },
  bundle: true,
  format: 'iife',
  target: 'chrome119',
  outdir: OUT,
  define: DEFINE,
  alias: ALIAS,
  minifySyntax: true,      // drops dead code such as the DEV-only test hooks; names and layout stay readable
  minify: false,          // readable for Chrome Web Store review
  legalComments: 'inline',
  logLevel: 'warning',
});
// The content script can be injected twice (registered, then again into an open tab in the ask build).
// The guard keeps a second copy from catching the first copy's own hand-over events.
await build({
  entryPoints: { content: 'src/content.js' },
  bundle: true, format: 'iife', target: 'chrome119', outdir: OUT,
  define: DEFINE, alias: ALIAS,
  minifySyntax: true,      // drops dead code such as the DEV-only test hooks; names and layout stay readable
  minify: false, legalComments: 'inline', logLevel: 'warning',
  banner: { js: 'if (!globalThis.__uplozoContent) { globalThis.__uplozoContent = true;' },
  footer: { js: '}' },
});

cpSync('src/static', OUT, { recursive: true });
// Third-party files are reprinted one statement per line, so a reviewer can read them.
const readable = async (from, to) => writeFileSync(to, (await transform(readFileSync(from, 'utf8'), { minify: false, legalComments: 'inline', format: from.endsWith('.mjs') ? 'esm' : undefined })).code);
await readable('node_modules/libheif-js/libheif-wasm/libheif-bundle.js', OUT + '/vendor/libheif-bundle.js');
copyFileSync('node_modules/libheif-js/libheif-wasm/LICENSE', OUT + '/vendor/LICENSE-libheif.txt');
copyFileSync('node_modules/pdfjs-dist/build/pdf.worker.mjs', OUT + '/vendor/pdf.worker.mjs');
copyFileSync('node_modules/pdfjs-dist/LICENSE', OUT + '/vendor/LICENSE-pdfjs.txt');
// On-device photo help (face finding, white background): MediaPipe's wasm runtime. Models are in src/static/models.
await readable('node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js', OUT + '/vendor/vision_wasm_internal.js');
copyFileSync('node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm', OUT + '/vendor/vision_wasm_internal.wasm');
writeFileSync(OUT + '/vendor/LICENSE-mediapipe.txt', 'MediaPipe Tasks Vision (@mediapipe/tasks-vision) and the models in models/ (BlazeFace short range, Selfie Segmenter)\nare by Google LLC, licensed under the Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0\n');
// Release builds get their version from the release workflow (next tag), so pull requests never edit it.
if (process.env.UPLOZO_VERSION) {
  if (!/^\d+\.\d+\.\d+$/.test(process.env.UPLOZO_VERSION)) throw new Error('UPLOZO_VERSION must look like 1.2.3');
  const m = JSON.parse(readFileSync(OUT + '/manifest.json', 'utf8'));
  m.version = process.env.UPLOZO_VERSION;
  writeFileSync(OUT + '/manifest.json', JSON.stringify(m, null, 2));
}
if (DEV) {
  const m = JSON.parse(readFileSync(OUT + '/manifest.json', 'utf8'));
  m.name = 'Uplozo DEV';
  m.description = 'Test copy of Uplozo for live checks before publishing. Not for everyday use.';
  writeFileSync(OUT + '/manifest.json', JSON.stringify(m, null, 2));
}
if (TEST && !ASK) {
  // Test build only: lets the browser tests inject a second copy of the content script.
  const m = JSON.parse(readFileSync(OUT + '/manifest.json', 'utf8'));
  m.permissions = [...new Set([...(m.permissions || []), 'scripting'])];
  writeFileSync(OUT + '/manifest.json', JSON.stringify(m, null, 2));
}
if (ASK) {
  const m = JSON.parse(readFileSync(OUT + '/manifest.json', 'utf8'));
  delete m.content_scripts;
  delete m.host_permissions;
  m.optional_host_permissions = ['<all_urls>'];
  m.permissions = [...new Set([...(m.permissions || []), 'scripting', 'activeTab'])];
  writeFileSync(OUT + '/manifest.json', JSON.stringify(m, null, 2));
}
const m = JSON.parse(readFileSync(OUT + '/manifest.json', 'utf8'));
m.minimum_chrome_version = '119';
writeFileSync(OUT + '/manifest.json', JSON.stringify(m, null, 2));
checkReadable(OUT);
if (!existsSync('dist/icons/128.png')) console.warn('icons missing: run node scripts/icons.mjs');
console.log('built ' + OUT + '/');
