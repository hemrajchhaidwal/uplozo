import { test } from 'node:test';
import assert from 'node:assert/strict';
import { versionLinks } from '../../scripts/version-assets.mjs';

test('local CSS and JS links get a content version, everything else is left alone', () => {
  const h = (u) => (u.includes('missing') ? '' : 'abc123');
  assert.equal(versionLinks('<link rel="stylesheet" href="/assets/site.css">', h), '<link rel="stylesheet" href="/assets/site.css?v=abc123">');
  assert.equal(versionLinks('<script src="app.js"></script>', h), '<script src="app.js?v=abc123"></script>');
  assert.equal(versionLinks('<link href="https://fonts.googleapis.com/css2?family=X">', h), '<link href="https://fonts.googleapis.com/css2?family=X">');
  assert.equal(versionLinks('<a href="/tools/">x</a><img src="/media/a.webp">', h), '<a href="/tools/">x</a><img src="/media/a.webp">');
  assert.equal(versionLinks('<script src="/assets/missing.js"></script>', h), '<script src="/assets/missing.js"></script>');
  assert.equal(versionLinks('<script src="/assets/tool.js?v=1"></script>', h), '<script src="/assets/tool.js?v=1"></script>');
});
