#!/usr/bin/env python3
"""The week's Reels in the v2 style (reel2.py), from the scripts the Monday run writes to shorts.json.

For each script: does the fix on our own page with a sample phone photo or signature (capture.mjs), puts the real
numbers into the script ({before}, {after}, {px}, {limit}, and the counter scene's from/to), renders it with
reel2.py (Sarvam voice, scene per line, captions, sound) and writes the files the posting task reads:
short-<n>.mp4 / .jpg / .txt and manifest.json (same shape as before), plus report.txt.

  python3 scripts/seo/reels_week.py shorts.json out-dir [built site dir]

A script in shorts.json:
  { "title", "page": "/exams/<slug>/ or /tools/<slug>/", "preset": "<doc or preset id>", "pov": "optional tag",
    "beats": [ { "say": "spoken (Hinglish, Latin letters)", "hi": "same in Hindi script (free voice only)",
                 "caption": "optional on-screen words if different from say", "scene": "...", ...scene fields } ],
    "caption", "description", "hashtags": [...] }
"""
import json, re, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
FIXTURE = {'signature': 'tests/fixtures/signature-photo.jpg', 'photo': 'tests/fixtures/phone-photo.jpg'}
BG = ['17603742', '8441815', '3037727', '4307663', '6392977', '16461275']
SCENES = {'clock', 'error', 'text', 'list', 'phone-file', 'phone-preset', 'phone-fix', 'counter', 'compare', 'end'}
ORIGIN = 'https://uplozo.globlly.com'


def node_json(code):
    return json.loads(subprocess.run(['node', '--input-type=module', '-e', code], cwd=ROOT, capture_output=True, text=True, check=True).stdout)


def demo_for(page, preset):
    js = ("import {demoFor} from './scripts/seo/reels.mjs'; console.log(JSON.stringify(demoFor(%s, %s) || null))"
          % (json.dumps(page), json.dumps(preset)))
    return node_json(js)


def kb(s):
    m = re.match(r'([\d.]+)\s*(KB|MB)', s or '')
    return None if not m else round(float(m.group(1)) * (1024 if m.group(2) == 'MB' else 1))


def tidy(s):
    # {limit} already carries its unit ("10–200 KB", "max 200 KB"): drop "KB KB" and "20 se 20–100 KB" doubles.
    s = re.sub(r'\b(KB|MB)(\s+\1)+\b', r'\1', s)
    s = re.sub(r'\b\d+\s*(?:se|to|from|-|–)\s*(\d+–\d+ (?:KB|MB))', r'\1', s)
    return re.sub(r'\b(maximum|max|under|up to|upto|tak)\s+max (\d+ (?:KB|MB))', r'\1 \2', s, flags=re.I)


def fill(v, vals):
    if isinstance(v, str):
        return tidy(re.sub(r'\{(before|after|px|limit)\}', lambda m: vals.get(m.group(1), ''), v))
    if isinstance(v, list): return [fill(x, vals) for x in v]
    if isinstance(v, dict): return {k: fill(x, vals) for k, x in v.items()}
    return v


def main(src, out, site='dist-site'):
    scripts = json.loads(Path(src).read_text())[:5]
    out = Path(out).resolve(); out.mkdir(parents=True, exist_ok=True)
    if not (ROOT / site / 'assets/tool.js').exists():
        subprocess.run(['node', 'scripts/build-site.mjs'], cwd=ROOT, check=True, env={**__import__('os').environ, 'OG': '0'})
    manifest = {'date': __import__('datetime').date.today().isoformat(), 'shorts': []}
    report, n = [], 0
    for i, s in enumerate(scripts):
        page = s.get('page', '').rstrip('/') + '/'
        beats = s.get('beats') or []
        if not beats or any(b.get('scene') not in SCENES or not b.get('say') for b in beats):
            report.append(f'script {i + 1}: skipped, beats missing or an unknown scene'); continue
        d = demo_for(page, s.get('preset'))
        if not d:
            report.append(f'script {i + 1}: skipped, {page} has no photo or signature preset "{s.get("preset")}"'); continue
        work = out / f'.work-{i + 1}'; work.mkdir(exist_ok=True)
        try:
            r = subprocess.run(['node', 'scripts/seo/capture.mjs', site, str(work / 'st'), FIXTURE[d['kind']], page, d['id']],
                               cwd=ROOT, capture_output=True, text=True, timeout=240)
            line = (work / 'st' / 'result.txt').read_text()
            m = re.search(r'([\d.]+\s?[KM]B)\s*→\s*([\d.]+\s?[KM]B)(?:\s*·\s*(\d+\s*×\s*\d+\s*px))?', line)
            vals = {'before': re.sub(r'\s?([KM]B)', r' \1', m.group(1)), 'after': re.sub(r'\s?([KM]B)', r' \1', m.group(2)), 'px': m.group(3) or '', 'limit': d['limit']}
        except Exception as e:
            report.append(f'script {i + 1}: skipped, the fix on {page} failed ({e})'); continue
        bl = []
        for b in fill(beats, vals):
            if b['scene'] == 'counter':
                b['fromKB'], b['toKB'] = kb(vals['before']), kb(vals['after'])
            bl.append(b)
        if any(re.search(r'\{(before|after|px|limit)\}', json.dumps(b, ensure_ascii=False)) for b in bl):
            report.append(f'script {i + 1}: skipped, unknown placeholder'); continue
        n += 1
        spec = {'states': str(work / 'st'), 'raw': str(ROOT / FIXTURE[d['kind']]), 'bg': str(ROOT / 'site/content/photos' / (BG[i % len(BG)] + '.webp')),
                'url': (ORIGIN + page).replace('https://', ''), 'beats': bl}
        if s.get('pov'): spec['pov'] = s['pov']
        (work / 'spec.json').write_text(json.dumps(spec, ensure_ascii=False))
        base = out / f'short-{n}'
        try:
            subprocess.run(['python3', str(HERE / 'reel2.py'), str(work / 'spec.json'), str(base) + '.mp4'], cwd=ROOT, check=True, timeout=1500)
        except Exception as e:
            n -= 1; report.append(f'script {i + 1}: render failed ({e})'); continue
        t = fill({k: s.get(k, '') for k in ('title', 'caption', 'description')}, vals)
        url = ORIGIN + page
        (base.with_suffix('.txt')).write_text('\n'.join([t['title'], '', (t['description'] or '') + '\n' + url, '', ' '.join(s.get('hashtags', [])) + ' #Shorts']) + '\n')
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(base) + '.mp4'], capture_output=True, text=True).stdout or 0)
        voice = 'sarvam' if __import__('os').environ.get('SARVAM_API_KEY') else 'kokoro'
        manifest['shorts'].append({'video': f'short-{n}.mp4', 'cover': f'short-{n}.jpg', 'title': t['title'], 'caption': t['caption'],
                                   'description': (t['description'] or '') + '\n\n' + url, 'hashtags': s.get('hashtags', []), 'page': url,
                                   'seconds': round(dur), 'voice': voice, 'kind': 'demo-v2'})
        report.append(f'short-{n}: {round(dur)} s, voice {voice}, {vals["before"]} → {vals["after"]} · {t["title"]}')
    (out / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1))
    (out / 'report.txt').write_text('\n'.join(report) + '\n')
    print('\n'.join(report))
    for p in out.glob('.work-*'): subprocess.run(['rm', '-rf', str(p)])
    for p in out.glob('short-*.timeline.json'): p.unlink()
    sys.exit(0 if n else 1)


if __name__ == '__main__':
    main(*sys.argv[1:])
