// "Report a problem" page. Opened from the toolbar menu (with ?host= for the current site) or from Settings.
import { settings } from './lib/store.js';
import { t, setLang, resolveLang, applyI18n } from './lib/i18n.js';

const $ = (id) => document.getElementById(id);
settings().then((s) => { setLang(resolveLang(s.language)); applyI18n(); document.title = t('fbPageTitle'); });
const host = new URLSearchParams(location.search).get('host');
if (host) $('site').value = host.replace(/^www\./, '');

$('fb').onsubmit = async (e) => {
  e.preventDefault();
  const site = $('site').value.trim().replace(/^https?:\/\//, '').split(/[/?#]/)[0];
  $('send').disabled = true;
  const res = await chrome.runtime.sendMessage({ type: 'uplozo:feedback', data: {
    category: (document.querySelector('input[name=cat]:checked') || {}).value,
    text: $('text').value, email: $('email').value.trim(), host: site, includeSite: !!site,
  } }).catch(() => ({ ok: false }));
  $('status').textContent = res && res.ok ? t('fbSent') : t('fbFail');
  $('status').style.color = res && res.ok ? 'var(--ok)' : 'var(--warn)';
  if (res && res.ok) { $('text').value = ''; } else { $('send').disabled = false; }
};
