import { settings, saveSettings, setSiteEnabled } from './lib/store.js';
import { t, setLang, resolveLang, applyI18n } from './lib/i18n.js';
import { describeRule } from './ui/card.js';

const $ = (id) => document.getElementById(id);
const say = (text) => { $('msg').textContent = ''; setTimeout(() => { $('msg').textContent = text; }, 50); };
const kb = (r) => (r.sizeKB ? (r.sizeKB.min != null ? r.sizeKB.min + '–' + r.sizeKB.max + ' KB' : t('under', { x: r.sizeKB.max + ' KB' })) : '—');

async function render() {
  const s = await settings();
  setLang(resolveLang(s.language));
  applyI18n();
  document.title = t('setTitle');
  const mail = document.createElement('a'); mail.href = 'mailto:uplozo@globlly.com'; mail.textContent = 'uplozo@globlly.com';
  const [before, after] = t('contact', { email: '\u0000' }).split('\u0000');
  $('contact').replaceChildren(before, mail, after || '');
  $('enabled').setAttribute('aria-checked', String(s.enabled));
  $('enabled').onclick = async () => { await saveSettings({ enabled: !s.enabled }); render(); };
  for (const k of ['telemetry', 'shareSites', 'remoteRules', 'cleanup']) {
    $(k).setAttribute('aria-checked', String(!!s[k]));
    $(k).onclick = async () => { await saveSettings({ [k]: !s[k] }); if (k === 'remoteRules') chrome.runtime.sendMessage({ type: 'uplozo:rules-changed' }).catch(() => {}); render(); };
  }
  $('language').value = s.language || 'auto';
  $('language').onchange = async (e) => { await saveSettings({ language: e.target.value }); render(); };
  $('position').value = s.position;
  $('position').onchange = (e) => saveSettings({ position: e.target.value });
  $('photoName').value = s.photoName || '';
  $('photoName').onchange = (e) => saveSettings({ photoName: e.target.value.trim().slice(0, 40) });
  $('autoHide').value = String(s.autoHideMs);
  $('autoHide').onchange = (e) => saveSettings({ autoHideMs: Number(e.target.value) });

  const { rules = {}, sites = {} } = await chrome.storage.local.get(['rules', 'sites']);
  const body = $('rules'); body.innerHTML = '';
  const rows = Object.entries(rules).flatMap(([host, fields]) => Object.entries(fields).map(([f, r]) => [host, f, r]));
  if (!rows.length) { const tr = body.insertRow(); const td = tr.insertCell(); td.colSpan = 6; td.className = 'muted'; td.textContent = t('noSavedRules'); }
  rows.forEach(([host, field, r]) => {
    const tr = body.insertRow();
    [host, field, (r.types || []).map((x) => x.split('/')[1].replace('jpeg', 'JPG').toUpperCase()).join(', ') || '—', kb(r), r.pixels ? r.pixels.width + '×' + r.pixels.height : '—'].forEach((v) => { tr.insertCell().textContent = v; });
    tr.title = describeRule(r);
    const b = document.createElement('button'); b.className = 'btn gh'; b.textContent = t('remove'); b.setAttribute('aria-label', t('removeRuleFor', { field, host }));
    b.onclick = async () => { delete rules[host][field]; if (!Object.keys(rules[host]).length) delete rules[host]; await chrome.storage.local.set({ rules }); render(); $('export').focus(); };
    tr.insertCell().appendChild(b);
  });

  // Ask-per-site build: list the sites the user allowed, with a way to take access back.
  if (!(chrome.runtime.getManifest().host_permissions || []).length) {
    $('allowedBox').hidden = false;
    const al = $('allowed'); al.innerHTML = '';
    const { origins = [] } = await chrome.permissions.getAll();
    const list = origins.filter((o) => /^(https?|file):/.test(o));
    if (!list.length) { const li = document.createElement('li'); li.className = 'muted'; li.textContent = t('noneAllowed'); al.appendChild(li); }
    list.forEach((o) => {
      const host = o.replace(/^\w+:\/\//, '').replace(/\/\*$/, '') || o;
      const li = document.createElement('li'); li.textContent = host + ' ';
      const b = document.createElement('button'); b.className = 'btn gh'; b.textContent = t('removeAccess'); b.setAttribute('aria-label', t('removeAccessFor', { host }));
      b.onclick = async () => { await chrome.permissions.remove({ origins: [o] }); render(); };
      li.appendChild(b); al.appendChild(li);
    });
  }

  const ul = $('sites'); ul.innerHTML = '';
  const off = Object.entries(sites).filter(([, v]) => v.enabled === false);
  if (!off.length) { const li = document.createElement('li'); li.className = 'muted'; li.textContent = t('noneOff'); ul.appendChild(li); }
  off.forEach(([host]) => {
    const li = document.createElement('li'); li.textContent = host + ' ';
    const b = document.createElement('button'); b.className = 'btn gh'; b.textContent = t('turnBackOn'); b.setAttribute('aria-label', t('turnBackOn') + ': ' + host);
    b.onclick = async () => { await setSiteEnabled(host, true); render(); };
    li.appendChild(b); ul.appendChild(li);
  });
}

$('export').onclick = async () => {
  const { rules = {} } = await chrome.storage.local.get('rules');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ uplozoRules: 1, rules }, null, 2)], { type: 'application/json' }));
  a.download = 'uplozo-rules.json'; a.click();
};
$('importBtn').onclick = () => $('import').click();
$('import').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data || typeof data.rules !== 'object') throw new Error('bad');
    const { rules = {} } = await chrome.storage.local.get('rules');
    for (const [h, fields] of Object.entries(data.rules)) rules[h] = { ...(rules[h] || {}), ...fields };
    await chrome.storage.local.set({ rules });
    await render();
    say(t('imported'));
  } catch { say(t('notExport')); }
  e.target.value = '';
};
$('clear').onclick = async () => {
  if (!confirm(t('confirmClear'))) return;
  await chrome.storage.local.remove(['rules', 'recent']);
  await render();
  say(t('cleared'));
};

render();
