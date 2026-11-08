// Builds the unpacked extension into dist/. No remote code: everything ships in the package.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, copyFileSync, existsSync } from 'node:fs';

import { readFileSync, writeFileSync } from 'node:fs';

const TEST = process.argv.includes('--test');
// --ask: the "ask per site" variant. No access to any site until the user allows it from the popup.
const ASK = process.argv.includes('--ask');
// --dev: the copy loaded in your own Chrome for live testing before publishing ("Uplozo DEV": test hooks on, reports off).
const DEV = process.argv.includes('--dev');
const OUT = DEV ? 'dist-dev' : (ASK ? 'dist-ask' : 'dist') + (TEST ? '-test' : '');
// Where reports go and community rules come from. Tests use a local stand-in; override with UPLOZO_API=...
const API = TEST ? 'http://localhost:8125' : process.env.UPLOZO_API || 'https://api.uplozo.globlly.com';
const DEFINE = { UPLOZO_API: JSON.stringify(API), UPLOZO_DEV: DEV ? 'true' : 'false', ...(TEST ? { SHADOW_MODE: '"open"' } : {}) };
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT + '/vendor', { recursive: true });

await build({
  entryPoints: { 'main-world': 'src/main-world.js', background: 'src/background.js', offscreen: 'src/offscreen.js', sandbox: 'src/sandbox.js', popup: 'src/popup.js', options: 'src/options.js', welcome: 'src/welcome.js', feedback: 'src/feedback.js' },
  bundle: true,
  format: 'iife',
  target: 'chrome116',
  outdir: OUT,
  define: DEFINE,
  minifySyntax: true,      // drops dead code such as the DEV-only test hooks; names and layout stay readable
  minify: false,          // readable for Chrome Web Store review
  legalComments: 'inline',
  logLevel: 'warning',
});
// The content script can be injected twice (registered, then again into an open tab in the ask build).
// The guard keeps a second copy from catching the first copy's own hand-over events.
await build({
  entryPoints: { content: 'src/content.js' },
  bundle: true, format: 'iife', target: 'chrome116', outdir: OUT,
  define: DEFINE,
  minifySyntax: true,      // drops dead code such as the DEV-only test hooks; names and layout stay readable
  minify: false, legalComments: 'inline', logLevel: 'warning',
  banner: { js: 'if (!globalThis.__uplozoContent) { globalThis.__uplozoContent = true;' },
  footer: { js: '}' },
});

cpSync('src/static', OUT, { recursive: true });
copyFileSync('node_modules/libheif-js/libheif-wasm/libheif-bundle.js', OUT + '/vendor/libheif-bundle.js');
copyFileSync('node_modules/libheif-js/libheif-wasm/LICENSE', OUT + '/vendor/LICENSE-libheif.txt');
copyFileSync('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', OUT + '/vendor/pdf.worker.mjs');
copyFileSync('node_modules/pdfjs-dist/LICENSE', OUT + '/vendor/LICENSE-pdfjs.txt');
// On-device photo help (face finding, white background): MediaPipe's wasm runtime. Models are in src/static/models.
copyFileSync('node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js', OUT + '/vendor/vision_wasm_internal.js');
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
if (!existsSync('dist/icons/128.png')) console.warn('icons missing: run node scripts/icons.mjs');
console.log('built ' + OUT + '/');
