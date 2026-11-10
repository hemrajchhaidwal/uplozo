// Exam season logic for the daily SEO report: which form windows are open or coming up, and which to warn about.
// Pure functions (no network), tested in tests/unit/season.test.mjs.

const DAY = 86400000;
const utc = (s) => Date.parse(s + 'T00:00:00Z');
const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const WARN_DAYS = 21; // warn this many days before a window opens
export const LOOKAHEAD = 45; // list windows opening within this many days

// The window that is open on `today`, or else the next one to open. `usual` repeats every year; a window whose end
// is before its start runs over New Year.
export function nextWindow(s, today) {
  const t = utc(today);
  if (s.confirmed && s.confirmed.from && s.confirmed.to && utc(s.confirmed.to) >= t) {
    return { from: s.confirmed.from, to: s.confirmed.to, confirmed: true, source: s.confirmed.source || '' };
  }
  const y = Number(today.slice(0, 4));
  for (const year of [y - 1, y, y + 1]) {
    const from = year + '-' + s.usual.from;
    const to = (s.usual.to < s.usual.from ? year + 1 : year) + '-' + s.usual.to;
    if (utc(to) >= t) return { from, to, confirmed: false };
  }
  return null;
}

// Status of every season on `today`. `exams` gives each guide's `checked` date; `warned` holds keys already warned.
export function seasonStatus(seasons, exams, today, warned = {}) {
  const t = utc(today);
  const bySlug = Object.fromEntries(exams.map((e) => [e.slug, e]));
  const rows = [];
  for (const s of seasons) {
    const w = nextWindow(s, today);
    if (!w) continue;
    const days = Math.round((utc(w.from) - t) / DAY);
    const state = days <= 0 ? 'open' : days <= LOOKAHEAD ? 'soon' : 'later';
    const guide = s.guide ? bySlug[s.guide] || null : null;
    // A guide checked before this window's notice could have been out is due for a re-check against the new notice.
    const stale = !!guide && (!guide.checked || utc(guide.checked) < utc(w.from) - 30 * DAY);
    const key = s.id + '|' + w.from;
    const warn = state === 'soon' && days <= WARN_DAYS && !warned[key];
    rows.push({ id: s.id, name: s.name, guide: s.guide, hasGuide: !!guide, checked: guide ? guide.checked : null, official: s.official,
      from: w.from, to: w.to, confirmed: w.confirmed, source: w.source || '', days, state, stale, key, warn, basis: s.basis });
  }
  return rows.sort((a, b) => a.days - b.days);
}

const nice = (d) => new Date(utc(d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

// Markdown section for the report, plus the alert lines for windows reaching WARN_DAYS for the first time.
export function seasonReport(rows, origin) {
  const lines = [], alerts = [];
  const active = rows.filter((r) => r.state !== 'later');
  if (!active.length) {
    const next = rows.find((r) => r.state === 'later');
    lines.push('No exam forms open or opening in the next ' + LOOKAHEAD + ' days.' + (next ? ' Next: ' + next.name + ', usually from ' + nice(next.from) + ' (in ' + next.days + ' days).' : ''));
    return { lines, alerts };
  }
  for (const r of active) {
    const when = (r.confirmed ? 'official dates ' : 'usually ') + nice(r.from) + ' – ' + nice(r.to);
    const head = r.state === 'open' ? '**' + r.name + ': ' + (r.confirmed ? 'form open' : 'form probably open') + '** (' + when + ')'
      : '**' + r.name + ': opens in ' + r.days + ' days** (' + when + ')';
    lines.push('- ' + head);
    const todo = [];
    if (!r.confirmed) todo.push('Confirm the dates on the [official site](' + r.official + ') and add them to `site/content/seasons.mjs` (`confirmed`).');
    if (r.hasGuide) {
      const url = origin + '/exams/' + r.guide + '/';
      if (r.stale) todo.push('The [guide](' + url + ') was last checked ' + r.checked + ': re-check every upload limit against the new notice, then update its edition, figures and `checked` date.');
      todo.push(r.state === 'open' ? 'Share the [guide](' + url + ') where applicants ask (Telegram groups, Quora), and post a Short: "' + r.name + ' photo and signature size".'
        : 'Prepare a Short for the opening day: "' + r.name + ' photo and signature size", linking the [guide](' + url + ').');
    } else {
      todo.push('No guide yet. Add one when the official notice gives the upload limits (the Monday run can draft it; it must use only the official figures).');
    }
    lines.push(...todo.map((x) => '  - ' + x));
    if (r.warn) alerts.push(r.name + ' form usually opens in ' + r.days + ' days (' + nice(r.from) + ')' + (r.hasGuide ? (r.stale ? ': re-check its guide.' : ': promote its guide.') : ': no guide yet.'));
  }
  return { lines, alerts };
}
