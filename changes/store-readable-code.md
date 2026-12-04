# Chrome Web Store: no minified code in the package

- The store rejected the last submission ("Red Titanium", obfuscated code): it pointed at vendor/pdf.worker.mjs, which was pdf.js's minified legacy worker. Its core-js polyfills build strings like "java" + "script" + ":", which a reviewer reads as hidden code.
- The extension now uses pdf.js's modern build (no polyfills) for both the page and the worker, the plain, readable worker file, ExcelJS's "bare" build and JSZip's plain build instead of their .min files, and reprints libheif and MediaPipe's wasm loader one statement per line.
- Because the modern pdf.js needs Chrome 119 or newer (October 2023), the manifest now says minimum_chrome_version 119.
- New guard: the build fails if any script in the package has a .min name or a long line full of statements (data lines such as fonts, wasm and number tables are fine). Unit test included.
