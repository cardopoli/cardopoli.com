// Client pages, read live from Dropbox (the inbox app's read access):
//   /studio/<client>                      the client's projects
//   /studio/<client>/<project>            one project: number, brief date, deliverables
//   /studio/<client>/<project>/proposals  proposals to compare and choose from (src/proposals.js)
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
import { isOwner } from './owner.js';
const dbxFolder = path => 'https://www.dropbox.com/home' + path.split('/').map(encodeURIComponent).join('/');
import { proposalsPage, proposalState } from './proposals.js';
import { settings, projects as projectList, findClient, projectStatus } from './projects.js';

const IMG = /\.(jpe?g|png|gif|webp|heic|tiff?)$/i;
const VID = /\.(mp4|mov|m4v|webm)$/i;
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const size = n => n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';

export async function dbx(env, endpoint, body) {
  const t = await accessToken(env);
  return fetch('https://api.dropboxapi.com/2/' + endpoint, {
    method: 'POST', redirect: 'manual', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify(body) });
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
export function page(title, body, extraHead = '') {
  return new Response(`<!doctype html><html lang="en-gb"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>${esc(title)} · cardopoli</title>
<link rel="icon" href="/favicon-backend.svg?v=2" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500&display=swap">
<link rel="stylesheet" href="/css/site.css"><link rel="stylesheet" href="/css/cardopoli.css">${extraHead}<link rel="stylesheet" href="/css/backend.css">
<style>
.st-wrap{box-sizing:border-box;width:100%;max-width:1200px;margin:0 auto;padding:8px var(--cp-edge) 96px}
.st-head h1{font:500 26px/1.2 var(--cp-font);margin:0;overflow-wrap:anywhere}.st-meta{color:var(--cp-dim);margin:4px 0 40px}
.st-sec{margin:0 0 56px}.st-sec h2{font:500 12px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--cp-dim);margin:0 0 16px;padding-top:16px;border-top:1px solid #eee}
.st-jump{display:flex;flex-wrap:wrap;gap:6px 18px;margin:-24px 0 40px;font-size:14px}.st-jump a{color:var(--cp-dim)}.st-jump a:hover{color:var(--cp-ink)}.st-jump b{font-weight:400;color:#bbb;margin-left:4px}
.st-sec h2{display:flex;justify-content:space-between;align-items:baseline;gap:16px}.st-sec h2 a{font-size:12px;letter-spacing:0;text-transform:none}
.st-grid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
.st-grid li[hidden]{display:none}
.st-grid button{display:block;width:100%;padding:0;border:0;cursor:zoom-in;background:var(--cp-soft);border-radius:3px;overflow:hidden;aspect-ratio:1}
.st-grid img{display:block;width:100%;height:100%;object-fit:cover;transition:opacity .2s}.st-grid button:hover img{opacity:.85}
.st-zipbtn{display:inline-block;font-size:12px;letter-spacing:0;text-transform:none;padding:6px 12px;border-radius:999px;border:1px solid #ddd;color:var(--cp-ink)}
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
.st-list span{color:var(--cp-dim)}.st-list .st-t{color:var(--cp-ink)}.st-t small{display:block;font-size:12px;color:var(--cp-dim);margin-top:2px}
.st-crumb{font-size:13px;color:var(--cp-dim);margin:0 0 10px}.st-crumb a:hover{color:var(--cp-ink)}.st-empty{color:var(--cp-dim)}

/* Studio navigation and viewer: controls must stay above the owner bar. */
.st-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 30px}
.st-action{display:inline-flex;align-items:center;min-height:40px;padding:8px 12px;border:1px solid var(--cp-dim,#777);border-radius:4px;font:500 13px/1.3 var(--cp-font,system-ui);color:var(--cp-ink,#111);text-decoration:none;box-sizing:border-box}
.st-action.st-primary{background:var(--cp-ink,#111);color:var(--cp-paper,#fff);border-color:var(--cp-ink,#111)}
.st-action:focus-visible,.st-view button:focus-visible,.st-view a:focus-visible{outline:2px solid currentColor;outline-offset:3px}
.st-head .st-meta{margin-bottom:18px}.st-jump{margin:0 0 24px}.st-bottom{margin-top:32px}
.st-crumb a{display:inline-block;padding:8px 0;text-decoration:underline;text-underline-offset:3px}
.st-owner{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin:-18px 0 26px;padding:8px 0;border-top:1px dashed var(--cp-dim,#777);font-size:13px;color:var(--cp-dim,#666)}.st-owner a{color:inherit;text-decoration:underline;text-underline-offset:3px;min-height:24px;display:inline-flex;align-items:center}.st-owner a:hover{color:var(--cp-ink,#111)}
.st-todo{font-weight:500;color:var(--cp-ink,#111)}
.st-steps{display:flex;flex-wrap:wrap;gap:4px 0;list-style:none;padding:0;margin:4px 0 18px;font-size:14px;color:var(--cp-dim,#666)}.st-steps li+li::before{content:'›';margin:0 8px}.st-steps li.now{font-weight:500;color:var(--cp-ink,#111)}.st-steps li.now::before{font-weight:400;color:var(--cp-dim,#666)}
.st-view{z-index:2147483100;background:var(--cp-paper,#fff);color:var(--cp-ink,#111);height:100dvh}
.st-view[hidden]{display:none!important}
.st-view .st-view-top{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px max(16px,env(safe-area-inset-right)) 8px max(16px,env(safe-area-inset-left))}
.st-view .st-view-top button,.st-view .st-view-top a,.st-view .st-controls button{position:static;transform:none;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:8px 12px;border:1px solid currentColor;border-radius:4px;background:transparent;color:inherit;font:500 13px/1.2 var(--cp-font,system-ui);text-decoration:none;cursor:pointer}
.st-view figure{padding:8px 16px;overflow:hidden}.st-view img{display:block;max-width:100%;max-height:100%;object-fit:contain}
.st-view .st-bar{flex:none;align-items:center;flex-wrap:wrap;padding:8px 16px max(16px,env(safe-area-inset-bottom));gap:8px;color:inherit}
.st-view .n{overflow-wrap:anywhere;min-width:0;flex:1 1 180px}.st-controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.st-controls button:disabled{opacity:.45;cursor:default}
</style></head><body class="calm"><header class="cp-head"><a class="cp-logo" href="/">cardopoli.</a></header>
<main class="st-wrap" id="top">${body}</main><script src="/js/palette.js" defer></script>${body.includes('st-grid') ? VIEWER : ''}</body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
const SHOW = 36;   // pictures shown per section before "Show more"
const VIEWER = `<div class="st-view" role="dialog" aria-modal="true" aria-label="Picture viewer" hidden><div class="st-view-top"><button type="button" class="x">← Back to gallery</button><a class="d" href="">Download original</a></div><figure><img alt=""></figure><div class="st-bar"><span class="n"></span><div class="st-controls"><button type="button" class="pv" aria-label="Previous photo">‹ Previous</button><span class="c" aria-live="polite"></span><button type="button" class="nx" aria-label="Next photo">Next ›</button></div></div></div>
<script>(()=>{const v=document.querySelector('.st-view'),im=v.querySelector('img'),exit=v.querySelector('.x'),prev=v.querySelector('.pv'),next=v.querySelector('.nx');let set=[],i=0,x0=null,trigger=null,oldOverflow='',pushed=false;
function show(){const b=set[i];if(!b)return;im.src=b.dataset.big;im.alt=b.dataset.name;v.querySelector('.n').textContent=b.dataset.name;v.querySelector('.c').textContent=(i+1)+' of '+set.length;v.querySelector('.d').href=b.dataset.file;prev.disabled=next.disabled=set.length<2;const n=set[(i+1)%set.length];if(n&&n!==b)(new Image).src=n.dataset.big}
function go(d){if(set.length<2)return;i=(i+d+set.length)%set.length;show()}
function hide(){if(v.hidden)return;v.classList.remove('on');v.hidden=true;im.removeAttribute('src');document.body.style.overflow=oldOverflow;trigger?.focus({preventScroll:true});trigger=null;pushed=false}
function close(){if(v.hidden)return;if(pushed&&history.state?.studioPhoto===true){history.back();hide()}else hide()}
window.addEventListener('popstate',()=>{if(!v.hidden)hide()});
document.addEventListener('click',e=>{const b=e.target.closest('.st-grid button');if(b){trigger=b;set=[...b.closest('.st-grid').querySelectorAll('button')];i=set.indexOf(b);oldOverflow=document.body.style.overflow;v.hidden=false;v.classList.add('on');document.body.style.overflow='hidden';try{history.pushState({...history.state,studioPhoto:true},'',location.href);pushed=true}catch{}show();exit.focus({preventScroll:true})}
const m=e.target.closest('.st-more');if(m){const g=m.previousElementSibling,h=[...g.querySelectorAll('li[hidden]')];h.slice(0,${SHOW * 2}).forEach(l=>l.hidden=false);const left=h.length-${SHOW * 2};if(left>0)m.textContent='Show more ('+left+')';else m.remove()}});
exit.onclick=close;prev.onclick=()=>go(-1);next.onclick=()=>go(1);v.querySelector('figure').addEventListener('click',e=>{if(e.target.tagName!=='IMG')close()});
document.addEventListener('keydown',e=>{if(v.hidden)return;if(e.key==='Escape'){e.preventDefault();close()}else if(e.key==='ArrowLeft')go(-1);else if(e.key==='ArrowRight')go(1);else if(e.key==='Tab'){const items=[...v.querySelectorAll('button:not(:disabled),a[href]')],first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
v.querySelector('figure').addEventListener('touchstart',e=>x0=e.touches[0].clientX,{passive:true});v.querySelector('figure').addEventListener('touchend',e=>{if(x0===null)return;const d=e.changedTouches[0].clientX-x0;if(Math.abs(d)>40)go(d<0?1:-1);x0=null});})();</script>`;
const notFound = () => page('Not found', '<p class="st-empty" style="padding:20vh 0">This page isn\'t here. Check the link you were sent.</p>');

export async function studio(request, env, url, access=null) {
  if (!env.INBOX_REFRESH_TOKEN) return notFound();
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);   // studio, client, project, f, ...
  const code = (parts[1] || '').toLowerCase();
  if (code === 'links') return links(request, env, url);
  if (!/^[a-z0-9-]{1,40}$/.test(code)) return notFound();
  const client = access?.folder || await findClient(env, code);
  if (!client) return notFound();
  const { kinds } = await settings(env, url.origin);
  const clientEntries = await list(env, client.path_display) || [];
  const projs = projectList(clientEntries, kinds);
  const hasBrief = entries => !!entries && entries.some(f => f['.tag'] === 'file' && /^brief(-.+)?\.md$/.test(f.name));
  const waiting = s => !!s.count && !s.answer?.choice;   // proposals shown, none chosen yet
  const cname = client.name.toLowerCase().replace(/(^|[\s-])\S/g, c => c.toUpperCase());
  const base = `/studio/${encodeURIComponent(code)}`;
  const owner = !!(await isOwner(request, env));
  const sessionControls = access ? `<a class="st-action" href="${base}/_access">Switch client / sign out</a>` : '';
  // Only Enrico sees this strip: it says so, so the preview stays the client's page.
  const ownerStrip = (...links) => owner ? `<p class="st-owner"><span>Only you see this:</span><a href="/studio/links#${encodeURIComponent(code)}">‹ Clients page</a>${links.join('')}</p>` : '';
  const ownerLink = (path,label) => `<a href="${esc(dbxFolder(path))}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;

  // ---- the client's projects
  if (parts.length === 2) {
    // The same steps as Enrico's page: Brief, In progress, Finished files. Her turn is in bold.
    const stage = await Promise.all(projs.map(async p => {
      const [inside, done] = await Promise.all([list(env, p.path), list(env, p.path + '/deliverables')]);
      if (inside && inside.some(f => f['.tag'] === 'file' && f.name === 'status.txt') && await projectStatus(env, p.path) === 'cancelled') return null;
      return !hasBrief(inside) ? '<b class="st-todo">Brief to fill in</b>' : done && done.length ? '<b class="st-todo">Finished files ready</b>'
        : waiting(await proposalState(env, p.path, inside)) ? '<b class="st-todo">Proposals to choose from</b>' : 'In progress';
    }));
    const items = projs.map((p, i) => [p, stage[i]]).filter(x => x[1] !== null).reverse().map(([p, st]) => `<li><a href="${base}/${encodeURIComponent(p.slug)}"><span class="st-t">${esc(p.title)}<small>${st}</small></span><span>${esc(p.when)}</span></a></li>`).join('');
    const about = clientEntries.some(f => f['.tag'] === 'file' && f.name === 'profile.md');
    return page(cname, `<div class="st-head"><h1>${esc(cname)}</h1><p class="st-meta">Your projects</p><nav class="st-actions" aria-label="Your pages">${about ? `<a class="st-action" href="${base}/profile">About you ✓</a>` : `<a class="st-action st-primary" href="${base}/profile">Fill in About you</a>`}${sessionControls}</nav>${ownerStrip(ownerLink(client.path_display, 'Client folder in Dropbox'))}</div>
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
    const r = await fetch('https://content.dropboxapi.com/2/files/download_zip', { method: 'POST', redirect: 'manual', headers: {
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
      const r = await fetch('https://content.dropboxapi.com/2/files/get_thumbnail_v2', { method: 'POST', redirect: 'manual', headers: {
        authorization: 'Bearer ' + t,
        'dropbox-api-arg': JSON.stringify({ resource: { '.tag': 'path', path }, format: 'jpeg', size: v === 'big' ? 'w2048h1536' : 'w480h320', mode: 'fitone_bestfit' })
          .replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) } });
      if (!r.ok) return new Response('', { status: 404 });
      return new Response(r.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600' } });
    }
    if (access) {
      // A client must not receive a transferable Dropbox URL. Recheck authorisation on each
      // request, including video ranges; stream the content-download response through this Worker.
      const range=request.headers.get('range');
      if (range&&!/^bytes=(?:\d+-\d*|-\d+)$/.test(range))return new Response(null,{status:416});
      const r=await fetch('https://content.dropboxapi.com/2/files/download',{method:'POST',redirect:'manual',headers:{
        authorization:'Bearer '+t,'dropbox-api-arg':JSON.stringify({path}).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')),
        ...(range?{range}:{})
      }});
      if(r.status===416){const h=new Headers();if(r.headers.has('content-range'))h.set('content-range',r.headers.get('content-range'));return new Response(null,{status:416,headers:h});}
      if(r.status!==200&&r.status!==206)return notFound();
      const name=parts.at(-1),ext=name.split('.').pop().toLowerCase();
      const type=({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp',mp4:'video/mp4',m4v:'video/mp4',mov:'video/quicktime',webm:'video/webm'})[ext];
      const h=new Headers({'content-type':type||'application/octet-stream','content-disposition':(type?'inline':'attachment')+'; filename="'+name.replace(/[^a-zA-Z0-9._-]/g,'_')+'"',
        'cache-control':'private, no-store','x-content-type-options':'nosniff','accept-ranges':'bytes'});
      for(const k of ['content-length','content-range'])if(r.headers.has(k))h.set(k,r.headers.get(k));
      return new Response(request.method==='HEAD'?null:r.body,{status:r.status,headers:h});
    }
    const r = await dbx(env, 'files/get_temporary_link', { path });
    if (!r.ok) return notFound();
    const link = (await r.json()).link;
    return Response.redirect(link, 302);
  }

  if (parts[3] === 'proposals' && parts.length === 4) return proposalsPage(env, { base, proj, ownerStrip: ownerStrip(ownerLink(proj.path, 'Project in Dropbox'), '<span>An answer sent from here is saved as yours.</span>') });

  // ---- the project page
  if (parts.length !== 3) return notFound();
  const files = (await list(env, dRoot, true) || []).filter(e => e['.tag'] === 'file' && !e.name.startsWith('.'));
  const inside = await list(env, proj.path), briefIn = hasBrief(inside);
  const offers = await proposalState(env, proj.path, inside), choose = waiting(offers) && !files.length;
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
    const zipLink = sec && list.length > 1 ? `<a class="st-zipbtn" href="${zip(sec)}">Download all (zip)</a>` : '';
    return `<section class="st-sec" id="s${n}"><h2>${esc(sec || 'Files')}${zipLink}</h2>
      ${imgs.length ? `<ul class="st-grid">${imgs.map((f, k) => `<li${k >= SHOW ? ' hidden' : ''}><button data-big="${href(f.rel)}?v=big" data-file="${href(f.rel)}" data-name="${esc(f.name)}" aria-label="${esc(f.name)}"><img src="${href(f.rel)}?v=thumb" alt="" loading="lazy"></button></li>`).join('')}</ul>${imgs.length > SHOW ? `<button class="st-more">Show more (${imgs.length - SHOW})</button>` : ''}` : ''}
      ${vids.length ? `<div class="st-vid">${vids.map(f => `<video controls playsinline preload="metadata" src="${href(f.rel)}"></video><p class="st-name">${esc(f.name)} · <a class="st-dl" href="${href(f.rel)}">Download</a></p>`).join('')}</div>` : ''}
      ${rest.length ? `<ul class="st-files">${rest.map(f => `<li>${esc(f.name)}<span>${size(f.size)} · <a class="st-dl" href="${href(f.rel)}">Download</a></span></li>`).join('')}</ul>` : ''}
    </section>`;
  }).join('');
  const count = list => { const p = list.filter(f => IMG.test(f.name)).length, v = list.filter(f => VID.test(f.name)).length, o = list.length - p - v;
    return [p && `${p} picture${p > 1 ? 's' : ''}`, v && `${v} video${v > 1 ? 's' : ''}`, o && `${o} file${o > 1 ? 's' : ''}`].filter(Boolean).join(', '); };
  const jump = order.length > 1 ? `<nav class="st-jump" aria-label="Deliverable sections">${order.map((sec, n) => `<a href="#s${n}">${esc(sec || 'Files')}<b>${sections.get(sec).length}</b></a>`).join('')}</nav>` : '';
  return page(proj.title, `<div class="st-head"><nav class="st-crumb" aria-label="Breadcrumb"><a href="${base}">‹ Your projects</a><span aria-hidden="true"> › </span><span aria-current="page">${esc(proj.title)}</span></nav><h1>${esc(proj.title)}</h1>
    <p class="st-meta">${esc(proj.folder)} · ${esc(proj.when)}${files.length ? ' · ' + count(files) : ''}</p><ol class="st-steps" aria-label="Steps"><li class="${briefIn ? 'done' : 'now'}">${briefIn ? '✓ ' : ''}Brief</li>${offers.count ? `<li class="${choose ? (briefIn ? 'now' : '') : 'done'}">${choose ? '' : '✓ '}Proposals</li>` : ''}<li class="${!briefIn || choose ? '' : files.length ? 'done' : 'now'}">${briefIn && files.length ? '✓ ' : ''}In progress</li><li class="${files.length ? 'now' : ''}">Finished files</li></ol><nav class="st-actions" aria-label="Project actions">${files.length ? `<a class="st-action st-primary" href="${zip('')}">Download all files (zip)</a>` : ''}${offers.count ? `<a class="st-action${choose ? ' st-primary' : ''}" href="${base}/${encodeURIComponent(slug)}/proposals">${offers.answer?.choice ? 'Proposals ✓' : 'See the proposals'}</a>` : ''}${briefIn ? `<a class="st-action" href="${base}/${encodeURIComponent(slug)}/brief">Brief ✓</a>` : `<a class="st-action st-primary" href="${base}/${encodeURIComponent(slug)}/brief">Fill in the brief</a>`}${sessionControls}</nav>${ownerStrip(ownerLink(dRoot,'Finished files in Dropbox'), ownerLink(proj.path,'Project in Dropbox'))}</div>
    ${jump}${body || '<p class="st-empty">Nothing here yet - your files will appear on this page as soon as they are ready.</p>'}${files.length ? `<nav class="st-actions st-bottom" aria-label="Project navigation"><a class="st-action" href="${base}">‹ Your projects</a><a class="st-action" href="#top" onclick="window.scrollTo(0,0);return false">Back to top ↑</a></nav>` : ''}`);
}
