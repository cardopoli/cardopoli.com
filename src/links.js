// /studio/links - Enrico's private link page. Locked with the Cloudflare secret STUDIO_KEY (typed once per browser,
// remembered a year). After the domain move, Cloudflare Access can guard /studio/links instead.
// What it does: every client folder in CLIENTS_ROOT with Open / Copy link / Copy message for each of their pages;
// new clients (folder + code.txt, a lead file moved in); new projects with the number built for you (src/projects.js);
// a how-to. Kinds of work and message wording: /admin/ > Settings > Client links (static/client-settings.json).

import { page, esc } from './studio.js';
import { settings, projects, listAll, api, writeText, clientCode, makeProject, clientSlug, MONTHS } from './projects.js';

const COOKIE = 'cp_links';
async function hash(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cardopoli-links:' + s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const okSlug = s => /^[a-z0-9-]{1,40}$/.test(s);
const dbxLink = path => 'https://www.dropbox.com/home' + path.split('/').map(encodeURIComponent).join('/');

export async function links(request, env, url) {
  const root = (env.CLIENTS_ROOT || '/Clients').replace(/\/+$/, '');
  if (!env.STUDIO_KEY) return page('Links', '<p class="st-empty" style="padding:20vh 0">Add a secret called STUDIO_KEY to the cardopoli worker in Cloudflare (your passcode for this page), then reload.</p>');
  const want = await hash(env.STUDIO_KEY);
  const has = (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  const ok = has && has.slice(COOKIE.length + 1) === want;
  const doing = url.searchParams.get('do');

  // ---- passcode
  if (request.method === 'POST' && doing === 'login') {
    const key = (await request.formData()).get('key') || '';
    if (await hash(key) !== want) return Response.redirect(url.origin + '/studio/links?wrong', 303);
    return new Response(null, { status: 303, headers: { location: '/studio/links',
      'set-cookie': `${COOKIE}=${want}; Path=/studio/links; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax` } });
  }
  if (!ok) return page('Links', `<form method="post" action="/studio/links?do=login" class="lk-login">
    <h1>Links</h1><p class="st-meta">${url.searchParams.has('wrong') ? 'Wrong passcode, try again.' : 'Passcode please.'}</p>
    <input type="password" name="key" autofocus autocomplete="current-password"><button>Open</button></form>`, STYLE);

  const set = await settings(env, url.origin);
  const folders = (await listAll(env, root) || []).filter(e => e['.tag'] === 'folder');
  const clients = folders.filter(e => !/^[_.]/.test(e.name) && e.name.toUpperCase() !== 'LEADS').sort((a, b) => a.name.localeCompare(b.name));
  const bySlug = s => clients.find(c => clientSlug(c.name) === s);
  const body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};

  // ---- one client: code and projects (loaded when the client is opened)
  if (doing === 'client') {
    const c = bySlug((url.searchParams.get('c') || '').toLowerCase());
    if (!c) return json({ error: 'No such client' }, 404);
    const { code, set: codeSet } = await clientCode(env, c);
    const list = projects(await listAll(env, c.path_display) || [], set.kinds).reverse();
    return json({ code, codeSet, dropbox: dbxLink(c.path_display), projects: list.map(p => ({
      folder: p.folder, slug: p.slug, title: p.title, when: p.when, mon: p.mon, yy: p.yy, nn: p.nn, dropbox: dbxLink(p.path) })) });
  }

  // ---- set a client's code
  if (request.method === 'POST' && doing === 'code') {
    const c = bySlug(String(body.client || ''));
    const code = String(body.code || '').trim().toUpperCase();
    if (!c) return json({ error: 'No such client' }, 404);
    if (!/^[A-Z0-9]{2,8}$/.test(code)) return json({ error: 'Code: 2 to 8 letters or numbers' }, 400);
    const clash = await taken(env, clients.filter(x => x !== c), code);
    if (clash) return json({ error: `${code} is already ${clash}'s code` }, 409);
    const r = await writeText(env, `${c.path_display}/code.txt`, code + '\n', true);
    return r.ok ? json({ ok: true, code }) : json({ error: 'Dropbox said no' }, 502);
  }

  // ---- make a project
  if (request.method === 'POST' && doing === 'project') {
    const c = bySlug(String(body.client || ''));
    if (!c) return json({ error: 'No such client' }, 404);
    const { code, set: codeSet } = await clientCode(env, c);
    if (!codeSet) return json({ error: 'Give this client a code first' }, 400);
    const made = await makeProject(env, c, code, set.kinds, body);
    return made.ok ? json(made) : json(made, 400);
  }

  // ---- make a client (folder, code.txt, lead files moved in)
  if (request.method === 'POST' && doing === 'new') {
    const name = String(body.name || '').trim().replace(/\s+/g, ' ').toUpperCase();
    const code = String(body.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9 -]{0,39}$/.test(name)) return json({ error: 'Name: letters, numbers, spaces and hyphens only' }, 400);
    if (!/^[A-Z0-9]{2,8}$/.test(code)) return json({ error: 'Code: 2 to 8 letters or numbers' }, 400);
    if (clients.some(c => c.name.toUpperCase() === name)) return json({ error: `${name} is already there` }, 409);
    const clash = await taken(env, clients, code);
    if (clash) return json({ error: `${code} is already ${clash}'s code` }, 409);
    const path = `${root}/${name}`;
    const r = await api(env, 'files/create_folder_v2', { path, autorename: false });
    if (!r.ok) return json({ error: 'Dropbox would not make the folder' }, 502);
    await writeText(env, `${path}/code.txt`, code + '\n', true);
    const moved = [];
    for (const lead of [].concat(body.leads || []).slice(0, 10)) {
      if (!String(lead).startsWith(`${root}/LEADS/_inbox/`) || lead.includes('/../')) continue;
      const m = await api(env, 'files/move_v2', { from_path: lead, to_path: `${path}/lead ${lead.split('/').pop()}`, autorename: true });
      if (m.ok) moved.push(lead.split('/').pop());
    }
    return json({ ok: true, name, slug: clientSlug(name), moved });
  }

  // ---- the page
  const leads = ((await listAll(env, `${root}/LEADS/_inbox`)) || []).filter(e => e['.tag'] === 'file' && e.name.endsWith('.md'))
    .sort((a, b) => b.name.localeCompare(a.name)).slice(0, 15);
  const now = new Date(), yy = now.getUTCFullYear() % 100;
  const rows = clients.map(c => {
    const slug = clientSlug(c.name);
    const first = c.name.split(' ')[0], nice = first.charAt(0) + first.slice(1).toLowerCase();
    if (!okSlug(slug)) return `<details class="lk-c"><summary>${esc(c.name)}<span>rename this folder: letters, numbers, spaces, hyphens</span></summary></details>`;
    return `<details class="lk-c" data-slug="${slug}" data-name="${esc(nice)}" data-search="${esc(c.name.toLowerCase())}"><summary>${esc(c.name)}<span class="lk-code"></span></summary>
      <div class="lk-body">
        <p class="lk-tools"><a class="lk-dbx" target="_blank" rel="noopener">Open in Dropbox</a></p>
        <div class="lk-setcode" hidden><b>Code for invoices and project numbers</b><input maxlength="8" placeholder="e.g. RMAR"><button class="lk-btn">Save code</button><span class="lk-msg"></span></div>
        <div class="lk-row" data-kind="projects" data-path="/studio/${slug}"><b>All their projects</b></div>
        <div class="lk-row" data-kind="profile" data-path="/studio/${slug}/profile"><b>Profile form</b></div>
        <div class="lk-make"><h3>Make project</h3>
          <div class="lk-fields"><select class="k"><option value="">Kind of work</option>${set.kinds.map(k => `<option value="${esc(k.code)}">${esc(k.code)} · ${esc(k.label)}</option>`).join('')}</select>
          <input class="n" maxlength="40" placeholder="Name (optional), e.g. classes">
          <select class="m">${MONTHS.map((m, i) => `<option${i === now.getUTCMonth() ? ' selected' : ''}>${m}</option>`).join('')}</select>
          <select class="y">${[yy - 1, yy, yy + 1].map(y => `<option${y === yy ? ' selected' : ''}>${String(y).padStart(2, '0')}</option>`).join('')}</select></div>
          <p class="lk-preview">Pick a kind of work or type a name</p><button class="lk-btn lk-go" disabled>Make project</button><span class="lk-msg"></span></div>
        <div class="lk-projs"><p class="st-empty">Loading…</p></div>
      </div></details>`;
  }).join('');

  return page('Links', `<div class="st-head"><h1>Links</h1><p class="st-meta">${clients.length} client${clients.length === 1 ? '' : 's'} · <a href="/admin/" target="_blank">Edit wording and kinds of work</a> · <a href="${dbxLink(root)}" target="_blank" rel="noopener">Clients in Dropbox</a></p></div>
    ${GUIDE}
    <input class="lk-find" type="search" placeholder="Find a client">
    ${rows || '<p class="st-empty">No client folders yet.</p>'}
    <details class="lk-newc"><summary>+ New client</summary><div class="lk-body">
      <div class="lk-fields"><input class="nm" maxlength="40" placeholder="Full name, e.g. Rosamond Martin"><input class="cd" maxlength="8" placeholder="Code, e.g. RMAR"></div>
      ${leads.length ? `<p class="lk-hint">Their lead file, if there is one (it moves into the new folder):</p><ul class="lk-leads">${leads.map(l => `<li><label><input type="checkbox" value="${esc(l.path_display)}"> ${esc(l.name.replace(/\.md$/, ''))}</label></li>`).join('')}</ul>` : ''}
      <button class="lk-btn lk-mk">Make client</button><span class="lk-msg"></span></div></details>
    <script>window.LK=${JSON.stringify({ origin: url.origin, msg: set.messages, kinds: set.kinds }).replace(/</g, '\\u003c')};</script><script>${SCRIPT}</script>`, STYLE);
}

