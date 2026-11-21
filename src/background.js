// Service worker: routes conversion jobs from pages to the offscreen document, relays cards between
// frames and the main page, handles the keyboard shortcut, and opens the welcome tab on install.
import { record, count, flush, sendFeedback, retryFeedback, syncRules } from './lib/reporter.js';
import { settings, saveSettings } from './lib/store.js';
import { isDevTestPage, DEV_BACKUP_KEY } from './lib/devpage.js';
import { cleanOpener, OPENER_MS } from './lib/opener.js';
/* global UPLOZO_DEV */
const DEV = UPLOZO_DEV; // true only in the DEV test copy (build.mjs)

let creating = null;
// Per tab: the limits written next to the last link or button clicked (numbers and file types only, never page
// text), so a file field in a popup frame can use them. Memory only; gone when the tab closes.
const openers = new Map();
try { chrome.tabs.onRemoved.addListener((id) => openers.delete(id)); } catch { /* no tabs API here */ }

// ---- Error reports, feedback and community rules (see lib/reporter.js for what is sent) ----
self.addEventListener('error', (e) => record({ type: 'crash', code: 'crash', stage: 'background', msg: e.message, stack: e.error && e.error.stack }).catch(() => {}));
self.addEventListener('unhandledrejection', (e) => record({ type: 'crash', code: 'crash', stage: 'background', msg: String((e.reason && e.reason.message) || e.reason), stack: e.reason && e.reason.stack }).catch(() => {}));
if (chrome.alarms) {
  chrome.alarms.create('uplozo-flush', { periodInMinutes: 30 });
  chrome.alarms.create('uplozo-rules', { periodInMinutes: 360 });
  chrome.alarms.onAlarm.addListener((a) => {
    if (a.name === 'uplozo-flush' || a.name === 'uplozo-flush-soon') { flush().catch(() => {}); retryFeedback().catch(() => {}); }
    if (a.name === 'uplozo-rules') syncRules().catch(() => {});
  });
}
// For debugging from the service worker console (and the tests): send now, refresh rules now.
self.__uplozo = { flush, syncRules, record };


async function ensureOffscreen() {
  const url = chrome.runtime.getURL('offscreen.html');
  if (chrome.runtime.getContexts) {
    const ctx = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [url] });
    if (ctx.length) return;
  }
  if (!creating) {
    creating = chrome.offscreen
      .createDocument({ url: 'offscreen.html', reasons: ['BLOBS'], justification: 'Convert images on the device with canvas and WebAssembly.' })
      .catch((e) => { if (!String(e).includes('single offscreen')) throw e; })
      .finally(() => { creating = null; });
  }
  await creating;
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg) return false;
  const tabId = sender.tab && sender.tab.id;
  const ours = sender.id === chrome.runtime.id;

  if (ours && msg.type === 'uplozo:log') { record({ ...msg.event, host: msg.event && msg.event.host }).catch(() => {}); return false; }
  if (ours && msg.type === 'uplozo:count') { count(msg.name, msg.extra || {}).catch(() => {}); return false; }
  // DEV test copy only: status, settings and reload for the live tester.
  // Accepted only from the main frame of the test page (checked again here, not just in the page).
  // backup: keep a copy of the owner's own data (settings, learned site limits). An existing copy is never
  //         overwritten, so a test that stopped half-way can't replace the owner's data with test data.
  // reset:  clear everything except that copy.   restore: put the copy back and delete it.
  if (UPLOZO_DEV && ours && msg.type === 'uplozo:dev') {
    if (sender.frameId !== 0 || !isDevTestPage(sender.url)) { reply({ ok: false, error: 'not the test page' }); return false; }
    (async () => {
      const version = chrome.runtime.getManifest().version;
      const local = chrome.storage.local;
      const backup = async () => (await local.get(DEV_BACKUP_KEY))[DEV_BACKUP_KEY];
      if (msg.cmd === 'reload') { reply({ ok: true, version, reloading: true }); setTimeout(() => chrome.runtime.reload(), 150); return; }
      if (msg.cmd === 'settings' && msg.patch && typeof msg.patch === 'object') await saveSettings(msg.patch);
      if (msg.cmd === 'backup' && !(await backup())) {
        const data = await local.get(null);
        delete data[DEV_BACKUP_KEY];
        await local.set({ [DEV_BACKUP_KEY]: { at: Date.now(), data } });
      }
      if (msg.cmd === 'reset') {
        const keep = await backup();
        await local.clear();
        if (keep) await local.set({ [DEV_BACKUP_KEY]: keep });
      }
      if (msg.cmd === 'restore') {
        const keep = await backup();
        if (!keep) { reply({ ok: false, version, error: 'no backup' }); return; }
        await local.clear();
        await local.set(keep.data || {});
      }
      const b = await backup();
      // id: Chrome derives an unpacked copy's ID from its folder, so the live test can tell if DEV is loaded from the wrong folder.
      reply({ ok: true, version, id: chrome.runtime.id, settings: await settings(), backup: b ? { at: b.at, keys: Object.keys(b.data || {}).length } : null });
    })();
    return true;
  }
  if (ours && msg.type === 'uplozo:rules-changed') { syncRules().catch(() => {}); return false; }
  if (ours && msg.type === 'uplozo:feedback') { sendFeedback(msg.data || {}).then(reply, () => reply({ ok: false })); return true; }

  if (ours && msg.type === 'uplozo:opener') {
    if (msg.clear) { if (tabId != null && sender.frameId === 0) openers.delete(tabId); return false; } // a new page in the tab
    const rule = cleanOpener(msg.rule);
    if (tabId != null && rule) openers.set(tabId, { rule, at: Date.now() });
    return false;
  }
  if (ours && msg.type === 'uplozo:opener-get') {
    const o = tabId != null ? openers.get(tabId) : null;
    reply({ rule: o && Date.now() - o.at < OPENER_MS ? o.rule : null });
    return false;
  }
  // Parts of a big file going to the converter, or of a big result coming back (lib/chunks.js).
  if (ours && (msg.type === 'uplozo:put' || msg.type === 'uplozo:get' || msg.type === 'uplozo:drop')) {
    (async () => {
      try {
        await ensureOffscreen();
        reply((await chrome.runtime.sendMessage({ ...msg, type: msg.type.slice(7), target: 'offscreen' })) || { ok: false });
      } catch (e) { reply({ ok: false, reason: (e && e.message) || '' }); }
    })();
    return true;
  }

  // A frame asks the main page of its own tab to show a card.
  if (msg.type === 'uplozo:card') {
    if (tabId == null || !sender.frameId) { reply({ ok: false }); return false; }
    chrome.tabs.sendMessage(tabId, { ...msg, from: sender.frameId }, { frameId: 0 })
      .then((r) => reply(r || { ok: false }), () => reply({ ok: false }));
    return true;
  }
  // The main page reports a button press back to the frame that owns the card.
  if (msg.type === 'uplozo:cb') {
    if (tabId == null || sender.frameId !== 0 || typeof msg.to !== 'number') return false;
    chrome.tabs.sendMessage(tabId, msg, { frameId: msg.to }).catch(() => {});
    return false;
  }

  if (msg.type !== 'uplozo:convert' && msg.type !== 'uplozo:job') return false;
  (async () => {
    try {
      await ensureOffscreen();
      const res = await chrome.runtime.sendMessage({ ...msg, type: msg.type === 'uplozo:job' ? 'job' : 'convert', target: 'offscreen' });
      reply(res || { ok: false, reason: '' });
    } catch (e) {
      reply({ ok: false, reason: (e && e.message) || '' });
    }
  })();
  return true;
});

