// Renders the logo SVG to the PNG sizes Chrome needs.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const svg = (stroke) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="100%" height="100%"><rect width="40" height="40" rx="10" fill="#0B6E63"/><path d="M11.5 22v6.5h17V22" stroke="#fff" stroke-width="${stroke}" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="#fff" stroke-width="${stroke}" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="#F2A93B"/></svg>`;
const browser = await chromium.launch();
for (const [size, stroke] of [[16, 3.6], [32, 3], [48, 2.8], [128, 2.6]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg(stroke)}</body></html>`);
  await page.screenshot({ path: `src/static/icons/${size}.png`, omitBackground: true });
  await page.close();
}
await browser.close();
console.log('icons done');
