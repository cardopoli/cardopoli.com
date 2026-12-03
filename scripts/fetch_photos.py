#!/usr/bin/env python3
"""Copy the photos each post uses from the Dropbox photos folder into the post's folder, just before Hugo builds.
Usage: fetch_photos.py <photos folder (unzipped)> <site dir>   (docs/photos-from-dropbox.md)
A post names its photos by their path inside the photos folder, e.g. ![](tumblr/123_0.jpg) or ![](trip/01.jpg).
Nothing is ever written back to the repo: the photos live in Dropbox only."""
import os, re, shutil, sys
LIB, SITE = sys.argv[1], sys.argv[2]
# the zip of a shared folder may or may not wrap everything in one top folder
tops = [d for d in os.listdir(LIB) if os.path.isdir(os.path.join(LIB, d))]
roots = [LIB] + [os.path.join(LIB, d) for d in tops]
names = {}
def find(ref):
    for r in roots:
        p = os.path.join(r, ref)
        if os.path.isfile(p): return p
    # otherwise find the file by its name wherever it sits in the photos folder,
    # so photos can be moved between subfolders without breaking posts
    if not names:
        for d, _, fs in os.walk(LIB):
            for x in fs: names.setdefault(x, os.path.join(d, x))
    return names.get(os.path.basename(ref))
REF = re.compile(r'!\[[^\]]*\]\(<([^>]+)>|!\[[^\]]*\]\(([^)\s<]+)|(?:src|poster)="([^"]+)"|^cover:\s*"?([^"\n]+)"?', re.M)
n = miss = 0
# every page bundle (a folder with an index.md) anywhere under content/
for d, _, fs in sorted(os.walk(os.path.join(SITE, 'content'))):
    if 'index.md' not in fs: continue
    md = os.path.join(d, 'index.md'); post = os.path.relpath(d, SITE)
    for m in REF.finditer(open(md, encoding='utf-8').read()):
        ref = next(g for g in m.groups() if g).strip()
        if not ref or '://' in ref or ref.startswith('/'): continue
        dst = os.path.join(d, ref)
        if os.path.exists(dst): continue
        src = find(ref)
        if not src: print(f'MISSING {post}: {ref}'); miss += 1; continue
        os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copy2(src, dst); n += 1
print(f'{n} photos copied, {miss} missing')
