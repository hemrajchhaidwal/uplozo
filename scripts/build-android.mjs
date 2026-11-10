// Builds the screen and converter for the Android app into android/app/src/main/assets/www/.
// Same converter code as the Chrome extension; nothing is downloaded at run time (the converter pages are offline).
//   app.js     the screen: small, built for old WebViews (Chrome 61), so it always opens
//   engine.js  the converter: pdf.js, pdf-lib, MediaPipe, Office; needs a WebView of Chrome 80 or newer
//   ../inject/page.js  runs in websites opened in Uplozo’s browser, to read upload fields’ limits
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, copyFileSync, writeFileSync } from 'node:fs';

const OUT = 'android/app/src/main/assets/www';
rmSync(OUT, { recursive: true, force: true });
rmSync('android/app/src/main/assets/inject', { recursive: true, force: true });
mkdirSync(OUT + '/vendor', { recursive: true });

const common = { bundle: true, format: 'iife', outdir: OUT, minifySyntax: true, minifyWhitespace: true, legalComments: 'inline', logLevel: 'warning', define: { UPLOZO_API: '""', UPLOZO_DEV: 'false' } };
await build({ ...common, entryPoints: { app: 'src/android/app.js' }, target: 'chrome61' });
// Injected into websites opened in Uplozo's browser: reads an upload field's limits when it is tapped.
await build({ ...common, entryPoints: { page: 'src/android/page.js' }, target: 'chrome61', outdir: 'android/app/src/main/assets/inject' });
await build({ ...common, entryPoints: { engine: 'src/android/engine.js' }, target: 'chrome80' });

copyFileSync('src/android/app.html', OUT + '/app.html');
cpSync('src/static/models', OUT + '/models', { recursive: true });
copyFileSync('node_modules/libheif-js/libheif-wasm/libheif-bundle.js', OUT + '/vendor/libheif-bundle.js');
copyFileSync('node_modules/libheif-js/libheif-wasm/LICENSE', OUT + '/vendor/LICENSE-libheif.txt');
copyFileSync('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', OUT + '/vendor/pdf.worker.mjs');
copyFileSync('node_modules/pdfjs-dist/LICENSE', OUT + '/vendor/LICENSE-pdfjs.txt');
copyFileSync('node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js', OUT + '/vendor/vision_wasm_internal.js');
copyFileSync('node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm', OUT + '/vendor/vision_wasm_internal.wasm');
writeFileSync(OUT + '/vendor/LICENSE-mediapipe.txt', 'MediaPipe Tasks Vision (@mediapipe/tasks-vision) and the models in models/ (BlazeFace short range, Selfie Segmenter)\nare by Google LLC, licensed under the Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0\n');
console.log('built ' + OUT + '/');
