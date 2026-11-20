import { qualityWords, QUALITY_WARN } from '../lib/quality.js';
import { t, getLang } from '../lib/i18n.js';
// The in-page cards, inside a closed shadow root so the website's styles can't reach them.
// Built with plain DOM (no framework) to keep the content script small.

const CSS = `
:host { all: initial; }
.wrap { position: fixed; bottom: 16px; right: 16px; z-index: 2147483647; font-family: "Noto Sans", "Noto Sans Devanagari", "Nirmala UI", "Mangal", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #14201E; }
.wrap.left { right: auto; left: 16px; }
.wrap.top { bottom: auto; top: 16px; }
.card { width: 340px; box-sizing: border-box; background: #FFFFFF; border: 1px solid #D9E2E0; border-radius: 14px; box-shadow: 0 8px 24px rgba(20,32,30,.16); padding: 16px; display: flex; flex-direction: column; gap: 12px; position: relative; overflow: hidden; font-size: 14px; line-height: 1.4; }
.top { display: flex; align-items: center; justify-content: space-between; }
.brand { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; color: #4B5B58; }
.x { width: 28px; height: 28px; border-radius: 6px; border: none; background: transparent; display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; color: #4B5B58; }
.x:hover { background: #EEF1F0; }
.head { display: flex; gap: 12px; align-items: flex-start; }
.ttl { display: flex; flex-direction: column; gap: 2px; }
.ttl b { font-size: 16px; font-weight: 600; }
.ttl span { font-size: 13px; color: #4B5B58; }
.box { display: flex; align-items: center; gap: 12px; background: #F4F7F6; border-radius: 10px; padding: 10px 12px; font-size: 13px; }
.tile { width: 40px; height: 46px; border-radius: 6px; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; flex: none; }
.tile.old { background: #C9D3D1; color: #3D4C49; } .tile.new { background: #CFE8E3; border: 2px solid #0B6E63; color: #0B5A51; }
.chip { align-self: flex-start; display: inline-flex; align-items: center; height: 24px; padding: 0 10px; border-radius: 12px; background: #EEF1F0; color: #3D4C49; font-size: 12px; font-weight: 600; }
.chip.warn { background: #FFF4E0; color: #8A5300; }
.row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; } .row[hidden] { display: none; }
button.b { height: 40px; padding: 0 16px; border-radius: 8px; font: 600 14px inherit; font-family: inherit; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
button.pri { border: none; background: #0B6E63; color: #FFFFFF; } button.pri:hover { background: #095A51; }
button.sec { border: 1px solid #B9C7C4; background: #FFFFFF; color: #14201E; } button.sec:hover { background: #F4F7F6; }
button.gh { border: none; background: transparent; color: #0B6E63; padding: 0 10px; } button.gh:hover { background: #E3F2EF; }
button:focus-visible { outline: 3px solid #9FD9CF; outline-offset: 2px; }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.pre { min-height: 60px; border-radius: 10px; border: 1px solid #B9C7C4; background: #FFFFFF; text-align: left; padding: 10px 12px; cursor: pointer; display: flex; flex-direction: column; gap: 2px; font-family: inherit; color: #14201E; }
.pre b { font-size: 14px; font-weight: 600; } .pre span { font-size: 12px; color: #4B5B58; }
.pre[aria-pressed=true] { border: 2px solid #0B6E63; background: #E3F2EF; }
.bar { height: 6px; border-radius: 3px; background: #E3F2EF; overflow: hidden; } .bar i { display: block; height: 100%; width: 40%; background: #0B6E63; border-radius: 3px; animation: slide 1.1s ease-in-out infinite; }
@keyframes slide { 0% { transform: translateX(-100%); } 100% { transform: translateX(260%); } }
.timer { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: #E3F2EF; } .timer i { display: block; height: 100%; background: #0B6E63; transform-origin: 0 50%; }
.safe { font-size: 12px; color: #4B5B58; display: flex; align-items: center; gap: 6px; }
label.fld { display: grid; gap: 4px; font-size: 13px; font-weight: 600; } label.fld input { font: inherit; font-weight: 400; padding: 8px 10px; border: 1px solid #B8C2CC; border-radius: 8px; background: #fff; color: #111; } label.fld input:focus-visible { outline: 3px solid #9FD9CF; outline-offset: 1px; } .fields { display: grid; gap: 10px; margin: 4px 0 8px; }
label.chk { display: flex; align-items: center; gap: 8px; font-size: 13px; } label.chk input { width: 16px; height: 16px; accent-color: #0B6E63; margin: 0; }
ol { margin: 0; padding: 10px 12px 10px 30px; background: #F4F7F6; border-radius: 10px; font-size: 13px; line-height: 1.7; }
.q { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; margin-top: 2px; }
.q::before { content: ""; width: 8px; height: 8px; border-radius: 4px; background: currentColor; }
.q.good { color: #1E7F4F; } .q.ok { color: #8A5300; } .q.poor { color: #B42318; }
.cl { display: inline-block; font-size: 12px; margin-top: 2px; color: inherit; opacity: .85; }
.card.wide { width: 560px; max-width: calc(100vw - 32px); }
.pv { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.pv figure { margin: 0; display: flex; flex-direction: column; gap: 6px; }
.pv .frame { height: 240px; border-radius: 10px; background: #F4F7F6; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.pv canvas { max-width: 100%; max-height: 100%; }
.pv figcaption { font-size: 12px; color: #4B5B58; } .pv figcaption b { color: #14201E; }
.note { font-size: 12px; color: #4B5B58; }
.err { font-size: 12px; font-weight: 600; color: #B42318; } .err:empty { display: none; } label.fld input[aria-invalid=true] { border: 2px solid #B42318; }
.box.warnbox { background: #FFF4E0; color: #5C3800; }
.pg { display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 10px; max-height: 320px; overflow: auto; padding: 2px; }
.pg label { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 12px; cursor: pointer; }
.pg .th { position: relative; width: 76px; border-radius: 6px; border: 1px solid #D9E2E0; background: #fff; overflow: hidden; display: block; }
.pg .th canvas { display: block; width: 100%; height: auto; }
.pg input { position: absolute; top: 4px; right: 4px; width: 18px; height: 18px; margin: 0; accent-color: #0B6E63; }
.pg label.on .th { border: 2px solid #0B6E63; }
.count { font-weight: 600; color: #0B5A51; }
form.fb { display: flex; flex-direction: column; gap: 10px; margin: 0; }
form.fb fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
form.fb legend { font-weight: 600; font-size: 14px; margin-bottom: 4px; padding: 0; }
form.fb label.r { display: flex; gap: 8px; align-items: flex-start; font-size: 13px; cursor: pointer; } form.fb label.r input { margin: 2px 0 0; accent-color: #0B6E63; }
form.fb textarea { font: inherit; font-size: 13px; min-height: 56px; border: 1px solid #B9C7C4; border-radius: 8px; padding: 8px; resize: vertical; color: inherit; background: transparent; width: 100%; box-sizing: border-box; }
form.fb textarea:focus-visible, form.fb input:focus-visible { outline: 3px solid #9FD9CF; outline-offset: 2px; }
form.fb .lab { font-size: 13px; display: flex; flex-direction: column; gap: 4px; }
@media (prefers-reduced-motion: reduce) { .bar i { animation: none; width: 100%; } .timer i { transition: none !important; } }
.sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.card:focus { outline: none; } .card:focus-visible { outline: 3px solid #9FD9CF; outline-offset: 2px; }
.pre:focus-visible, label.chk input:focus-visible, .pg input:focus-visible { outline: 3px solid #9FD9CF; outline-offset: 2px; }
@media (forced-colors: active) { .card { border: 2px solid CanvasText; } button.b, .pre, .x { border: 1px solid ButtonText; } .pre[aria-pressed=true] { border: 3px solid Highlight; } .q::before, .timer, .bar { forced-color-adjust: none; } }
@media (prefers-color-scheme: dark) {
  .card { background: #18221F; border-color: #2C3A36; color: #E8F0EE; box-shadow: 0 8px 24px rgba(0,0,0,.4); }
  .brand, .ttl span, .safe, .x { color: #A5B5B1; } .x:hover { background: #22302C; }
  .box, ol { background: #101816; } .chip { background: #22302C; color: #C9D6D3; } .chip.warn { background: #3A2E12; color: #F5C46B; }
  button.sec { background: transparent; color: #E8F0EE; border-color: #3E4F4B; } button.sec:hover { background: #22302C; }
  button.pri { background: #4FD1C1; color: #0E1513; } button.gh { color: #4FD1C1; } button.gh:hover { background: #22302C; }
  .pre { background: transparent; color: #E8F0EE; border-color: #3E4F4B; } .pre span { color: #A5B5B1; } .pre[aria-pressed=true] { background: #173A35; border-color: #4FD1C1; }
  .tile.old { background: #2C3A36; color: #C9D6D3; } .tile.new { background: #173A35; color: #CFEDE8; border-color: #4FD1C1; }
  .bar, .timer { background: #22302C; } .bar i, .timer i { background: #4FD1C1; }
  .box.warnbox { background: #3A2E12; color: #F5DFA8; } .pv .frame { background: #101816; } .pv figcaption, .note { color: #A5B5B1; } .err { color: #F28B82; } .pv figcaption b { color: #E8F0EE; }
  .q.good { color: #6FDBA0; } .q.ok { color: #F5C46B; } .q.poor { color: #F28B82; }
}
`;

