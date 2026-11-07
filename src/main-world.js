// Runs in the page's own world (not the extension's), at document_start.
// Many portals reject a file with alert("File size should be less than 50 KB"). The extension can't see
// alert() from its isolated world, so this passes the message along. The alert still shows as normal.
(() => {
  const KEY = '__uplozoAlertHook';
  if (window[KEY]) return;
  window[KEY] = true;
  const original = window.alert;
  const hooked = function alert(message) {
    try { window.postMessage({ __uplozo: 'alert', text: String(message == null ? '' : message).slice(0, 500) }, '*'); } catch (e) { /* ignore */ }
    return original.apply(this, arguments);
  };
  try {
    Object.defineProperty(hooked, 'toString', { value: () => original.toString() });
    window.alert = hooked;
  } catch (e) { /* page locked alert down; nothing to do */ }
})();
