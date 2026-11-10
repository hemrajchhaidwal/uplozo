// Runs inside every website opened in Uplozo's built-in browser (all frames, from the start of the page).
// When the person taps a file field, it reads that field's limits exactly like the Chrome extension (accept, the
// help text around it, plugin attributes, verified portal rules) and tells the app, just before Android's file
// chooser opens. The app then fixes the picked file to those limits and the page receives the fixed file.
// It never reads files, form values or anything else on the page.
import { detectRule, fieldKey } from '../lib/rules.js';

(function () {
  if (window.__uplozoPage) return;
  window.__uplozoPage = true;
  const bridge = () => window.UplozoPage;

  function label(input) {
    const l = (input.labels && input.labels[0]) || input.closest('label');
    return ((l && (l.innerText || l.textContent)) || input.getAttribute('aria-label') || input.name || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  }

  const lastSent = new WeakMap();
  function report(input) {
    const b = bridge();
    if (!b || !input || input.type !== 'file') return;
    // A tap on a label also clicks its field: report once.
    const now = Date.now();
    if (now - (lastSent.get(input) || 0) < 800) return;
    lastSent.set(input, now);
    try {
      const d = detectRule(input, null, null);
      b.field(JSON.stringify({
        host: location.hostname, key: fieldKey(input), label: label(input),
        rule: d.rule, confidence: d.confidence, source: d.source,
        accept: input.getAttribute('accept') || '', multiple: !!input.multiple,
      }));
    } catch (e) { /* reading the limits is best effort: the app then asks */ }
  }

  // Taps on the field itself, on its label, or on a styled button that forwards the click.
  document.addEventListener('click', (e) => {
    const path = e.composedPath ? e.composedPath() : [e.target];
    for (const el of path) {
      if (!el || !el.tagName) continue;
      if (el.tagName === 'INPUT' && el.type === 'file') return report(el);
      if (el.tagName === 'LABEL' && el.control && el.control.type === 'file') return report(el.control);
    }
  }, true);

  // Sites that open the chooser from script (input.click() or input.showPicker() on a hidden field).
  const P = HTMLInputElement.prototype;
  const click = P.click;
  P.click = function () { if (this.type === 'file') report(this); return click.apply(this, arguments); };
  if (P.showPicker) {
    const show = P.showPicker;
    P.showPicker = function () { if (this.type === 'file') report(this); return show.apply(this, arguments); };
  }
})();
