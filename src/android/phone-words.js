// The shared messages (src/lib/i18n.js) are written for the Chrome extension: "on this computer". In the app the
// same messages say "on this phone". Imported once by app.js and engine.js, before any message is shown.
import { DICTS } from '../lib/i18n.js';

const SWAP = { en: [[/this computer/g, 'this phone']], hi: [[/इस कंप्यूटर/g, 'इस फ़ोन'], [/कंप्यूटर/g, 'फ़ोन']] };
for (const [lang, rules] of Object.entries(SWAP)) {
  const d = DICTS[lang];
  if (!d) continue;
  for (const k of Object.keys(d)) {
    if (typeof d[k] !== 'string') continue;
    for (const [re, to] of rules) d[k] = d[k].replace(re, to);
  }
}
