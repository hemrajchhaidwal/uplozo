// The practice field on the welcome page. Uplozo's own content script runs here too, so the pick is fixed live.
import { settings, saveSettings } from './lib/store.js';
import { t, setLang, resolveLang, applyI18n } from './lib/i18n.js';

const input = document.getElementById('practice');
const out = document.getElementById('result');
settings().then((s) => { setLang(resolveLang(s.language)); applyI18n(); document.title = t('welcomeTitle'); document.getElementById('shareSites').checked = !!s.shareSites; });
document.getElementById('shareSites').addEventListener('change', (e) => saveSettings({ shareSites: e.target.checked }));

input.addEventListener('change', () => {
  const f = input.files && input.files[0];
  if (!f) { out.textContent = t('practicePick'); return; }
  const kb = Math.round(f.size / 1024);
  const ok = f.type === 'image/jpeg' && kb >= 10 && kb <= 20;
  out.textContent = t(ok ? 'accepted' : 'wouldReject', { name: f.name, kb });
  out.style.color = ok ? 'var(--ok)' : 'var(--err)';
});