// Alt+Shift+U: move keyboard focus to the card on the page (any frame that has one answers).
chrome.commands && chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'focus-card') return;
  const t = tab || (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  if (t && t.id != null) chrome.tabs.sendMessage(t.id, { type: 'uplozo:focus-card' }).catch(() => {});
});

// ---- Ask-per-site build: no blanket access. Scripts run only on sites the user allowed from the popup. ----
const ASK = !((chrome.runtime.getManifest().content_scripts || []).length);
const SCRIPTS = (matches) => [
  { id: 'uplozo-main', js: ['main-world.js'], matches, runAt: 'document_start', allFrames: true, matchOriginAsFallback: true, world: 'MAIN', persistAcrossSessions: true },
  { id: 'uplozo', js: ['content.js'], matches, runAt: 'document_start', allFrames: true, matchOriginAsFallback: true, persistAcrossSessions: true },
];
async function syncScripts() {
  if (!ASK || !chrome.scripting) return;
  const { origins = [] } = await chrome.permissions.getAll();
  const ids = (await chrome.scripting.getRegisteredContentScripts()).map((x) => x.id);
  if (ids.length) await chrome.scripting.unregisterContentScripts({ ids });
  const matches = origins.filter((o) => /^(https?|file):/.test(o));
  if (matches.length) await chrome.scripting.registerContentScripts(SCRIPTS(matches));
}
// Start right away in tabs already open on a site the user just allowed, so no reload is needed.
async function injectInto(origins) {
  const tabs = await chrome.tabs.query({ url: origins });
  for (const tb of tabs) {
    const target = { tabId: tb.id, allFrames: true };
    await chrome.scripting.executeScript({ target, files: ['main-world.js'], world: 'MAIN' }).catch(() => {});
    await chrome.scripting.executeScript({ target, files: ['content.js'] }).catch(() => {});
  }
}
if (ASK && chrome.permissions) {
  chrome.permissions.onAdded.addListener(async (p) => { await syncScripts(); if (p.origins && p.origins.length) await injectInto(p.origins); });
  chrome.permissions.onRemoved.addListener(syncScripts);
  chrome.runtime.onStartup.addListener(syncScripts);
}
if (chrome.runtime.onStartup) {
  chrome.runtime.onStartup.addListener(() => { syncRules().catch(() => {}); flush().catch(() => {}); });
}

chrome.runtime.onInstalled.addListener((d) => {
  syncScripts().catch(() => {});
  syncRules().catch(() => {});
  if (d.reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
});
