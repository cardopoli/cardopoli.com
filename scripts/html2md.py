#!/usr/bin/env python3
"""Turn the Tumblr-era HTML inside post bodies into plain Markdown, so the editor's Rich text mode can't damage it.
Leaves front matter, shortcodes, images and existing Markdown alone. Usage: html2md.py <file>... [--write]"""
import re, sys, html
import markdown_it

WRITE = '--write' in sys.argv
files = [a for a in sys.argv[1:] if not a.startswith('--')]
md = markdown_it.MarkdownIt('commonmark')

def visible(text):
    t = re.sub(r'\{\{[<%].*?[>%]\}\}', ' ', text)           # shortcodes out
    t = re.sub(r'<!--.*?-->', ' ', t, flags=re.S)
    t = re.sub(r'<[^>]+>', ' ', t)
    t = html.unescape(t)
    return re.sub(r'[\s*_#\\-]+', ' ', t).strip()

def emph(m, mark):
    inner = m.group(1)
    if not inner.strip(): return inner
    lead = inner[:len(inner) - len(inner.lstrip())]; trail = inner[len(inner.rstrip()):]
    return f'{lead}{mark}{inner.strip()}{mark}{trail}'

def convert(body):
    b = body
    b = re.sub(r'</?(?:small|span|div)[^>]*>', '', b)
    b = re.sub(r'<a\s[^>]*href="([^"]*)"[^>]*>(.*?)</a>', lambda m: f'[{m.group(2).strip()}]({m.group(1)})', b, flags=re.S)
    for _ in range(3):
        b = re.sub(r'<(?:b|strong)>(.*?)</(?:b|strong)>', lambda m: emph(m, '**'), b, flags=re.S)
        b = re.sub(r'<(?:i|em)>(.*?)</(?:i|em)>', lambda m: emph(m, '*'), b, flags=re.S)
    b = re.sub(r'\s*<h1[^>]*>(.*?)</h1>\s*', lambda m: f'\n\n## {m.group(1).strip()}\n\n', b, flags=re.S)
    b = re.sub(r'\s*<h2[^>]*>(.*?)</h2>\s*', lambda m: f'\n\n### {m.group(1).strip()}\n\n', b, flags=re.S)
    b = re.sub(r'<ul[^>]*>(.*?)</ul>', lambda m: '\n\n' + '\n'.join('- ' + li.strip() for li in re.findall(r'<li[^>]*>(.*?)</li>', m.group(1), flags=re.S)) + '\n\n', b, flags=re.S)
    b = re.sub(r'<p[^>]*>(.*?)</p>', lambda m: f'\n\n{m.group(1).strip()}\n\n', b, flags=re.S)
    b = re.sub(r'[ \t]*<br\s*/?>[ \t]*\n?', '\\\n', b)
    b = re.sub(r'\\\n(\s*\n)', r'\n\1', b)                  # a break right before a blank line is just the paragraph end
    b = html.unescape(b)
    b = re.sub(r'\n{3,}', '\n\n', b)
    return b

bad = 0
for f in files:
    src = open(f, encoding='utf-8').read()
    m = re.match(r'(---\n.*?\n---\n)(.*)', src, re.S)
    if not m: continue
    head, body = m.group(1), m.group(2)
    if not re.search(r'<(?:b|i|a|br|h1|h2|small|span|p|ul|li|strong|em|div)\b', body): continue
    new = convert(body)
    before, after = visible(md.render(body)), visible(md.render(new))
    left = re.findall(r'<(?!!--)[a-zA-Z][^>]*>', re.sub(r'\{\{[<%].*?[>%]\}\}', '', new))
    ok = before == after and not left
    if not ok:
        bad += 1
        print('CHECK', f, 'leftover tags:', left[:3])
        import difflib
        for l in difflib.unified_diff(before.split(' '), after.split(' '), lineterm='', n=2): print('   ', l)
    else:
        print('ok   ', f)
    if WRITE and (ok or '--force' in sys.argv): open(f, 'w', encoding='utf-8').write(head + new)
print('needs a look:', bad)
