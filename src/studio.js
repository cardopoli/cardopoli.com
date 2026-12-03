// Client pages, read live from Dropbox (the inbox app's read access):
//   /studio/<client>                      the client's projects
//   /studio/<client>/<project>            one project: number, brief date, deliverables
//   /studio/<client>/<project>/f/<path>   a deliverable: ?v=thumb (picture), otherwise the file itself
// <client> is the folder name in CLIENTS_ROOT (lower case, hyphens for spaces); <project> is the name typed in the
// brief link (the NAME part of PRO-<CLIENT>-<NAME>_<MON><YY>_<NN>; the newest such folder wins).
// Each subfolder of deliverables/ becomes a section; files straight in deliverables/ make the first section.
// Only files inside a project's deliverables/ can ever be reached. Not linked anywhere and kept out of search engines.
//   /studio/<client>/<project>/zip[/<section>]  the whole deliverables folder (or one section) as a zip, straight from Dropbox
//   /studio/links                         Enrico's private link page (passcode = secret STUDIO_KEY): every client with
//                                         copy-ready links and messages, new client folders. See src/links.js.

import { accessToken } from './inbox.js';
import { links } from './links.js';

const IMG = /\.(jpe?g|png|gif|webp|heic|tiff?)$/i;
const VID = /\.(mp4|mov|m4v|webm)$/i;
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const size = n => n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';

