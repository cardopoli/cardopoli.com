// Client pages, read live from Dropbox (the inbox app's read access):
//   /studio/<client>                      the client's projects
//   /studio/<client>/<project>            one project: number, brief date, deliverables
//   /studio/<client>/<project>/f/<path>   a deliverable: ?v=thumb (picture), otherwise the file itself
// <client> is the folder name in CLIENTS_ROOT (lower case, hyphens for spaces); <project> is the name typed in the
// brief link (the NAME part of PRO-<CLIENT>-<NAME>_<MON><YY>_<NN>; the newest such folder wins).
// Each subfolder of deliverables/ becomes a section; files straight in deliverables/ make the first section.
// Only files inside a project's deliverables/ can ever be reached. Not linked anywhere and kept out of search engines.

import { accessToken } from './inbox.js';

const IMG = /\.(jpe?g|png|gif|webp|heic|tiff?)$/i;
const VID = /\.(mp4|mov|m4v|webm)$/i;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const size = n => n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';

async function dbx(env, endpoint, body) {
  const t = await accessToken(env);
  return fetch('https://api.dropboxapi.com/2/' + endpoint, {
    method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify(body) });
}
async function list(env, path, recursive) {
  const out = [];
  let r = await dbx(env, 'files/list_folder', { path, recursive: !!recursive });
  if (!r.ok) return null;
  let page = await r.json();
  for (;;) {
    out.push(...(page.entries || []));
    if (!page.has_more) return out;
    page = await (await dbx(env, 'files/list_folder/continue', { cursor: page.cursor })).json();
  }
}
async function clientFolder(env, code) {
  const root = (env.CLIENTS_ROOT || '/Clients').replace(/\/+$/, '');
  const tries = [`${root}/${code}`];
  if (code.includes('-')) tries.push(`${root}/${code.replace(/-/g, ' ')}`);
  for (const p of tries) {
    const r = await dbx(env, 'files/get_metadata', { path: p });
    if (r.ok) { const m = await r.json(); if (m['.tag'] === 'folder') return m; }
  }
  return null;
}
function projects(entries) {
  // PRO-<CLIENT>-<NAME>_<MON><YY>_<NN>
  return entries.filter(e => e['.tag'] === 'folder' && /^PRO-.+_[A-Z]{3}\d{2}_\d+$/i.test(e.name)).map(e => {
    const m = e.name.match(/^PRO-[^-]+-(.+)_([A-Z]{3})(\d{2})_(\d+)$/i) || [];
    return { folder: e.name, path: e.path_display, slug: (m[1] || e.name).toLowerCase(), when: m[2] ? `${m[2][0]}${m[2].slice(1).toLowerCase()} 20${m[3]}` : '' };
  }).sort((a, b) => a.folder < b.folder ? -1 : 1);
}

