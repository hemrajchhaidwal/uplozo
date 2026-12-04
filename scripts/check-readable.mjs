// Fails the build if any script in the package looks minified. The Chrome Web Store rejects code a reviewer
// can't read. Long lines that are only data (base64 fonts and wasm, number tables) are fine: they have no statements.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export function minifiedLines(text) {
  const bad = [];
  text.split('\n').forEach((line, i) => {
    if (line.length < 2000) return;
    const statements = (line.match(/;/g) || []).length + (line.match(/\bfunction\b|=>/g) || []).length;
    if (statements > 40) bad.push({ line: i + 1, length: line.length, statements });
  });
  return bad;
}

export function checkReadable(dir) {
  const problems = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (/\.min\.(m?js)$/.test(name)) problems.push(p + ': a .min file');
      if (!/\.m?js$/.test(name)) continue;
      for (const b of minifiedLines(readFileSync(p, 'utf8'))) problems.push(`${p}:${b.line} looks minified (${b.length} characters, ${b.statements} statements on one line)`);
    }
  };
  walk(dir);
  if (problems.length) throw new Error('Code the Chrome Web Store can\'t read:\n' + problems.join('\n'));
}
