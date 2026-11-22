// Watches for the website rejecting a file we just handed over: new error text near the field,
// an error banner or live region anywhere, or an alert() (relayed by main-world.js).
// Calls onError(text) at most once, within `ms`, only for text that talks about file limits.

const LIMIT_WORDS = /(\bkb\b|\bmb\b|\d\s*(kb|mb)\b|file\s*size|size|pixel|\bpx\b|dimension|resolution|format|file\s*type|extension|jpe?g|png|pdf|\bpages?\b|width|height|केबी|एमबी|आकार|साइज|साइज़|पिक्सेल|पिक्सल|फ़ॉर्मेट|फॉर्मेट|प्रारूप|पेज|पृष्ठ|जेपीजी|पीडीएफ)/i;
const REJECT_WORDS = /(must|should|only|invalid|error|exceed|not\s*allowed|not\s*supported|too\s*(large|big|small)|less\s*than|greater\s*than|more\s*than|between|maximum|minimum|\bmax\b|\bmin\b|allowed|required|upload\s*(a|an|the)?\s*valid|failed|reject|अमान्य|त्रुटि|गलत|ग़लत|से कम|से अधिक|से ज़्यादा|से ज्यादा|केवल|सिर्फ़|सिर्फ|अधिकतम|न्यूनतम|चाहिए|के बीच|स्वीकार्य नहीं|स्वीकार नहीं|अनुमति नहीं)/i;
const ALERTISH = '[role=alert],[role=status],[aria-live],.error,.errors,.invalid-feedback,.text-danger,.alert,.alert-danger,.field-error,.help-block,[class*="error"],[class*="invalid"],[class*="warning"]';

export function looksLikeLimitError(text) {
  const t = String(text || '').trim();
  return t.length >= 6 && t.length <= 400 && LIMIT_WORDS.test(t) && REJECT_WORDS.test(t);
}

/** The biggest container around the field that holds only this one file field. */
export function fieldScope(input) {
  let scope = input.parentElement || input;
  for (let el = input.parentElement, i = 0; el && i < 5; el = el.parentElement, i++) {
    if (el.querySelectorAll('input[type=file]').length > 1) break;
    if ((el.innerText || '').length > 1500) break;
    scope = el;
  }
  return scope;
}

/**
 * Is this error box beside a different file field? The first parent that holds any file field decides:
 * if that parent doesn't hold ours, the message is about the other field (a page with a photo and an ID proof
 * field shows "File size must be..." next to the ID proof; that is not the photo being rejected).
 * A banner outside every field's area (top of the form, a toast) still counts for whichever field is watching.
 */
export function besideOtherField(el, field) {
  for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
    if (a === field || a.contains(field)) return false;
    if (a.querySelector && a.querySelector('input[type=file]')) return true;
  }
  return false;
}

const visible = (el) => !!(el && el.getClientRects && el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';
const lines = (text) => String(text || '').split(/\n+/).map((s) => s.trim()).filter(Boolean);

/**
 * @param {HTMLInputElement|Element} field
 * @param {(text: string) => void} onError
 * @param {number} ms how long to watch
 * @returns {() => void} stop
 */
export function watchForRejection(field, onError, ms = 6000) {
  const scope = field instanceof HTMLInputElement ? fieldScope(field) : field;
  const before = new Set(lines(scope.innerText));
  const beforeAlerts = new Set([...document.querySelectorAll(ALERTISH)].filter(visible).map((e) => (e.innerText || '').trim()));
  let done = false, timer = null, debounce = null;

  const finish = (text) => {
    if (done) return;
    done = true;
    stop();
    onError(text);
  };

  const scan = () => {
    if (done) return;
    // 1. New lines of text inside the field's own area.
    for (const l of lines(scope.innerText)) {
      if (!before.has(l) && looksLikeLimitError(l)) return finish(l);
    }
    // 2. New visible error banners / live regions anywhere on the page.
    for (const el of document.querySelectorAll(ALERTISH)) {
      if (!visible(el) || besideOtherField(el, field)) continue;
      const t = (el.innerText || '').trim();
      if (t && !beforeAlerts.has(t) && looksLikeLimitError(t)) return finish(t.split('\n').find(looksLikeLimitError) || t);
    }
  };

  // Text the site writes (or re-writes) after the pick counts, even if the same message was already showing.
  // A class, style or text change on an ordinary element (a site marking the field "has-file" or "was-validated")
  // only counts for lines that weren't showing before the pick; otherwise the field's own help text
  // ("JPG only, 20 KB to 50 KB") would be read as a rejection. Error boxes themselves always count when re-shown.
  const fresh = new Set();
  const consider = (node, added) => {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !visible(el)) return;
    const alertish = !!(el.closest && el.closest(ALERTISH));
    if (!scope.contains(el) && (!alertish || besideOtherField(el, field))) return;
    for (const l of lines(el.innerText || el.textContent)) {
      if (!looksLikeLimitError(l)) continue;
      if (!added && !alertish && before.has(l)) continue;
      fresh.add(l);
    }
  };
  const mo = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach((n) => consider(n, true));
      else consider(r.target, false);
    }
    clearTimeout(debounce);
    debounce = setTimeout(() => { if (fresh.size) return finish([...fresh][0]); scan(); }, 120);
  });
  mo.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'] });

  const onMsg = (e) => {
    if (e.source !== window || !e.data || e.data.__uplozo !== 'alert') return;
    if (looksLikeLimitError(e.data.text)) finish(String(e.data.text));
  };
  window.addEventListener('message', onMsg);

  function stop() {
    mo.disconnect();
    window.removeEventListener('message', onMsg);
    clearTimeout(timer);
    clearTimeout(debounce);
  }
  timer = setTimeout(() => { scan(); if (!done) { done = true; stop(); } }, ms);
  return stop;
}