// another client already using this code? (reads each code.txt; only when saving a code)
async function taken(env, others, code) {
  const found = await Promise.all(others.map(async c => ((await clientCode(env, c)).code === code ? c.name : null)));
  return found.find(Boolean) || null;
}

const GUIDE = `<details class="lk-guide"><summary>How this works</summary><div class="lk-body">
<h3>New client</h3><ol>
<li>A lead arrives in Dropbox › 04_CLIENTS › LEADS › _inbox, named after the person.</li>
<li>Here: <b>+ New client</b> at the bottom › full name › a short code (3-4 letters, it goes on project numbers and invoices) › tick their lead file › Make client.</li>
<li>Open them › <b>Profile form</b> › Copy message › send it. Their answers land as profile.md in their folder.</li></ol>
<h3>New project</h3><ol>
<li>Open the client › <b>Make project</b>: kind of work, a name if you like, the month › Make project.</li>
<li>The folder appears in Dropbox with deliverables/ and working/. Its name is the project number: Copy number for the invoice.</li>
<li>Want a brief? Copy message next to <b>Brief</b> › send. The answers land in the project folder as brief.md.</li></ol>
<h3>Delivering</h3><ol>
<li>Open in Dropbox › put finished files in the project's <b>deliverables</b> folder. Each subfolder (Photos, Video, Selects...) is a section on their page; files loose in deliverables show first, as Files.</li>
<li>Open › check › Copy message next to <b>Deliverables</b> › send. Adding or removing files later updates the page by itself.</li></ol>
<h3>Where things are</h3><ul>
<li>You only need two bookmarks: this page, and <b>/admin/</b> (website, plus Settings › Client links for message wording and kinds of work).</li>
<li>Clients see their own pages only: all their projects, and each project. Those pages never link back here.</li>
<li>Don't rename a project folder after sending its links: the address comes from the folder name, so old links would stop working.</li>
<li>Older folders without the new numbering still show; only new ones need a client code.</li></ul>
</div></details>`;