function page(title, body) {
  return new Response(`<!doctype html><html lang="en-gb"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>${esc(title)} · cardopoli</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500&display=swap">
<link rel="stylesheet" href="/css/site.css"><link rel="stylesheet" href="/css/cardopoli.css">
<style>
.st-wrap{max-width:1200px;margin:0 auto;padding:8px var(--cp-edge) 96px}
.st-head h1{font:500 18px/1.3 var(--cp-font);margin:0}.st-meta{color:var(--cp-dim);margin:4px 0 40px}
.st-sec{margin:0 0 56px}.st-sec h2{font:500 12px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--cp-dim);margin:0 0 16px;padding-top:16px;border-top:1px solid #eee}
.st-grid{list-style:none;margin:0;padding:0;columns:4;column-gap:var(--cp-gap)}.st-grid li{break-inside:avoid;margin:0 0 var(--cp-gap)}
.st-grid img{display:block;width:100%;height:auto;border-radius:4px;background:var(--cp-soft)}
.st-grid .st-name{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:var(--cp-dim);padding:6px 0 0}
@media(max-width:1000px){.st-grid{columns:3}}@media(max-width:700px){.st-grid{columns:2}}
.st-vid video{display:block;width:100%;max-width:960px;border-radius:4px;margin:0 0 12px;background:#000}
.st-files{list-style:none;margin:0;padding:0;max-width:720px}.st-files li{display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:1px solid #eee}
.st-files span{color:var(--cp-dim)}.st-dl{white-space:nowrap}.st-dl:hover{color:var(--cp-ink)}
.st-list{list-style:none;margin:0;padding:0;max-width:720px}.st-list a{display:flex;justify-content:space-between;gap:16px;padding:14px 0;border-bottom:1px solid #eee}
.st-list span{color:var(--cp-dim)}.st-empty{color:var(--cp-dim)}
</style></head><body class="calm"><header class="cp-head"><a class="cp-logo" href="/">cardopoli<span class="cp-cursor" aria-hidden="true">_</span></a></header>
<main class="st-wrap">${body}</main></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
const notFound = () => page('Not found', '<p class="st-empty" style="padding:20vh 0">This page isn\'t here. Check the link you were sent.</p>');

export async function studio(request, env, url) {
  if (!env.INBOX_REFRESH_TOKEN) return notFound();
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);   // studio, client, project, f, ...
  const code = (parts[1] || '').toLowerCase();
  if (!/^[a-z0-9-]{1,40}$/.test(code)) return notFound();
  const client = await clientFolder(env, code);
  if (!client) return notFound();
  const top = await list(env, client.path_display) || [];
  const projs = projects(top);
  const base = `/studio/${encodeURIComponent(code)}`;

  // ---- the client's projects
  if (parts.length === 2) {
    const items = projs.slice().reverse().map(p => `<li><a href="${base}/${encodeURIComponent(p.slug)}">${esc(p.folder)}<span>${esc(p.when)}</span></a></li>`).join('');
    return page(client.name, `<div class="st-head"><h1>${esc(client.name)}</h1><p class="st-meta">Projects</p></div>
      ${items ? `<ul class="st-list">${items}</ul>` : '<p class="st-empty">No projects yet.</p>'}`);
  }

  const slug = (parts[2] || '').toLowerCase();
  const proj = projs.filter(p => p.slug === slug).pop();
  if (!proj) return notFound();
  const dRoot = `${proj.path}/deliverables`;

  // ---- one deliverable (thumbnail or the file)
  if (parts[3] === 'f' && parts.length > 4) {
    const rel = parts.slice(4).join('/');
    if (rel.split('/').some(s => !s || s === '.' || s === '..')) return notFound();
    const path = `${dRoot}/${rel}`;
    const t = await accessToken(env);
    if (url.searchParams.get('v') === 'thumb') {
      const r = await fetch('https://content.dropboxapi.com/2/files/get_thumbnail_v2', { method: 'POST', headers: {
        authorization: 'Bearer ' + t,
        'dropbox-api-arg': JSON.stringify({ resource: { '.tag': 'path', path }, format: 'jpeg', size: 'w1024h768', mode: 'fitone_bestfit' })
          .replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) } });
      if (!r.ok) return new Response('', { status: 404 });
      return new Response(r.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600' } });
    }
    const r = await dbx(env, 'files/get_temporary_link', { path });
    if (!r.ok) return notFound();
    const link = (await r.json()).link;
    return Response.redirect(link, 302);
  }

  // ---- the project page
  if (parts.length !== 3) return notFound();
  const files = (await list(env, dRoot, true) || []).filter(e => e['.tag'] === 'file' && !e.name.startsWith('.'));
  const sections = new Map();
  for (const f of files) {
    const rel = f.path_display.slice(dRoot.length + 1);
    const sec = rel.includes('/') ? rel.split('/')[0] : '';
    if (!sections.has(sec)) sections.set(sec, []);
    sections.get(sec).push({ rel, name: f.name, size: f.size });
  }
  const href = rel => `${base}/${encodeURIComponent(slug)}/f/${rel.split('/').map(encodeURIComponent).join('/')}`;
  const order = [...sections.keys()].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b)));
  const body = order.map(sec => {
    const list = sections.get(sec).sort((a, b) => a.rel.localeCompare(b.rel));
    const imgs = list.filter(f => IMG.test(f.name)), vids = list.filter(f => VID.test(f.name)), rest = list.filter(f => !IMG.test(f.name) && !VID.test(f.name));
    return `<section class="st-sec"><h2>${esc(sec || 'Files')}</h2>
      ${imgs.length ? `<ul class="st-grid">${imgs.map(f => `<li><a href="${href(f.rel)}" target="_blank" rel="noopener"><img src="${href(f.rel)}?v=thumb" alt="${esc(f.name)}" loading="lazy"></a><span class="st-name">${esc(f.name)}<a class="st-dl" href="${href(f.rel)}">Download</a></span></li>`).join('')}</ul>` : ''}
      ${vids.length ? `<div class="st-vid">${vids.map(f => `<video controls playsinline preload="metadata" src="${href(f.rel)}"></video><p class="st-name">${esc(f.name)} · <a class="st-dl" href="${href(f.rel)}">Download</a></p>`).join('')}</div>` : ''}
      ${rest.length ? `<ul class="st-files">${rest.map(f => `<li>${esc(f.name)}<span>${size(f.size)} · <a class="st-dl" href="${href(f.rel)}">Download</a></span></li>`).join('')}</ul>` : ''}
    </section>`;
  }).join('');
  return page(proj.folder, `<div class="st-head"><h1>${esc(proj.folder)}</h1>
    <p class="st-meta">${esc(client.name)}${proj.when ? ' · ' + esc(proj.when) : ''} · <a href="${base}">All projects</a></p></div>
    ${body || '<p class="st-empty">Nothing here yet - your files will appear on this page as soon as they are ready.</p>'}`);
}
