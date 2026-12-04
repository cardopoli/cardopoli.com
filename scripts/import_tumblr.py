#!/usr/bin/env python3
"""Turn a Tumblr export into Hugo page bundles: content/work/<slug>/index.md + media.
Taken from the enricopolicardo.com move (Nov 2026, repo history 366d69a); see docs/moving-from-tumblr.md.

Usage: import_tumblr.py <export dir with posts/ and media/> <site dir> [--link] [--only ids.txt] [--library] [--resize 2400]
  --link     hard-link media instead of copying (saves disk while previewing)
  --only     a file of Tumblr post ids to import (the live posts; the export also holds drafts)
  --library  name photos by their path in the Dropbox photos folder (tumblr/<file>) and copy nothing
Also writes data/legacy_posts.json (Tumblr id -> slug) for the 404 page's old-address forwarding.
Never read or import the export's conversations/ folder: it holds private messages.
"""
import html, os, re, shutil, sys, unicodedata
from datetime import datetime
from urllib.parse import unquote, urlparse, parse_qs

SRC, SITE = sys.argv[1], sys.argv[2]
LINK = '--link' in sys.argv
ONLY = None
LIBRARY = '--library' in sys.argv   # name photos by their path in the Dropbox photos folder; copy nothing
MAP = sys.argv[sys.argv.index('--map') + 1] if '--map' in sys.argv else None
mapping = []
RESIZE = int(sys.argv[sys.argv.index('--resize') + 1]) if '--resize' in sys.argv else 0
if '--only' in sys.argv:
    ONLY = set(open(sys.argv[sys.argv.index('--only') + 1]).read().split())
POSTS, MEDIA = os.path.join(SRC, 'posts'), os.path.join(SRC, 'media')
if os.path.isdir(os.path.join(POSTS, 'html')): POSTS = os.path.join(POSTS, 'html')   # Tumblr's zip: posts/html/<id>.html
OUT = os.path.join(SITE, 'content', 'work')

# Tumblr tags -> project / kind pages (matched ignoring case, spaces and punctuation)
PROJECTS = {
    # cardopoli.com (Dec 2026): the Tumblr menu's seven filters; 'stil life' was a typo of still life
    'commissions': 'commissions', 'personal': 'personal', 'ecom': 'ecom',
    'stilllife': 'still-life', 'stillife': 'still-life', 'people': 'people',
    'creativedirection': 'creative-direction', 'motion': 'motion',
}
norm = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', s.lower()).encode('ascii', 'ignore').decode())

