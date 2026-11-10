// Monthly research for /ig-viral, from public YouTube Shorts data through the official YouTube Data API (no
// scraping, no login): Shorts from the last 90 days about the searches Uplozo serves, each with its channel's
// subscribers and the median views of that channel's recent videos, so a 40k-view Short from a 4k-subscriber channel
// stands out and a big channel's normal day doesn't. Prints a TSV for .claude/skills/ig-viral/swipe.py:
//   account  followers  median  views  hook        (hook = the Short's title; spoken hooks need captions access)
//   YT_API_KEY=... node scripts/seo/swipe-youtube.mjs > youtube.tsv
// Costs about 700 of the API's free 10,000 daily units.
const KEY = process.env.YT_API_KEY;
if (!KEY) { console.error('YT_API_KEY is not set.'); process.exit(1); }
const QUERIES = ['IBPS photo size', 'SSC photo signature size', 'NEET photo size', 'photo resize kb online form', 'signature resize 20kb', 'compress pdf 200kb', 'aadhaar pdf password'];
const api = async (path, params) => {
  const r = await fetch('https://www.googleapis.com/youtube/v3/' + path + '?' + new URLSearchParams({ ...params, key: KEY }));
  const j = await r.json();
  if (!r.ok) throw new Error(path + ': ' + ((j.error && j.error.message) || r.status));
  return j;
};
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; };
const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const clean = (s) => String(s).replace(/[\t\r\n]+/g, ' ').trim();

const since = new Date(Date.now() - 90 * 86400000).toISOString();
const ids = new Set();
for (const q of QUERIES) {
  const j = await api('search', { part: 'id', q, type: 'video', videoDuration: 'short', regionCode: 'IN', publishedAfter: since, order: 'viewCount', maxResults: '15' });
  for (const it of j.items || []) ids.add(it.id.videoId);
}
const videos = [];
for (const c of chunks([...ids], 50)) {
  const j = await api('videos', { part: 'snippet,statistics', id: c.join(',') });
  videos.push(...(j.items || []).map((v) => ({ id: v.id, title: v.snippet.title, channel: v.snippet.channelId, channelTitle: v.snippet.channelTitle, views: Number(v.statistics.viewCount || 0) })));
}
const channels = {};
for (const c of chunks([...new Set(videos.map((v) => v.channel))], 50)) {
  const j = await api('channels', { part: 'statistics,contentDetails,snippet', id: c.join(',') });
  for (const ch of j.items || []) channels[ch.id] = { subs: Number(ch.statistics.subscriberCount || 0), uploads: ch.contentDetails.relatedPlaylists.uploads, handle: ch.snippet.customUrl || ch.snippet.title };
}
// Each channel's normal day: the median views of its 12 most recent uploads.
for (const ch of Object.values(channels).slice(0, 40)) {
  try {
    const pl = await api('playlistItems', { part: 'contentDetails', playlistId: ch.uploads, maxResults: '12' });
    const vids = (pl.items || []).map((i) => i.contentDetails.videoId);
    const st = vids.length ? await api('videos', { part: 'statistics', id: vids.join(',') }) : { items: [] };
    ch.median = Math.round(median((st.items || []).map((v) => Number(v.statistics.viewCount || 0))));
  } catch { ch.median = 0; }
}
console.log(['account', 'followers', 'median', 'views', 'hook'].join('\t'));
for (const v of videos) {
  const ch = channels[v.channel];
  if (!ch || !ch.median) continue;
  console.log([clean(ch.handle), ch.subs, ch.median, v.views, clean(v.title)].join('\t'));
}
