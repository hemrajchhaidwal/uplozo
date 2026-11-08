// Everything Uplozo remembers lives in chrome.storage.local, on this computer only.
/* global UPLOZO_DEV */
const DEV = typeof UPLOZO_DEV !== 'undefined' && UPLOZO_DEV;
export const DEFAULTS = { enabled: true, pausedUntil: 0, position: 'right', autoHideMs: 15000, language: 'auto', telemetry: !DEV, shareSites: false, remoteRules: true, cleanup: true, photoName: '' }; // the DEV test copy never sends reports

const get = (keys) => chrome.storage.local.get(keys);
const set = (obj) => chrome.storage.local.set(obj);

export async function settings() {
  const { settings: s } = await get('settings');
  return { ...DEFAULTS, ...(s || {}) };
}

export async function saveSettings(patch) {
  const s = await settings();
  await set({ settings: { ...s, ...patch } });
}

/** Is Uplozo active on this host right now? */
export async function activeOn(host) {
  const [s, { sites }] = await Promise.all([settings(), get('sites')]);
  if (!s.enabled) return false;
  if (s.pausedUntil && Date.now() < s.pausedUntil) return false;
  return !(sites && sites[host] && sites[host].enabled === false);
}

export async function setSiteEnabled(host, enabled) {
  const { sites } = await get('sites');
  const next = { ...(sites || {}) };
  next[host] = { ...(next[host] || {}), enabled };
  await set({ sites: next });
}

export async function savedRule(host, key) {
  const { rules } = await get('rules');
  return (rules && rules[host] && rules[host][key]) || null;
}

export async function saveRule(host, key, rule, source) {
  const { rules } = await get('rules');
  const next = { ...(rules || {}) };
  next[host] = { ...(next[host] || {}), [key]: { ...rule, source, savedAt: Date.now() } };
  await set({ rules: next });
}

export async function addRecent(host, entry) {
  const { recent } = await get('recent');
  const next = { ...(recent || {}) };
  next[host] = [{ ...entry, at: Date.now() }, ...((next[host] || []).slice(0, 4))];
  await set({ recent: next });
}