const LOGO = '<svg width="20" height="20" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#0B6E63"/><path d="M11.5 22v6.5h17V22" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 24.5V11.5M15 16.5l5-5 5 5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="10.5" r="3.6" fill="#F2A93B"/></svg>';
const ICON = {
  ok: '<svg width="28" height="28" viewBox="0 0 24 24" fill="#E6F4EC" stroke="#1E7F4F" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>',
  warn: '<svg width="28" height="28" viewBox="0 0 24 24" fill="#FFF4E0" stroke="#8A5300" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17h.01"/></svg>',
  err: '<svg width="28" height="28" viewBox="0 0 24 24" fill="#FDECEA" stroke="#B42318" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 7.5v5.5M12 16.5h.01"/></svg>',
  undo: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  arrow: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  shield: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1E7F4F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/></svg>',
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function formatBytes(n) {
  if (n >= 1024 * 1024) return (n / 1024 / 1024).toFixed(1).replace(/\.0$/, '') + ' MB';
  return Math.max(1, Math.round(n / 1024)) + ' KB';
}

const SOURCES = ['saved', 'builtin', 'community', 'text', 'opener', 'plugin', 'accept', 'preset', 'fallback', 'error'];
const sourceText = (k) => t('src_' + (SOURCES.includes(k) ? k : 'text'));

export function createUI(opts = {}) {
  let host = null, root = null, wrap = null, hideTimer = null, timerEl = null, polite = null, assertive = null;
  let returnFocus = null, hovering = false, focusedIn = false, curAutoHide = 0;
  const autoHideMs = opts.autoHideMs ?? 15000;

  function mount() {
    if (host && host.isConnected) { host.lang = getLang(); return; }
    host = document.createElement('uplozo-card');
    host.lang = getLang();
    root = host.attachShadow({ mode: typeof SHADOW_MODE === 'string' ? SHADOW_MODE : 'closed' });
    // The two live regions stay in place for the life of the page, so screen readers announce what goes into them.
    root.innerHTML = '<style>' + CSS + '</style><div class="sr" role="status" aria-live="polite" aria-atomic="true"></div><div class="sr" role="alert" aria-live="assertive" aria-atomic="true"></div><div class="wrap" part="wrap"></div>';
    [polite, assertive] = root.querySelectorAll('.sr');
    wrap = root.querySelector('.wrap');
    (document.body || document.documentElement).appendChild(host);
  }

  function announce(text, urgent) {
    const el = urgent ? assertive : polite;
    if (!el) return;
    el.textContent = '';
    setTimeout(() => { el.textContent = text; }, 60);
  }

  const hit = (a, c) => !(a.right < c.left || a.left > c.right || a.bottom < c.top || a.top > c.bottom);
  function place(anchor) {
    wrap.classList.toggle('left', opts.position === 'left');
    wrap.classList.remove('top');
    if (!anchor || !anchor.getBoundingClientRect) return;
    // Move away from the field the user is working on, so the card never covers it.
    requestAnimationFrame(() => {
      const a = anchor.getBoundingClientRect();
      if (!a || (!a.width && !a.height)) return;
      if (hit(a, wrap.getBoundingClientRect())) {
        wrap.classList.toggle('left');
        if (hit(a, wrap.getBoundingClientRect())) wrap.classList.add('top');
      }
    });
  }

  function clearTimer() { if (hideTimer) clearTimeout(hideTimer); hideTimer = null; if (timerEl) { timerEl.style.transition = 'none'; timerEl.style.transform = 'scaleX(1)'; } }

  function startAutoHide(ms) {
    clearTimer();
    if (!ms || hovering || focusedIn) return;
    hideTimer = setTimeout(hide, ms);
    if (timerEl) { void timerEl.offsetWidth; timerEl.style.transition = 'transform ' + ms + 'ms linear'; timerEl.style.transform = 'scaleX(0)'; }
  }

  /**
   * @param {string} html
   * @param {{role?:string, anchor?:any, autoHide?:number, label?:string, say?:string, focus?:string}} o
   *   say: what screen readers hear; focus: selector moved to (dialogs only, so the page keeps focus otherwise).
   */
  function show(html, { role = 'status', anchor, autoHide = 0, label, say, focus } = {}) {
    mount();
    clearTimer();
    const active = document.activeElement;
    const inCard = active === host;
    if (!inCard) returnFocus = active;
    const dialog = role === 'dialog' || role === 'alertdialog';
    wrap.innerHTML = '<div class="card" role="' + (dialog ? role : 'region') + '" aria-label="' + esc(label || 'Uplozo') + '" tabindex="-1">' +
      '<div class="top"><div class="brand">' + LOGO + '<span>Uplozo</span></div><button class="x" data-a="close" aria-label="' + esc(t('close')) + '">' + ICON.close + '</button></div>' + html + '</div>';
    const card = wrap.firstChild;
    card.querySelector('[data-a=close]').onclick = hide;
    card.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); card.querySelector('[data-a=close]').click(); } });
    timerEl = card.querySelector('.timer i');
    hovering = false; focusedIn = false; curAutoHide = autoHide;
    // Hovering or keyboard focus inside the card holds it open; leaving starts the countdown again.
    card.addEventListener('mouseenter', () => { hovering = true; clearTimer(); });
    card.addEventListener('mouseleave', () => { hovering = false; startAutoHide(curAutoHide); });
    card.addEventListener('focusin', () => { focusedIn = true; clearTimer(); });
    card.addEventListener('focusout', (e) => { if (!card.contains(e.relatedTarget)) { focusedIn = false; startAutoHide(curAutoHide); } });
    if (autoHide) startAutoHide(autoHide);
    place(anchor);
    if (say) announce(say, role === 'alert' || role === 'alertdialog');
    if (dialog) setTimeout(() => { const f = card.querySelector(focus || 'button.pri, button.b'); (f || card).focus(); }, 0);
    return card;
  }

  function hide() {
    clearTimer();
    if (!wrap) return;
    const hadFocus = document.activeElement === host;
    wrap.innerHTML = '';
    hovering = false; focusedIn = false;
    // Give focus back to where the user was, so keyboard users don't land at the top of the page.
    if (hadFocus && returnFocus && returnFocus.isConnected && returnFocus.focus) { try { returnFocus.focus({ preventScroll: true }); } catch { /* gone */ } }
  }

  /** For the keyboard shortcut: move focus into the card on show, if there is one. */
  function focusCard() {
    const card = wrap && wrap.firstChild;
    if (!card) return false;
    returnFocus = document.activeElement !== host ? document.activeElement : returnFocus;
    const f = card.querySelector('button.pri, button.b, button.gh') || card;
    f.focus();
    return true;
  }

  async function drawInto(canvas, blob, maxW, maxH) {
    const bmp = await createImageBitmap(blob);
    const sc = Math.min(maxW / bmp.width, maxH / bmp.height, 4);
    canvas.width = Math.max(1, Math.round(bmp.width * sc));
    canvas.height = Math.max(1, Math.round(bmp.height * sc));
    const x = canvas.getContext('2d');
    x.imageSmoothingEnabled = sc < 1; // enlarge small files with hard pixels, so you see them as they really are
    x.imageSmoothingQuality = 'high';
    x.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
  }

  function attachPreview(card, preview, r) {
    const btn = card.querySelector('[data-a=preview]');
    if (!btn || !preview || !preview.after) return;
    let open = false;
    btn.onclick = async () => {
      open = !open;
      btn.textContent = open ? t('hidePreview') : t('preview');
      btn.setAttribute('aria-expanded', String(open));
      clearTimer();
      const old = card.querySelector('.pv-wrap');
      if (!open) { if (old) old.remove(); card.classList.remove('wide'); return; }
      card.classList.add('wide');
      const box = document.createElement('div');
      box.className = 'pv-wrap';
      const cap = (k, type, bytes, w, h) => '<figcaption><b>' + t(k) + '</b> \u00b7 ' + esc(type) + ' \u00b7 ' + formatBytes(bytes) + ' \u00b7 ' + w + '\u00d7' + h + '</figcaption>';
      const pageOnly = !preview.before && preview.save; // a PDF made from Word/Excel: show its first page
      box.innerHTML = (pageOnly
        ? '<div class="pv"><figure><div class="frame"><canvas data-k="a" role="img" aria-label="' + esc(t('firstPage')) + '"></canvas></div><figcaption><b>' + esc(t('firstPage')) + '</b> \u00b7 PDF \u00b7 ' + formatBytes(r.toBytes) + ' \u00b7 ' + esc(t('pages', { n: r.toPages || 1 })) + '</figcaption></figure></div>' +
          '<p class="note">' + esc(t('checkPdfNote')) + '</p>'
        : '<div class="pv"><figure><div class="frame"><canvas data-k="b" role="img" aria-label="' + esc(t('originalFile')) + '"></canvas></div>' + cap('before', r.fromType, r.fromBytes, r.fromW, r.fromH) + '</figure>' +
        '<figure><div class="frame"><canvas data-k="a" role="img" aria-label="' + esc(t('fixedFile')) + '"></canvas></div>' + cap('after', r.toType, r.toBytes, r.toW, r.toH) + '</figure></div>' +
        '<p class="note">' + (r.toW < 240 && r.toH < 240 ? esc(t('enlarged')) : '') + esc(t('scoreNote', { s: r.ssim != null ? r.ssim.toFixed(2) : '\u2014' })) + '</p>') +
        '<div class="row"><button class="b sec" data-a="save">' + esc(t('saveCopy')) + '</button></div>';
      btn.closest('.row').before(box);
      try { if (preview.before) await drawInto(box.querySelector('[data-k=b]'), new Blob([preview.before], { type: 'image/jpeg' }), 240, 240); } catch { /* preview only */ }
      try { await drawInto(box.querySelector('[data-k=a]'), preview.after, pageOnly ? 300 : 240, pageOnly ? 300 : 240); } catch { /* preview only */ }
      box.querySelector('[data-a=save]').onclick = () => {
        const file = preview.save || preview.after;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        root.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      };
    };
  }

  function qualityLine(r) {
    const q = qualityWords(r && r.ssim);
    const c = r && r.cleaned && r.cleaned.length ? '<br><span class="cl">' + r.cleaned.map((k) => esc(t(k === 'thumb' ? 'cleanedThumb' : k === 'ink' ? 'cleanedInk' : 'cleaned_' + k, { n: r.merged || 0 }))).join('<br>') + '</span>' : '';
    return (q ? '<br><span class="q ' + q.level + '">' + esc(t('q_' + q.level)) + '</span>' : '') + c;
  }

  // "Not right?": a short report form inside the card. Sends the fix's numbers, never the file.
  function openFeedback(card, onFeedback, site) {
    curAutoHide = 0; clearTimer();
    const rep = card.querySelector('[data-a=report]');
    const row = rep && rep.closest('.row'); if (row) row.hidden = true;
    const pv = card.querySelector('.pv-wrap'); if (pv) pv.remove();
    card.classList.remove('wide');
    const cats = ['rejected', 'looks_bad', 'wrong_size', 'other'];
    const form = document.createElement('form');
    form.className = 'fb';
    form.innerHTML = '<fieldset><legend>' + esc(t('fbTitle')) + '</legend>' +
      cats.map((c, i) => '<label class="r"><input type="radio" name="cat" value="' + c + '"' + (i === 0 ? ' checked' : '') + '>' + esc(t('fb_' + c)) + '</label>').join('') + '</fieldset>' +
      '<label class="lab">' + esc(t('fbNote')) + '<textarea maxlength="1000" data-a="text"></textarea></label>' +
      (site ? '<label class="chk"><input type="checkbox" checked data-a="site">' + esc(t('fbIncludeSite', { host: site })) + '</label>' : '') +
      '<p class="note" style="margin:0">' + esc(t('fbNoFile')) + '</p>' +
      '<div class="row"><button class="b pri" type="submit">' + esc(t('fbSend')) + '</button><button class="b gh" type="button" data-a="fbcancel">' + esc(t('fbCancel')) + '</button></div>';
    (card.querySelector('.timer') || card.lastChild).before(form);
    form.querySelector('input[name=cat]').focus();
    form.querySelector('[data-a=fbcancel]').onclick = () => { form.remove(); if (row) { row.hidden = false; row.querySelector('[data-a=report]')?.focus(); } };
    form.onsubmit = (e) => {
      e.preventDefault();
      const siteBox = form.querySelector('[data-a=site]');
      onFeedback({ category: form.querySelector('input[name=cat]:checked').value, text: form.querySelector('[data-a=text]').value, includeSite: !!(siteBox && siteBox.checked) });
      const done = document.createElement('p');
      done.className = 'note'; done.setAttribute('role', 'status'); done.tabIndex = -1; done.style.margin = '0';
      done.textContent = t('fbThanks');
      form.replaceWith(done);
      done.focus();
      announce(t('fbThanks'));
      // Close on its own after a moment; focus then goes back to where the user was.
      setTimeout(() => { if (done.isConnected) hide(); }, 5000);
    };
  }

  const btn = (cls, a, text, extra = '') => '<button class="b ' + cls + '" data-a="' + a + '"' + extra + '>' + text + '</button>';
  const sizeLine = (r) => r.toPages != null
    ? t('pages', { n: r.toPages }) + (r.how === 'pages-as-images' ? ' · ' + t('pagesAsImages') : '')
    : r.toW + '×' + r.toH + ' px';

  return {
    hide,
    focusCard,
    working(rule, anchor) {
      const what = describeRule(rule);
      show('<div class="ttl"><b>' + esc(t('working')) + '</b>' + (what ? '<span>' + esc(t('makingIt', { what })) + '</span>' : '') + '</div><div class="bar" aria-hidden="true"><i></i></div><div class="safe">' + ICON.shield + esc(t('safeHere')) + '</div>',
        { anchor, label: t('working'), say: t('working') });
    },
    fixed({ field, report, source, onUndo, onChange, onFeedback, site, many, preview }, anchor) {
      const r = report || {};
      const box = many
        ? '<div class="box">' + esc(many) + '</div>'
        : '<div class="box"><div class="tile old" aria-hidden="true">' + esc(r.fromType || '') + '</div>' + ICON.arrow + '<div class="tile new" aria-hidden="true">' + esc(r.toType || '') + '</div><span><span class="sr">' + esc((r.fromType || '') + ' → ' + (r.toType || '')) + ', </span>' + formatBytes(r.fromBytes) + ' → <b>' + formatBytes(r.toBytes) + '</b><br>' + sizeLine(r) + qualityLine(r) + '</span></div>';
      const fieldName = field || t('upload');
      const q = qualityWords(r.ssim);
      const say = t('fixedTitle') + '. ' + fieldName + ': ' + (many || ((r.toType || '') + ', ' + formatBytes(r.toBytes) + (q ? ', ' + t('q_' + q.level) : ''))) + '. ' + t('reachCard');
      const card = show(
        '<div class="head">' + ICON.ok + '<div class="ttl"><b>' + esc(t('fixedTitle')) + '</b><span>' + esc(t('readyToSubmit', { field: fieldName })) + '</span></div></div>' + box +
        '<span class="chip' + (source === 'error' ? ' warn' : '') + '">' + esc(sourceText(source)) + '</span>' +
        '<div class="row">' + btn('sec', 'undo', ICON.undo + esc(t('undo'))) + (preview && preview.after ? btn('gh', 'preview', esc(t('preview')), ' aria-expanded="false"') : '') + btn('gh', 'change', esc(t('change'))) + (onFeedback ? btn('gh', 'report', esc(t('notRight'))) : '') + '</div><div class="timer" aria-hidden="true"><i></i></div>',
        { anchor, autoHide: autoHideMs, label: t('fileFixed'), say });
      if (r.ssim != null) card.dataset.ssim = String(r.ssim);
      card.dataset.timings = JSON.stringify({ ...(r.timings || {}), total: r.totalMs, attempts: r.attempts });
      attachPreview(card, preview, r);
      card.querySelector('[data-a=undo]').onclick = () => { hide(); onUndo && onUndo(); };
      card.querySelector('[data-a=change]').onclick = () => { onChange && onChange(); };
      const rep = card.querySelector('[data-a=report]');
      if (rep) rep.onclick = () => openFeedback(card, onFeedback, site);
    },
    confirm({ guess, canPdf, onPick, onOriginal }, anchor) {
      const opts2 = [['photo', t('kind_photo'), 'JPG · 20–50 KB'], ['signature', t('kind_signature'), 'JPG · 10–20 KB'], ['document', t('kind_document'), canPdf ? t('pdfUnder1MB') : t('jpgUnder1MB')], ['light', t('justLighter'), t('jpgUnder500')]];
      let pick = guess || 'photo';
      const card = show(
        '<div class="ttl"><b id="uz-t">' + esc(t('askTitle')) + '</b><span>' + esc(t('askWhy')) + '</span></div>' +
        '<div class="grid" role="group" aria-labelledby="uz-t">' + opts2.map(([k, l, s2]) => '<button class="pre" data-k="' + k + '" aria-pressed="' + (k === pick) + '"><b>' + esc(l) + '</b><span>' + esc(s2) + '</span></button>').join('') + '</div>' +
        '<label class="chk"><input type="checkbox" checked data-a="remember">' + esc(t('remember')) + '</label>' +
        '<div class="row">' + btn('pri', 'go', esc(t('fixIt'))) + btn('gh', 'orig', esc(t('uploadOriginal'))) + '</div>',
        { role: 'dialog', anchor, label: t('askLabel'), say: t('askTitle') + ' ' + t('askWhy'), focus: '[data-a=go]' });
      const pres = [...card.querySelectorAll('.pre')];
      pres.forEach((b) => (b.onclick = () => { pick = b.dataset.k; pres.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }));
      card.querySelector('[data-a=go]').onclick = () => { const rem = card.querySelector('[data-a=remember]').checked; hide(); onPick(pick, rem); };
      card.querySelector('[data-a=orig]').onclick = () => { hide(); onOriginal(); };
      card.querySelector('[data-a=close]').onclick = () => { hide(); onOriginal(); };
    },
    // The field wants the name and the date the photo was taken printed under it. The date comes from the photo
    // when it carries one; otherwise the person types it (Uplozo never puts today's date on an older photo).
    stamp({ name, date, found, onAdd, onSkip }, anchor) {
      const today = new Date().toISOString().slice(0, 10);
      // Inputs are labelled by their <label>; the hint and any error are tied to the field with aria-describedby.
      // The button is never disabled (a disabled button can't be reached or explained): pressing it checks the
      // fields, says what is missing, and moves focus there.
      const card = show(
        '<div class="ttl"><b id="uz-st">' + esc(t('stampTitle')) + '</b><span id="uz-sw">' + esc(t('stampWhy')) + '</span></div>' +
        '<div class="fields" role="group" aria-labelledby="uz-st">' +
        '<label class="fld">' + esc(t('stampName')) + '<input type="text" data-a="name" autocomplete="name" maxlength="40" required aria-required="true" aria-describedby="uz-ne" value="' + esc(name || '') + '"></label>' +
        '<span class="err" id="uz-ne" data-a="nameErr"></span>' +
        '<label class="fld">' + esc(t('stampDate')) + '<input type="date" data-a="date" max="' + today + '" required aria-required="true" aria-describedby="uz-dh uz-de" value="' + esc(date || '') + '"></label>' +
        '<span class="note" id="uz-dh">' + esc(found ? t('stampDateFound') : t('stampDateMissing')) + '</span>' +
        '<span class="err" id="uz-de" data-a="dateErr"></span></div>' +
        '<label class="chk"><input type="checkbox" data-a="rememberName"' + (name ? ' checked' : '') + '>' + esc(t('stampRemember')) + '</label>' +
        '<div class="row">' + btn('pri', 'add', esc(t('stampAdd'))) + btn('gh', 'skip', esc(t('stampSkip'))) + '</div>',
        { role: 'dialog', anchor, label: t('stampTitle'), say: t('stampTitle') + ' ' + t('stampWhy'), focus: name ? '[data-a=date]' : '[data-a=name]' });
      card.setAttribute('aria-describedby', 'uz-sw');
      const n = card.querySelector('[data-a=name]'), d = card.querySelector('[data-a=date]');
      const ne = card.querySelector('[data-a=nameErr]'), de = card.querySelector('[data-a=dateErr]');
      const mark = (el, box, msg) => { box.textContent = msg || ''; if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); };
      n.oninput = () => mark(n, ne, ''); d.oninput = d.onchange = () => mark(d, de, '');
      card.querySelector('[data-a=add]').onclick = () => {
        const nameBad = !n.value.trim();
        const dateBad = !/^\d{4}-\d{2}-\d{2}$/.test(d.value) ? t('stampNeedDate') : d.value > today ? t('stampFutureDate') : '';
        mark(n, ne, nameBad ? t('stampNeedName') : '');
        mark(d, de, dateBad);
        if (nameBad || dateBad) { announce(nameBad ? t('stampNeedName') : dateBad, true); (nameBad ? n : d).focus(); return; }
        const rem = card.querySelector('[data-a=rememberName]').checked;
        hide(); onAdd(n.value.trim(), d.value, rem);
      };
      card.querySelector('[data-a=skip]').onclick = () => { hide(); onSkip(); };
      card.querySelector('[data-a=close]').onclick = () => { hide(); onSkip(); };
    },
    // A locked PDF (every e-Aadhaar is): ask for its password. It is used once, on this computer, and forgotten.
    password({ name, wrong, onUnlock, onCancel }, anchor) {
      const card = show(
        '<div class="ttl"><b id="uz-pw">' + esc(t('pwTitle')) + '</b><span id="uz-pww">' + esc(t('pwWhy', { name: name || 'PDF' })) + '</span></div>' +
        '<div class="fields" role="group" aria-labelledby="uz-pw">' +
        '<label class="fld">' + esc(t('pwLabel')) + '<input type="password" data-a="pw" autocomplete="off" spellcheck="false" autocapitalize="off" required aria-required="true" aria-describedby="uz-pwh uz-pwe"' + (wrong ? ' aria-invalid="true"' : '') + '></label>' +
        '<span class="err" id="uz-pwe" data-a="pwErr">' + (wrong ? esc(t('pwWrong')) : '') + '</span>' +
        '<span class="note" id="uz-pwh">' + esc(t('pwHint')) + '</span></div>' +
        '<label class="chk"><input type="checkbox" data-a="show">' + esc(t('pwShow')) + '</label>' +
        '<div class="row">' + btn('pri', 'unlock', esc(t('pwUnlock'))) + btn('gh', 'cancel', esc(t('uploadOriginal'))) + '</div>' +
        '<span class="safe">' + esc(t('pwSafe')) + '</span>',
        { role: 'dialog', anchor, label: t('pwTitle'), say: (wrong ? t('pwWrong') + ' ' : '') + t('pwTitle'), focus: '[data-a=pw]' });
      card.setAttribute('aria-describedby', 'uz-pww');
      const pw = card.querySelector('[data-a=pw]'), err = card.querySelector('[data-a=pwErr]');
      card.querySelector('[data-a=show]').onchange = (e) => { pw.type = e.target.checked ? 'text' : 'password'; };
      pw.oninput = () => { err.textContent = ''; pw.removeAttribute('aria-invalid'); };
      const go = () => {
        if (!pw.value) { err.textContent = t('pwNeed'); pw.setAttribute('aria-invalid', 'true'); announce(t('pwNeed'), true); pw.focus(); return; }
        const v = pw.value; pw.value = ''; hide(); onUnlock(v);
      };
      card.querySelector('[data-a=unlock]').onclick = go;
      pw.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
      card.querySelector('[data-a=cancel]').onclick = () => { hide(); onCancel(); };
      card.querySelector('[data-a=close]').onclick = () => { hide(); onCancel(); };
    },
    // "All marksheets in a single PDF" on a field that takes one file: pick the other files here, joined after it.
    addFiles({ onFiles, onSkip }, anchor) {
      const card = show(
        '<div class="ttl"><b>' + esc(t('addTitle')) + '</b><span>' + esc(t('addWhy')) + '</span></div>' +
        '<input type="file" data-a="files" multiple accept=".pdf,application/pdf,image/*,.heic,.heif" hidden>' +
        '<div class="row">' + btn('pri', 'add', esc(t('addBtn'))) + btn('gh', 'skip', esc(t('addSkip'))) + '</div>',
        { role: 'dialog', anchor, label: t('addTitle'), say: t('addTitle') + ' ' + t('addWhy'), focus: '[data-a=add]' });
      const input = card.querySelector('[data-a=files]');
      // Our own picker: the page never sees these files, only the one PDF made from all of them.
      input.addEventListener('change', (e) => { e.stopPropagation(); const fs = [...input.files]; if (fs.length) { hide(); onFiles(fs); } }, true);
      card.querySelector('[data-a=add]').onclick = () => input.click();
      card.querySelector('[data-a=skip]').onclick = () => { hide(); onSkip(); };
      card.querySelector('[data-a=close]').onclick = () => { hide(); onSkip(); };
    },
    readability({ report, onUse, onOriginal, preview }, anchor) {
      const softer = report.ssim != null && report.ssim < QUALITY_WARN;
      const title = softer ? t('worseTitle') : t('smallTitle');
      const why = softer ? t('worseWhy', { s: report.ssim.toFixed(2) }) : t('smallWhy', { kb: formatBytes(report.toBytes), w: report.toW, h: report.toH });
      const card = show(
        '<div class="head">' + ICON.warn + '<div class="ttl"><b>' + esc(title) + '</b><span>' + esc(why) + '</span></div></div>' +
        '<div class="row">' + btn('sec', 'use', esc(t('useAnyway'))) + (preview && preview.after ? btn('gh', 'preview', esc(t('preview')), ' aria-expanded="false"') : '') + btn('gh', 'orig', esc(t('uploadOriginal'))) + '</div>',
        { role: 'alertdialog', anchor, label: title, say: title + '. ' + why, focus: '[data-a=preview], [data-a=use]' });
      if (report.ssim != null) card.dataset.ssim = String(report.ssim);
      attachPreview(card, preview, report);
      card.querySelector('[data-a=use]').onclick = () => { hide(); onUse(); };
      card.querySelector('[data-a=orig]').onclick = () => { hide(); onOriginal(); };
      card.querySelector('[data-a=close]').onclick = () => { hide(); onOriginal(); };
    },
    pages({ thumbs, pages, maxPages, pick, onKeep, onCancel }, anchor) {
      // pick: choose the one page that becomes the picture (radio buttons); otherwise keep up to maxPages.
      const kind = pick ? 'radio' : 'checkbox';
      const items = (thumbs || []).map((_, i) => '<label' + (i < maxPages ? ' class="on"' : '') + '><span class="th"><canvas aria-hidden="true" data-i="' + i + '"></canvas><input type="' + kind + '" name="uz-pg" data-i="' + i + '"' + (i < maxPages ? ' checked' : '') + ' aria-label="' + esc(t(pick ? 'usePage' : 'keepPage', { i: i + 1 })) + '"></span><span aria-hidden="true">' + esc(t('page', { i: i + 1 })) + '</span></label>').join('');
      const why = (pick ? t('pickPageWhy', { p: pages }) : t('pdfHas', { p: pages, n: maxPages })) + (pages > (thumbs || []).length ? t('showingFirst', { k: thumbs.length }) : '');
      const card = show(
        '<div class="ttl"><b>' + esc(pick ? t('pickPageTitle') : t('keepUpTo', { n: maxPages })) + '</b><span>' + esc(why) + '</span></div>' +
        '<div class="pg" role="group" aria-label="' + esc(t('choosePages')) + '">' + items + '</div>' +
        '<div class="row"><span class="count" data-a="count" aria-live="polite"></span></div>' +
        '<div class="row">' + btn('pri', 'keep', esc(t(pick ? 'useThisPage' : 'keepThese'))) + btn('gh', 'cancel', esc(t('uploadOriginal'))) + '</div>',
        { role: 'dialog', anchor, label: t('choosePages'), say: t('keepUpTo', { n: maxPages }) + '. ' + why, focus: '.pg input' });
      card.classList.add('wide');
      // Thumbnails arrive as JPEG bytes. Drawn on canvases, because a site's security policy can block image URLs.
      (thumbs || []).forEach((b, i) => {
        drawInto(card.querySelector('canvas[data-i="' + i + '"]'), new Blob([b], { type: 'image/jpeg' }), 152, 216).catch(() => {});
      });
      const boxes = [...card.querySelectorAll('.pg input')];
      const keepBtn = card.querySelector('[data-a=keep]');
      const update = () => {
        const n = boxes.filter((b) => b.checked).length;
        card.querySelector('[data-a=count]').textContent = pick ? '' : t('selected', { n, m: maxPages });
        keepBtn.disabled = n === 0 || n > maxPages;
        boxes.forEach((b) => b.closest('label').classList.toggle('on', b.checked));
      };
      boxes.forEach((b) => (b.onchange = update));
      update();
      keepBtn.onclick = () => { const keep = boxes.filter((b) => b.checked).map((b) => Number(b.dataset.i)); hide(); onKeep(keep); };
      card.querySelector('[data-a=cancel]').onclick = () => { hide(); onCancel(); };
      card.querySelector('[data-a=close]').onclick = () => { hide(); onCancel(); };
    },
    retry(text, anchor) {
      show('<div class="ttl"><b>' + esc(t('retryTitle')) + '</b></div>' +
        '<div class="box warnbox">' + esc(t('siteSaidQuote', { t: text })) + '</div>' +
        '<span class="note">' + esc(t('fixingAgain')) + '</span><div class="bar" aria-hidden="true"><i></i></div>',
        { anchor, label: t('retryTitle'), say: t('retryTitle') + '. ' + t('fixingAgain') });
    },
    siteSaid(text, anchor) {
      const card = show('<div class="head">' + ICON.warn + '<div class="ttl"><b>' + esc(t('rejectedTitle')) + '</b><span>' + esc(t('rejectedWhy')) + '</span></div></div>' +
        '<div class="box warnbox">' + esc(t('siteSaidQuote', { t: text })) + '</div>' +
        '<div class="row">' + btn('sec', 'ok', esc(t('gotIt'))) + '</div>',
        { role: 'alert', anchor, label: t('rejectedTitle'), say: t('rejectedTitle') + '. ' + t('rejectedWhy') });
      card.querySelector('[data-a=ok]').onclick = hide;
    },
    error({ title, reason, steps }, anchor) {
      const card = show('<div class="head">' + ICON.err + '<div class="ttl"><b>' + esc(title) + '</b><span>' + esc(reason || '') + '</span></div></div>' +
        (steps ? '<ol>' + steps.map((s2) => '<li>' + esc(s2) + '</li>').join('') + '</ol>' : '') +
        '<div class="row">' + btn('sec', 'ok', esc(t('gotIt'))) + '</div><span class="safe">' + esc(t('originalKept')) + '</span>',
        { role: 'alert', anchor, label: title, say: title + '. ' + (reason || '') + ' ' + t('originalKept') });
      card.querySelector('[data-a=ok]').onclick = hide;
    },
  };
}

export function describeRule(rule) {
  if (!rule) return '';
  const bits = [];
  if (rule.types && rule.types.length) {
    const t = rule.types.find((x) => /jpeg|png|webp/.test(x));
    if (t) bits.push(t.split('/')[1].replace('jpeg', 'JPG').toUpperCase());
    else if (rule.types.includes('application/pdf')) bits.push('PDF');
  }
  if (rule.pages) bits.push(t('upToPages', { n: rule.pages }));
  if (rule.sizeKB) {
    const { min, max } = rule.sizeKB;
    if (min != null && max != null) bits.push(min + '–' + max + ' KB');
    else if (max != null) bits.push(t('under', { x: max >= 1024 ? +(max / 1024).toFixed(1) + ' MB' : max + ' KB' }));
    else if (min != null) bits.push(t('atLeastKB', { n: min }));
  }
  if (rule.pixels && !rule.fallback) bits.push(rule.pixels.width + '×' + rule.pixels.height + ' px');
  return bits.join(', ');
}