export async function dbx(env, endpoint, body) {
  const t = await accessToken(env);
  return fetch('https://api.dropboxapi.com/2/' + endpoint, {
    method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify(body) });
}
export async function list(env, path, recursive) {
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
export function projects(entries) {
  // PRO-<CLIENT>-<NAME>_<MON><YY>_<NN>
  return entries.filter(e => e['.tag'] === 'folder' && /^PRO-.+_[A-Z]{3}\d{2}_\d+$/i.test(e.name)).map(e => {
    const m = e.name.match(/^PRO-[^-]+-(.+)_([A-Z]{3})(\d{2})_(\d+)$/i) || [];
    return { folder: e.name, path: e.path_display, slug: (m[1] || e.name).toLowerCase(), when: m[2] ? `${m[2][0]}${m[2].slice(1).toLowerCase()} 20${m[3]}` : '' };
  }).sort((a, b) => a.folder < b.folder ? -1 : 1);
}

export function page(title, body, extraHead = '') {
  return new Response(`<!doctype html><html lang="en-gb"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>${esc(title)} · cardopoli</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500&display=swap">
<link rel="stylesheet" href="/css/site.css"><link rel="stylesheet" href="/css/cardopoli.css">${extraHead}
<style>
.st-wrap{max-width:1200px;margin:0 auto;padding:8px var(--cp-edge) 96px}
.st-head h1{font:500 18px/1.3 var(--cp-font);margin:0}.st-meta{color:var(--cp-dim);margin:4px 0 40px}
.st-sec{margin:0 0 56px}.st-sec h2{font:500 12px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--cp-dim);margin:0 0 16px;padding-top:16px;border-top:1px solid #eee}
.st-jump{display:flex;flex-wrap:wrap;gap:6px 18px;margin:-24px 0 40px;font-size:14px}.st-jump a{color:var(--cp-dim)}.st-jump a:hover{color:var(--cp-ink)}.st-jump b{font-weight:400;color:#bbb;margin-left:4px}
.st-sec h2{display:flex;justify-content:space-between;align-items:baseline;gap:16px}.st-sec h2 a{font-size:12px;letter-spacing:0;text-transform:none}
.st-grid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
.st-grid li[hidden]{display:none}
.st-grid button{display:block;width:100%;padding:0;border:0;cursor:zoom-in;background:var(--cp-soft);border-radius:3px;overflow:hidden;aspect-ratio:1}
.st-grid img{display:block;width:100%;height:100%;object-fit:cover;transition:opacity .2s}.st-grid button:hover img{opacity:.85}
.st-more{margin:16px 0 0;font:inherit;font-size:14px;background:none;border:1px solid #ddd;border-radius:999px;padding:8px 18px;cursor:pointer}.st-more:hover{border-color:var(--cp-ink)}
.st-name{font-size:12px;color:var(--cp-dim)}
@media(max-width:1000px){.st-grid{grid-template-columns:repeat(4,1fr)}}@media(max-width:600px){.st-grid{grid-template-columns:repeat(3,1fr);gap:4px}}
.st-view{position:fixed;inset:0;z-index:50;background:#fff;display:none;flex-direction:column}.st-view.on{display:flex}
.st-view figure{flex:1;margin:0;display:flex;align-items:center;justify-content:center;min-height:0;padding:56px 64px 8px}
.st-view img{max-width:100%;max-height:100%;object-fit:contain}
.st-bar{display:flex;justify-content:space-between;gap:16px;padding:12px 20px 18px;font-size:13px;color:var(--cp-dim)}
.st-view .x,.st-view .pv,.st-view .nx{position:absolute;background:none;border:0;font:inherit;font-size:28px;line-height:1;cursor:pointer;color:var(--cp-ink);padding:12px 16px}
.st-view .x{top:6px;right:8px}.st-view .pv{left:4px;top:50%;transform:translateY(-50%)}.st-view .nx{right:4px;top:50%;transform:translateY(-50%)}
@media(max-width:600px){.st-view figure{padding:48px 0 8px}.st-view .pv,.st-view .nx{display:none}}
.st-vid video{display:block;width:100%;max-width:960px;border-radius:4px;margin:0 0 12px;background:#000}
.st-files{list-style:none;margin:0;padding:0;max-width:720px}.st-files li{display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:1px solid #eee}
.st-files span{color:var(--cp-dim)}.st-dl{white-space:nowrap}.st-dl:hover{color:var(--cp-ink)}
.st-list{list-style:none;margin:0;padding:0;max-width:720px}.st-list a{display:flex;justify-content:space-between;gap:16px;padding:14px 0;border-bottom:1px solid #eee}
.st-list span{color:var(--cp-dim)}.st-empty{color:var(--cp-dim)}
</style></head><body class="calm"><header class="cp-head"><a class="cp-logo" href="/">cardopoli<span class="cp-cursor" aria-hidden="true">_</span></a></header>
<main class="st-wrap">${body}</main>${body.includes('st-grid') ? VIEWER : ''}</body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
const SHOW = 36;   // pictures shown per section before "Show more"
const VIEWER = `<div class="st-view" role="dialog" aria-label="Picture viewer"><button class="x" aria-label="Close">×</button><button class="pv" aria-label="Previous">‹</button><button class="nx" aria-label="Next">›</button><figure><img alt=""></figure><div class="st-bar"><span class="n"></span><span><span class="c"></span> · <a class="d" href="">Download</a></span></div></div>
<script>(()=>{const v=document.querySelector('.st-view'),im=v.querySelector('img');let set=[],i=0,x0=null;
function show(){const b=set[i];im.src=b.dataset.big;v.querySelector('.n').textContent=b.dataset.name;v.querySelector('.c').textContent=(i+1)+' of '+set.length;v.querySelector('.d').href=b.dataset.file;const n=set[(i+1)%set.length];if(n)(new Image).src=n.dataset.big}
function go(d){i=(i+d+set.length)%set.length;show()}function close(){v.classList.remove('on');im.src='';document.body.style.overflow=''}
document.addEventListener('click',e=>{const b=e.target.closest('.st-grid button');if(b){set=[...b.closest('.st-grid').querySelectorAll('button')];i=set.indexOf(b);v.classList.add('on');document.body.style.overflow='hidden';show()}
const m=e.target.closest('.st-more');if(m){const g=m.previousElementSibling,h=[...g.querySelectorAll('li[hidden]')];h.slice(0,${SHOW * 2}).forEach(l=>l.hidden=false);const left=h.length-${SHOW * 2};if(left>0)m.textContent='Show more ('+left+')';else m.remove()}});
v.querySelector('.x').onclick=close;v.querySelector('.pv').onclick=()=>go(-1);v.querySelector('.nx').onclick=()=>go(1);
document.addEventListener('keydown',e=>{if(!v.classList.contains('on'))return;if(e.key==='Escape')close();if(e.key==='ArrowLeft')go(-1);if(e.key==='ArrowRight')go(1)});
v.addEventListener('touchstart',e=>x0=e.touches[0].clientX,{passive:true});v.addEventListener('touchend',e=>{if(x0===null)return;const d=e.changedTouches[0].clientX-x0;if(Math.abs(d)>40)go(d<0?1:-1);x0=null});})();</script>`;
const notFound = () => page('Not found', '<p class="st-empty" style="padding:20vh 0">This page isn\'t here. Check the link you were sent.</p>');

export async function studio(request, env, url) {
  if (!env.INBOX_REFRESH_TOKEN) return notFound();
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);   // studio, client, project, f, ...
  const code = (parts[1] || '').toLowerCase();
  if (code === 'links') return links(request, env, url);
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

  // ---- a zip of the deliverables (or one section), streamed from Dropbox (limit: 20 GB, 10,000 files)
  if (parts[3] === 'zip') {
    const sec = parts.slice(4).join('/');
    if (sec.includes('/') || sec === '.' || sec === '..') return notFound();
    const path = sec ? `${dRoot}/${sec}` : dRoot;
    const t = await accessToken(env);
    const r = await fetch('https://content.dropboxapi.com/2/files/download_zip', { method: 'POST', headers: {
      authorization: 'Bearer ' + t,
      'dropbox-api-arg': JSON.stringify({ path }).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) } });
    if (!r.ok) return notFound();
    const name = (proj.folder + (sec ? '-' + sec : '')).replace(/[^\w.-]+/g, '-') + '.zip';
    return new Response(r.body, { headers: { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${name}"` } });
  }

  // ---- one deliverable (thumbnail or the file)
  if (parts[3] === 'f' && parts.length > 4) {
    const rel = parts.slice(4).join('/');
    if (rel.split('/').some(s => !s || s === '.' || s === '..')) return notFound();
    const path = `${dRoot}/${rel}`;
    const t = await accessToken(env);
    const v = url.searchParams.get('v');
    if (v === 'thumb' || v === 'big') {
      const r = await fetch('https://content.dropboxapi.com/2/files/get_thumbnail_v2', { method: 'POST', headers: {
        authorization: 'Bearer ' + t,
        'dropbox-api-arg': JSON.stringify({ resource: { '.tag': 'path', path }, format: 'jpeg', size: v === 'big' ? 'w2048h1536' : 'w480h320', mode: 'fitone_bestfit' })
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
  const zip = sec => `${base}/${encodeURIComponent(slug)}/zip${sec ? '/' + encodeURIComponent(sec) : ''}`;
  const body = order.map((sec, n) => {
    const list = sections.get(sec).sort((a, b) => a.rel.localeCompare(b.rel));
    const imgs = list.filter(f => IMG.test(f.name)), vids = list.filter(f => VID.test(f.name)), rest = list.filter(f => !IMG.test(f.name) && !VID.test(f.name));
    const zipLink = sec && list.length > 1 ? `<a class="st-dl" href="${zip(sec)}">Download all (zip)</a>` : '';
    return `<section class="st-sec" id="s${n}"><h2>${esc(sec || 'Files')}${zipLink}</h2>
      ${imgs.length ? `<ul class="st-grid">${imgs.map((f, k) => `<li${k >= SHOW ? ' hidden' : ''}><button data-big="${href(f.rel)}?v=big" data-file="${href(f.rel)}" data-name="${esc(f.name)}" aria-label="${esc(f.name)}"><img src="${href(f.rel)}?v=thumb" alt="" loading="lazy"></button></li>`).join('')}</ul>${imgs.length > SHOW ? `<button class="st-more">Show more (${imgs.length - SHOW})</button>` : ''}` : ''}
      ${vids.length ? `<div class="st-vid">${vids.map(f => `<video controls playsinline preload="metadata" src="${href(f.rel)}"></video><p class="st-name">${esc(f.name)} · <a class="st-dl" href="${href(f.rel)}">Download</a></p>`).join('')}</div>` : ''}
      ${rest.length ? `<ul class="st-files">${rest.map(f => `<li>${esc(f.name)}<span>${size(f.size)} · <a class="st-dl" href="${href(f.rel)}">Download</a></span></li>`).join('')}</ul>` : ''}
    </section>`;
  }).join('');
  const count = list => { const p = list.filter(f => IMG.test(f.name)).length, v = list.filter(f => VID.test(f.name)).length, o = list.length - p - v;
    return [p && `${p} picture${p > 1 ? 's' : ''}`, v && `${v} video${v > 1 ? 's' : ''}`, o && `${o} file${o > 1 ? 's' : ''}`].filter(Boolean).join(', '); };
  const jump = order.length > 1 ? `<nav class="st-jump">${order.map((sec, n) => `<a href="#s${n}">${esc(sec || 'Files')}<b>${sections.get(sec).length}</b></a>`).join('')}${files.length > 1 ? `<a href="${zip('')}">Download everything (zip)</a>` : ''}</nav>` : '';
  return page(proj.folder, `<div class="st-head"><h1>${esc(proj.folder)}</h1>
    <p class="st-meta">${esc(client.name)}${proj.when ? ' · ' + esc(proj.when) : ''}${files.length ? ' · ' + count(files) : ''} · <a href="${base}">All projects</a></p></div>
    ${jump}${body || '<p class="st-empty">Nothing here yet - your files will appear on this page as soon as they are ready.</p>'}`);
}
