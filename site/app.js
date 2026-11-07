// Uplozo landing page: store link, demo video (silent preview, then "Play with sound"), header, copy email.
(() => {
  // Set by the Deploy site workflow once the Chrome Web Store listing exists.
  const STORE_URL = '__CWS_URL__';
  const $ = (s) => document.querySelector(s);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (/^https:\/\//.test(STORE_URL)) {
    document.querySelectorAll('.js-install').forEach((a) => {
      a.href = STORE_URL; a.rel = 'noopener';
      a.textContent = a.classList.contains('sm') ? 'Add to Chrome' : 'Add to Chrome, it’s free';
    });
    document.querySelectorAll('.js-notify').forEach((n) => (n.hidden = true));
  }

  const top = $('#top');
  const onScroll = () => top.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // The video plays silently (with captions) when it comes into view. "Play with sound" restarts it with the voice.
  const v = $('#demo-video'), btn = $('#sound'), label = $('#sound-t');
  let withSound = false;
  btn.addEventListener('click', () => {
    if (!withSound) {
      withSound = true; v.muted = false; v.loop = false; v.controls = true; v.currentTime = 0;
      v.play().catch(() => {}); btn.hidden = true;
    }
  });
  v.addEventListener('ended', () => { if (withSound) { withSound = false; v.muted = true; v.loop = true; v.controls = false; btn.hidden = false; label.textContent = 'Play again with sound'; } });
  // Clicking "Watch the demo" also starts it with sound.
  document.querySelectorAll('a[href="#demo"]').forEach((a) => a.addEventListener('click', () => setTimeout(() => btn.hidden || btn.click(), 450)));
  if (!reduce && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      if (withSound) { if (!e.isIntersecting) v.pause(); return; }
      if (e.isIntersecting) v.play().catch(() => {}); else v.pause();
    }, { threshold: 0.35 }).observe(v);
  }

  const copy = $('#copy-mail');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('uplozo@globlly.com'); copy.textContent = 'Copied'; setTimeout(() => (copy.textContent = 'Copy'), 1500); }
    catch { const r = document.createRange(); r.selectNodeContents($('#mail')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  });
})();
