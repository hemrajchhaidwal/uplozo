// Checks that run before an SEO pull request merges on its own (.github/workflows/seo-weekly.yml), and in the unit
// tests. Exam limits decide whether someone's form is accepted, so changes to them must come from an official site,
// say the same thing in the text as in the rule the tool applies, and are verified a second time before merging.
//
//   node scripts/seo/guard.mjs <base-ref>   compares site/content with <base-ref>; prints JSON
//     { ok, figures, problems[], changed[] }   figures = exam limits or confirmed dates changed (needs the second check)

const OFFICIAL = [/\.gov\.in$/, /\.nic\.in$/, /^(www\.)?ibps\.in$/, /^(www\.)?sbi\.co\.in$/, /^(www\.)?nta\.ac\.in$/, /^(www\.)?bank\.sbi$/];
export function isOfficial(url) {
  try { const u = new URL(url); return u.protocol === 'https:' && OFFICIAL.some((r) => r.test(u.hostname)); } catch { return false; }
}

const MIME = { JPG: 'image/jpeg', JPEG: 'image/jpeg', PNG: 'image/png', PDF: 'application/pdf' };
// The plain-language spec people read must state the same limits the tool applies.
export function specProblems(exam) {
  const out = [];
  for (const d of exam.docs || []) {
    const where = exam.slug + ' › ' + d.name + ': ';
    const r = d.rule || {}, s = String(d.spec || '');
    const first = (s.match(/^\s*([A-Z]{3,4})\b/) || [])[1];
    if (first && MIME[first] && r.types && !r.types.includes(MIME[first])) out.push(where + 'the text says ' + first + ' but the tool allows ' + r.types.join(', '));
    if (/\bKB\b/.test(s) && r.sizeKB && !s.includes(r.sizeKB.min + '–' + r.sizeKB.max + ' KB')) out.push(where + 'the tool uses ' + r.sizeKB.min + '–' + r.sizeKB.max + ' KB, which the text does not say');
    if (/\bKB\b/.test(s) && !r.sizeKB) out.push(where + 'the text gives a KB limit but the tool has none');
    if (/pixels/.test(s) && r.pixels && r.pixels.mode === 'exact' && !s.includes(r.pixels.width + ' × ' + r.pixels.height)) out.push(where + 'the tool makes ' + r.pixels.width + ' × ' + r.pixels.height + ' pixels, which the text does not say');
    if (r.sizeKB && !(r.sizeKB.min >= 0 && r.sizeKB.max > r.sizeKB.min && r.sizeKB.max <= 5000)) out.push(where + 'impossible KB range');
  }
  return out;
}

const figures = (e) => JSON.stringify({ edition: e.edition, docs: (e.docs || []).map((d) => [d.id, d.spec, d.rule]) });

// Compares two versions of the content. `before`/`after` are { exams, seasons }; `today` is YYYY-MM-DD.
export function compare(before, after, today) {
  const problems = [], changed = [];
  let figs = false;
  const old = Object.fromEntries(before.exams.map((e) => [e.slug, e]));
  for (const e of after.exams) {
    const o = old[e.slug];
    if (o && figures(o) === figures(e)) continue;
    figs = true; changed.push((o ? 'changed ' : 'new ') + 'exam guide ' + e.slug);
    if (!isOfficial(e.official)) problems.push(e.slug + ': `official` must be the exam\'s own website (got ' + e.official + ')');
    if (e.checked !== today) problems.push(e.slug + ': limits changed, so `checked` must be today (' + today + '), not ' + e.checked);
    problems.push(...specProblems(e));
  }
  for (const o of before.exams) if (!after.exams.some((e) => e.slug === o.slug)) { problems.push('exam guide ' + o.slug + ' was removed (never automatic)'); }
  const oldS = Object.fromEntries(before.seasons.map((s) => [s.id, s]));
  for (const s of after.seasons) {
    if (JSON.stringify(s.confirmed || null) === JSON.stringify((oldS[s.id] || {}).confirmed || null)) continue;
    if (!s.confirmed) continue;
    figs = true; changed.push('confirmed dates for ' + s.id);
    if (!isOfficial(s.confirmed.source)) problems.push(s.id + ': confirmed dates need an official `source` (got ' + s.confirmed.source + ')');
    if (!(s.confirmed.from <= s.confirmed.to)) problems.push(s.id + ': confirmed `from` is after `to`');
  }
  return { ok: problems.length === 0, figures: figs, problems, changed };
}

// CLI: node scripts/seo/guard.mjs origin/main
if (import.meta.url === 'file://' + process.argv[1]) {
  const { execFileSync } = await import('node:child_process');
  const { writeFileSync, mkdtempSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const base = process.argv[2] || 'origin/main';
  const dir = mkdtempSync(join(tmpdir(), 'seo-guard-'));
  const load = async (ref) => {
    if (!ref) return { exams: (await import('../../site/content/exams.mjs')).EXAMS, seasons: (await import('../../site/content/seasons.mjs')).SEASONS };
    const show = (f) => { try { return execFileSync('git', ['show', ref + ':' + f], { encoding: 'utf8' }); } catch { return null; } };
    const ex = show('site/content/exams.mjs'), se = show('site/content/seasons.mjs');
    writeFileSync(join(dir, 'exams.mjs'), ex || 'export const EXAMS = [];');
    writeFileSync(join(dir, 'seasons.mjs'), se || 'export const SEASONS = [];');
    return { exams: (await import(join(dir, 'exams.mjs'))).EXAMS, seasons: (await import(join(dir, 'seasons.mjs'))).SEASONS };
  };
  const today = new Date().toISOString().slice(0, 10);
  const res = compare(await load(base), await load(null), today);
  console.log(JSON.stringify(res, null, 1));
}