const STYLE = `<style>
.lk-login{max-width:320px;margin:20vh auto}.lk-login h1{font:500 18px/1.3 var(--cp-font);margin:0}
.lk-login input,.lk-find,.lk-body input:not([type=checkbox]),.lk-body select{font:inherit;font-size:15px;padding:9px 12px;border:1px solid #ddd;border-radius:6px;background:#fff;box-sizing:border-box}
.lk-login input{width:100%}.lk-find{width:100%;max-width:720px;margin:0 0 8px}
.lk-login button,.lk-btn,.lk-copy{font:inherit;font-size:13px;border:1px solid #ddd;background:#fff;border-radius:999px;padding:7px 14px;cursor:pointer;white-space:nowrap;color:var(--cp-ink)}
.lk-login button{margin-top:10px}.lk-login button:hover,.lk-btn:hover,.lk-copy:hover{border-color:var(--cp-ink)}.lk-btn:disabled{opacity:.4;cursor:default}
.lk-copy.done{background:var(--cp-ink);color:#fff;border-color:var(--cp-ink)}a.lk-copy{display:inline-block}
.lk-msg{font-size:13px;color:var(--cp-dim);margin-left:8px}
.lk-c,.lk-guide,.lk-newc{max-width:720px;border-bottom:1px solid #eee}
.lk-c>summary,.lk-guide>summary,.lk-newc>summary{display:flex;justify-content:space-between;gap:16px;padding:14px 0;cursor:pointer;list-style:none}
details>summary::-webkit-details-marker{display:none}.lk-c summary span{color:var(--cp-dim);font-size:13px}.lk-c[open]>summary{font-weight:500}
.lk-guide>summary,.lk-newc>summary{color:var(--cp-dim)}.lk-guide{margin:0 0 16px}.lk-guide ol,.lk-guide ul{padding-left:20px;margin:0 0 8px}.lk-guide li{margin:0 0 6px;line-height:1.45}
.lk-body{padding:0 0 22px 14px;border-left:2px solid #eee}
.lk-body h3{font:500 12px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--cp-dim);margin:22px 0 8px}
.lk-tools{margin:0 0 6px;font-size:13px}.lk-tools a{color:var(--cp-dim)}.lk-tools a:hover{color:var(--cp-ink)}
.lk-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:7px 0}.lk-row b{font-weight:400;min-width:150px}
.lk-row code{font-size:12px;color:var(--cp-dim);flex-basis:100%;order:9;word-break:break-all}
.lk-fields{display:flex;flex-wrap:wrap;gap:8px}.lk-fields .n,.lk-fields .nm{flex:1;min-width:180px}.lk-fields .cd{width:140px}
.lk-preview{font:500 15px/1.3 var(--cp-font);margin:12px 0;word-break:break-all}.lk-preview.dim{color:var(--cp-dim);font-weight:400}
.lk-setcode{padding:8px 0 12px}.lk-setcode b{font-weight:400;display:block;margin:0 0 6px}.lk-setcode input{width:140px;margin-right:6px}
.lk-p{padding:4px 0 10px}.lk-p h4{font:500 15px/1.3 var(--cp-font);margin:16px 0 2px}.lk-p .lk-num{font-size:12px;color:var(--cp-dim);margin:0 0 4px;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}
.lk-num a{color:var(--cp-dim)}.lk-num a:hover{color:var(--cp-ink)}.lk-num button{font:inherit;font-size:12px;background:none;border:0;padding:0;color:var(--cp-dim);text-decoration:underline;cursor:pointer}
.lk-hint{font-size:13px;color:var(--cp-dim);margin:14px 0 4px}.lk-leads{list-style:none;padding:0;margin:0 0 14px;font-size:14px}.lk-leads li{padding:3px 0}
.lk-newc .lk-btn{margin-top:12px}
</style>`;

