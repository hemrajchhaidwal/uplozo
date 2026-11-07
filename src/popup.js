import { settings, saveSettings, setSiteEnabled } from './lib/store.js';
import { t, setLang, resolveLang, applyI18n } from './lib/i18n.js';
import { describeRule } from './ui/card.js';

const $ = (id) => document.getElementById(id);
const ago = (at) => { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? t('ago_now') : m < 60 ? t('ago_min', { n: m }) : t('ago_h', { n: Math.round(m / 60) }); };
const OPTIONAL_HOSTS = !(chrome.runtime.getManifest().host_permissions || []).length;

function li(text, right, cls) {
  const el = document.createElement('li');
  if (cls) el.className = cls;
  const a = document.createElement('span'); a.textContent = text; el.appendChild(a);
  if (right) { const b = document.createElement('span'); b.className = 'w'; b.textContent = right; el.appendChild(b); }
  return el;
}

async function render() {
  const s = await settings();
  setLang(resolveLang(s.language));
  applyI18n();
  // ?tab=<id> opens the menu for a given tab (used when the menu is opened as a page, e.g. by tests).
  const forced = Number(new URLSearchParams(location.search).get('tab'));
  const tab = forced ? await chrome.tabs.get(forced) : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  let host = '', origin = '';
  try { const u = new URL(tab && tab.url); if (/^https?:$|^file:$/.test(u.protocol)) { host = u.hostname || 'local-file'; origin = u.protocol === 'file:' ? 'file:///*' : u.origin + '/*'; } } catch { /* no url */ }
  const { sites = {}, recent = {}, rules = {} } = await chrome.storage.local.get(['sites', 'recent', 'rules']);
  const paused = s.pausedUntil && Date.now() < s.pausedUntil;
  const siteOn = !(sites[host] && sites[host].enabled === false);
  const on = s.enabled && !paused && siteOn;

  $('status').className = 'pill ' + (on ? 'on' : 'off');
  $('statusText').textContent = !s.enabled ? t('st_off') : paused ? t('st_paused') : siteOn ? t('st_on') : t('st_offHere');

  if (!host) {
    $('main').innerHTML = '';
    const p = document.createElement('p'); p.className = 'na'; p.textContent = t('cantRun'); $('main').appendChild(p);
    return;
  }

  // The ask-per-site build: Uplozo runs only where you allowed it.
  if (OPTIONAL_HOSTS && !(await chrome.permissions.contains({ origins: [origin] }))) {
    $('main').innerHTML = '';
    const box = document.createElement('div'); box.className = 'allow';
    const p = document.createElement('p'); p.style.margin = '0'; p.textContent = t('needAccess') + ' (' + host + ')';
    const b = document.createElement('button'); b.className = 'btn pri'; b.id = 'allow'; b.textContent = t('allowSite');
    b.onclick = async () => {
      const ok = await chrome.permissions.request({ origins: [origin] });
      if (ok) { p.textContent = t('allowedSite'); b.remove(); }
    };
    box.append(p, b); $('main').appendChild(box);
    return;
  }

  $('report').href = 'feedback.html?host=' + encodeURIComponent(host);
  $('host').textContent = host;
  $('fav').textContent = host.replace(/^www\./, '')[0].toUpperCase();
  const mine = recent[host] || [];
  $('count').textContent = mine.length ? t('fixedHereCount', { n: mine.length }) : t('noneFixedHere');
  $('siteSw').setAttribute('aria-checked', String(siteOn));
  $('siteSw').onclick = async () => { await setSiteEnabled(host, !siteOn); render(); };

  const r = $('recent'); r.innerHTML = '';
  if (!mine.length) r.appendChild(li(t('nothingYet'), '', 'empty'));
  mine.forEach((x) => r.appendChild(li(x.field + ' · ' + x.from + ' → ' + x.to, ago(x.at))));

  const ru = $('rules'); ru.innerHTML = '';
  const list = Object.entries(rules[host] || {});
  if (!list.length) ru.appendChild(li(t('noRulesYet'), '', 'empty'));
  list.forEach(([field, rule]) => ru.appendChild(li(field + ' · ' + describeRule(rule), '', 'rule')));

  $('pause').textContent = paused ? t('resumeNow') : t('pauseHour');
  $('pause').onclick = async () => { await saveSettings({ pausedUntil: paused ? 0 : Date.now() + 3600 * 1000 }); render(); };
}

render();