def slugify(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    s = re.sub(r'[^a-z0-9]+', '-', s).strip('-')
    return '-'.join(s.split('-')[:8]) or 'untitled'

def untumblr(url):
    u = html.unescape(url)
    if 't.umblr.com/redirect' in u:
        q = parse_qs(urlparse(u).query)
        if 'z' in q: return unquote(q['z'][0])
    return u

def text_of(fragment):
    return html.unescape(re.sub(r'<[^>]+>', ' ', fragment)).strip()

used = set()
legacy_ids = []
report = []
missing = []
for f in sorted(os.listdir(POSTS)):
    if not f.endswith('.html') or not f[:-5].isdigit(): continue   # skips posts_index.html
    pid = f[:-5]
    if ONLY is not None and pid not in ONLY: continue
    raw = open(os.path.join(POSTS, f), encoding='utf-8').read()
    body = raw.split('<body>', 1)[1].split('<div id="footer">', 1)[0]
    foot = raw.split('<div id="footer">', 1)[1]
    stamp = re.search(r'id="timestamp">\s*(.*?)\s*</span>', foot).group(1)
    stamp = re.sub(r'(\d)(st|nd|rd|th),', r'\1,', stamp)
    date = datetime.strptime(stamp, '%B %d, %Y %I:%M%p')
    tags = [html.unescape(t).strip() for t in re.findall(r'class="tag">(.*?)</span>', foot)]
    projects = sorted({PROJECTS[norm(t)] for t in tags if norm(t) in PROJECTS})

    # title: the first non-empty <h1>; its first line is the title, the rest becomes a subtitle
    title, subtitle = '', ''
    for m in re.finditer(r'<h1>(.*?)</h1>', body, re.S):
        inner = m.group(1).strip()
        if not text_of(inner): continue
        parts = [text_of(p) for p in re.split(r'<br\s*/?>', inner) if text_of(p)]
        title = parts[0]; subtitle = ' · '.join(parts[1:])
        body = body.replace(m.group(0), '', 1)
        break
    body = re.sub(r'<h1>\s*</h1>', '', body).replace('[[MORE]]', '\n\n<!--more-->\n\n', 1).replace('[[MORE]]', '')

    # media files for this post, in Tumblr's numbering
    files = sorted((x for x in os.listdir(MEDIA) if re.match(rf'{pid}(_\d+)?\.\w+$', x)),
                   key=lambda x: int(re.search(r'_(\d+)\.', x).group(1)) if '_' in x else 0)
    dest_names = {}
    def name_for(src):
        if src not in dest_names:
            ext = src.rsplit('.', 1)[1].lower().replace('jpeg', 'jpg')
            dest_names[src] = f'tumblr/{src}' if LIBRARY else f'{len(dest_names) + 1:02d}.{ext}'
        return dest_names[src]

    # video posters that are local files are not shown as separate images
    posters = set(re.findall(r'poster="\.\./\.\./media/([^"]+)"', body))

    def figure(m):
        fig = m.group(0)
        v = re.search(r'<source src="\.\./\.\./media/([^"]+)"', fig)
        if v:
            p = re.search(r'poster="\.\./\.\./media/([^"]+)"', fig)
            poster = f' poster="{name_for(p.group(1))}"' if p else ''
            return f'{{{{< video src="{name_for(v.group(1))}"{poster} >}}}}'
        i = re.search(r'<img src="\.\./\.\./media/([^"]+)"', fig)
        if i: return f'![]({name_for(i.group(1))})'
        y = re.search(r'<iframe[^>]*src="https://www\.youtube\.com/embed/([\w-]+)[^"]*"[^>]*title="([^"]*)"', fig)
        if y: return f'{{{{< youtube-lite id="{y.group(1)}" title="{html.unescape(y.group(2))}" >}}}}'
        return ''

    # rows of images (Tumblr "npf_row"): keep side-by-side rows together
    def row(m):
        figs = re.findall(r'<figure.*?</figure>', m.group(1), re.S)
        items = [figure(re.match(r'.*', x, re.S)) for x in figs]
        items = [x for x in items if x]
        if not items: return ''
        return '\n\n' + '\n'.join(items) + '\n\n'
    body = re.sub(r'<div class="npf_row">(.*?)</div>', row, body, flags=re.S)
    body = re.sub(r'<figure.*?</figure>', lambda m: '\n\n' + figure(m) + '\n\n', body, flags=re.S)
    body = re.sub(r'<iframe[^>]*youtube\.com/embed/([\w-]+)[^>]*title="([^"]*)"[^>]*>\s*</iframe>',
                  lambda m: f'\n\n{{{{< youtube-lite id="{m.group(1)}" title="{html.unescape(m.group(2))}" >}}}}\n\n', body)

    # tidy text: real link targets, no Tumblr classes, no empty links/paragraphs
    body = re.sub(r'href="([^"]+)"', lambda m: f'href="{html.escape(untumblr(m.group(1)), quote=True)}"', body)
    body = re.sub(r'\s(target|data-[\w-]+)="[^"]*"', '', body)
    body = re.sub(r'\sclass="(?!row")[^"]*"', '', body)
    body = re.sub(r'<a [^>]*>\s*</a>', '', body)
    body = re.sub(r'<p>(\s|<br\s*/?>)*</p>', '', body)
    body = re.sub(r'\n{3,}', '\n\n', body).strip()

    # media the HTML doesn't mention (old-style photo posts): images first, in order
    lead = [x for x in files if x not in dest_names and x not in posters]
    for x in lead: name_for(x)
    if lead:
        shorts = []
        for x in lead:
            n = dest_names[x]
            shorts.append(f'{{{{< video src="{n}" >}}}}' if n.endswith('.mp4') else f'![]({n})')
        body = '\n\n'.join(shorts) + ('\n\n' + body if body else '')

    # plain paragraphs instead of <p> tags, so the text is easy to edit in the editor
    body = re.sub(r'<p>(.*?)</p>', lambda m: '\n\n' + re.sub(r'\s*<br\s*/?>\s*', '<br>\n', m.group(1).strip()) + '\n\n', body, flags=re.S)
    body = re.sub(r'\n{3,}', '\n\n', body)
    # consecutive photos sit in one paragraph: the site shows each such paragraph as a horizontal strip
    body = re.sub(r'!\[\]\([^)]+\)(?:\s*!\[\]\([^)]+\))+',
                  lambda m: '\n'.join(re.findall(r'!\[\]\([^)]+\)', m.group(0))), body)
    body = body.strip()

    images = [n for s, n in dest_names.items() if n.rsplit('.', 1)[1] in ('jpg', 'png', 'gif', 'webp') and s not in posters]
    cover = images[0] if images else next((n for s, n in dest_names.items() if s in posters), '')

    base = slugify(title) if title else f"{(projects[0] if projects else 'work')}-{date:%Y-%m}"
    slug, k = base, 2
    while slug in used: slug, k = f'{base}-{k}', k + 1
    used.add(slug)

    d = os.path.join(OUT, slug)
    os.makedirs(d, exist_ok=True)
    for s, n in dest_names.items():
        dst, src = os.path.join(d, n), os.path.join(MEDIA, s)
        if LIBRARY: continue
        if MAP:
            mapping.append({'post': slug, 'from': s, 'to': n}); continue
        if not os.path.exists(src):
            print(f'MISSING {s} ({slug})'); missing.append(s); continue
        if os.path.exists(dst): os.remove(dst)
        if RESIZE and src.lower().endswith(('.jpg', '.jpeg', '.png')):
            from PIL import Image, ImageOps
            im = ImageOps.exif_transpose(Image.open(src))
            icc = im.info.get('icc_profile')
            if max(im.size) > RESIZE: im.thumbnail((RESIZE, RESIZE), Image.LANCZOS)
            if im.mode not in ('RGB', 'L'): im = im.convert('RGB')
            im.save(dst, 'JPEG', quality=86, optimize=True, progressive=True, **({'icc_profile': icc} if icc else {}))
        else:
            (os.link if LINK else shutil.copy2)(src, dst)

    q = lambda s: '"' + s.replace('\\', '\\\\').replace('"', '\\"') + '"'
    fm = ['---', f'title: {q(title)}']
    if subtitle: fm.append(f'subtitle: {q(subtitle)}')
    fm += [f'date: {date:%Y-%m-%dT%H:%M:00}', f'projects: [{", ".join(q(p) for p in projects)}]',
           f'tags: [{", ".join(q(t) for t in tags)}]', f'cover: {q(cover)}',
           f'tumblr_id: {q(pid)}', f'aliases: [{q("/post/" + pid + "/")}]', 'outputs: ["html"]   # no PDF reader page for Tumblr posts', '---', '', body, '']
    open(os.path.join(d, 'index.md'), 'w', encoding='utf-8').write('\n'.join(fm))
    report.append((date, slug, len(images), projects))
    legacy_ids.append((pid, slug))

for r in sorted(report, reverse=True):
    print(f'{r[0]:%Y-%m-%d}  {r[1]:<55} {r[2]:>3} img  {",".join(r[3])}')
print(len(report), 'posts', f'({len(missing)} media files missing)' if missing else '')
if MAP:
    import json; json.dump(mapping, open(MAP, 'w'), indent=0)
import json
legacy = {str(pid): slug for pid, slug in legacy_ids}
os.makedirs(os.path.join(SITE, 'data'), exist_ok=True)
json.dump(legacy, open(os.path.join(SITE, 'data', 'legacy_posts.json'), 'w'), indent=1, sort_keys=True)
print('wrote data/legacy_posts.json', len(legacy), 'posts')