const SCRIPT = `(()=>{const {origin,msg,kinds}=LK;const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const fill=(t,o)=>t.replace(/\\{(\\w+)\\}/g,(m,k)=>o[k]??m);
const post=(d,b)=>fetch('/studio/links?do='+d,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());
function flash(btn,txt){const t=btn.textContent;btn.textContent=txt;btn.classList.add('done');setTimeout(()=>{btn.textContent=t;btn.classList.remove('done')},1400)}
function copy(btn,text){navigator.clipboard.writeText(text).then(()=>flash(btn,'Copied'))}
function row(el){const c=el.closest('.lk-c'),link=origin+el.dataset.path;
  const text=fill(msg[el.dataset.kind]||'{link}',{name:c.dataset.name,link,project:el.dataset.project||''});
  el.insertAdjacentHTML('beforeend','<a class="lk-copy" target="_blank">Open</a><button class="lk-copy">Copy link</button><button class="lk-copy">Copy message</button><code></code>');
  $('a',el).href=link;$('code',el).textContent=link;const [a,b]=$$('button',el);a.onclick=()=>copy(a,link);b.onclick=()=>copy(b,text)}
function make(kind,path,label,project){const d=document.createElement('div');d.className='lk-row';d.dataset.kind=kind;d.dataset.path=path;d.dataset.project=project||'';d.innerHTML='<b></b>';$('b',d).textContent=label;return d}
$$('.lk-row').forEach(row);
// find
$('.lk-find')?.addEventListener('input',e=>{const q=e.target.value.toLowerCase().trim();$$('.lk-c').forEach(c=>c.hidden=q&&!(c.dataset.search||'').includes(q))});
// a client: load code and projects when opened
async function load(c){const box=$('.lk-projs',c);box.innerHTML='<p class="st-empty">Loading…</p>';
  const r=await (await fetch('/studio/links?do=client&c='+encodeURIComponent(c.dataset.slug))).json();
  if(r.error){box.innerHTML='<p class="st-empty">'+r.error+'</p>';return}
  c._p=r.projects;c.dataset.code=r.codeSet?r.code:'';$('.lk-code',c).textContent=r.codeSet?r.code:'no code yet';$('.lk-dbx',c).href=r.dropbox;
  $('.lk-setcode',c).hidden=r.codeSet;$('.lk-make',c).hidden=!r.codeSet;preview(c);
  box.innerHTML='';if(!r.projects.length){box.innerHTML='<p class="st-empty">No projects yet.</p>';return}
  const h=document.createElement('h3');h.textContent='Projects';box.appendChild(h);
  for(const p of r.projects){const w=document.createElement('div');w.className='lk-p';
    w.innerHTML='<h4></h4><p class="lk-num"><span></span><button>Copy number</button><a target="_blank" rel="noopener">Open in Dropbox</a></p>';
    $('h4',w).textContent=p.title+' · '+p.when;$('.lk-num span',w).textContent=p.folder;$('.lk-num a',w).href=p.dropbox;
    const nb=$('.lk-num button',w);nb.onclick=()=>navigator.clipboard.writeText(p.folder).then(()=>{nb.textContent='Copied';setTimeout(()=>nb.textContent='Copy number',1400)});
    const base='/studio/'+c.dataset.slug+'/'+p.slug;[make('deliverables',base,'Deliverables',p.title),make('brief',base+'/brief','Brief',p.title)].forEach(e=>{w.appendChild(e);row(e)});box.appendChild(w)}}
$$('.lk-c[data-slug]').forEach(c=>c.addEventListener('toggle',()=>{if(c.open&&!c.dataset.loaded){c.dataset.loaded=1;load(c)}}));
// set a code
$$('.lk-setcode').forEach(s=>{const c=s.closest('.lk-c');$('button',s).onclick=async()=>{const m=$('.lk-msg',s);m.textContent='Saving…';
  const r=await post('code',{client:c.dataset.slug,code:$('input',s).value});m.textContent=r.error||'';if(r.ok)load(c)}});
// make a project: live number
const slug=s=>s.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40);
function preview(c){const f=$('.lk-make',c),k=$('.k',f).value,n=slug($('.n',f).value).toUpperCase(),m=$('.m',f).value,y=$('.y',f).value,p=$('.lk-preview',f),go=$('.lk-go',f);
  if(!c.dataset.code||(!k&&!n)){p.textContent='Pick a kind of work or type a name';p.classList.add('dim');go.disabled=true;return}
  const nn=Math.max(0,...(c._p||[]).filter(x=>x.mon===m&&x.yy===y).map(x=>x.nn))+1;
  p.textContent='PRO-'+c.dataset.code+(k?'-'+k:'')+(n?'-'+n:'')+'_'+m+y+'_'+String(nn).padStart(2,'0');p.classList.remove('dim');go.disabled=false}
$$('.lk-make').forEach(f=>{const c=f.closest('.lk-c');$$('select,input',f).forEach(e=>e.addEventListener('input',()=>preview(c)));
  $('.lk-go',f).onclick=async()=>{const m=$('.lk-msg',f),go=$('.lk-go',f);go.disabled=true;m.textContent='Making…';
    const r=await post('project',{client:c.dataset.slug,kind:$('.k',f).value,name:$('.n',f).value,mon:$('.m',f).value,yy:$('.y',f).value});
    if(r.error){m.textContent=r.error;go.disabled=false;return}m.textContent='Made '+r.number;$('.n',f).value='';$('.k',f).value='';load(c)}});
// new client
const nc=$('.lk-newc');if(nc){const nm=$('.nm',nc),cd=$('.cd',nc);
  nm.addEventListener('input',()=>{if(cd.dataset.typed)return;const w=nm.value.toUpperCase().replace(/[^A-Z0-9 ]/g,'').split(/\\s+/).filter(Boolean);
    cd.value=w.length>1?(w[0][0]+w[w.length-1].slice(0,3)):(w[0]||'').slice(0,4)});cd.addEventListener('input',()=>cd.dataset.typed=1);
  $('.lk-mk',nc).onclick=async()=>{const m=$('.lk-msg',nc);m.textContent='Making…';
    const r=await post('new',{name:nm.value,code:cd.value,leads:$$('.lk-leads input:checked',nc).map(i=>i.value)});
    if(r.error){m.textContent=r.error;return}m.textContent='Made '+r.name+(r.moved.length?' (lead moved in)':'')+'. Opening…';
    setTimeout(()=>{location.href='/studio/links#'+r.slug},900)}}
// open a client from the address (#rosamond-martin)
const h=decodeURIComponent(location.hash.slice(1));if(h){const c=$('.lk-c[data-slug="'+h+'"]');if(c){c.open=true;c.scrollIntoView({block:'start'})}}
})();`;
