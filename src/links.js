// /studio/links - Enrico's private link page.
// Every client folder in CLIENTS_ROOT with copy-ready links (and a short message to paste), each client's projects
// loaded when opened, a link maker for new projects, and a box to make a new client folder.
// Locked with a passcode: the Cloudflare secret STUDIO_KEY. Typed once per browser (remembered for a year).
// After the domain move, Cloudflare Access can guard /studio/links instead (hugo-site-kit docs/client-projects.md).
// The message wording lives in MESSAGES below: edit freely, {name} {link} {project} are filled in.

import { dbx, list, projects, page, esc } from './studio.js';

const MESSAGES = {
  profile: 'Hi {name}, before we start, could you tell me a bit about you and your work here? It takes about ten minutes and saves as you go: {link}',
  brief: 'Hi {name}, here is the brief for {project}. Fill in what you can, nothing is set in stone: {link}',
  deliverables: 'Hi {name}, your files for {project} are ready. Pictures, video and downloads all in one place: {link}',
  projects: 'Hi {name}, all your projects with me live here: {link}',
};
const COOKIE = 'cp_links';

async function hash(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cardopoli-links:' + s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const slugOf = name => name.toLowerCase().trim().replace(/\s+/g, '-');
const okSlug = s => /^[a-z0-9-]{1,40}$/.test(s);
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function links(request, env, url) {
  const root = (env.CLIENTS_ROOT || '/Clients').replace(/\/+$/, '');
  if (!env.STUDIO_KEY) return page('Links', '<p class="st-empty" style="padding:20vh 0">Add a secret called STUDIO_KEY to the cardopoli worker in Cloudflare (your passcode for this page), then reload.</p>');
  const want = await hash(env.STUDIO_KEY);
  const has = (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  const ok = has && has.slice(COOKIE.length + 1) === want;

  // ---- passcode
  if (request.method === 'POST' && url.searchParams.get('do') === 'login') {
    const key = (await request.formData()).get('key') || '';
    if (await hash(key) !== want) return Response.redirect(url.origin + '/studio/links?wrong', 303);
    return new Response(null, { status: 303, headers: { location: '/studio/links',
      'set-cookie': `${COOKIE}=${want}; Path=/studio/links; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax` } });
  }
  if (!ok) return page('Links', `<form method="post" action="/studio/links?do=login" class="lk-login">
    <h1>Links</h1><p class="st-meta">${url.searchParams.has('wrong') ? 'Wrong passcode, try again.' : 'Passcode please.'}</p>
    <input type="password" name="key" autofocus autocomplete="current-password"><button>Open</button></form>`, STYLE);

  // ---- a client's projects (loaded when a client is opened)
  if (url.searchParams.get('do') === 'projects') {
    const slug = (url.searchParams.get('c') || '').toLowerCase();
    const all = await list(env, root) || [];
    const folder = all.find(e => e['.tag'] === 'folder' && slugOf(e.name) === slug);
    if (!folder) return json({ error: 'no such client' }, 404);
    return json({ projects: projects(await list(env, folder.path_display) || []).reverse().map(p => ({ folder: p.folder, slug: p.slug, when: p.when })) });
  }

  // ---- a new client folder
  if (request.method === 'POST' && url.searchParams.get('do') === 'client') {
    const name = String((await request.json()).name || '').trim().replace(/\s+/g, ' ').toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9 -]{0,39}$/.test(name)) return json({ error: 'Letters, numbers, spaces and hyphens only' }, 400);
    const r = await dbx(env, 'files/create_folder_v2', { path: `${root}/${name}`, autorename: false });
    if (!r.ok && r.status !== 409) return json({ error: 'Dropbox said no' }, 502);
    return json({ ok: true, name, slug: slugOf(name), existed: r.status === 409 });
  }

  // ---- the page
  const clients = (await list(env, root) || [])
    .filter(e => e['.tag'] === 'folder' && !e.name.startsWith('_') && !e.name.startsWith('.') && e.name.toUpperCase() !== 'LEADS')
    .sort((a, b) => a.name.localeCompare(b.name));
  const rows = clients.map(c => {
    const slug = slugOf(c.name), first = c.name.split(' ')[0];
    const nice = first.charAt(0) + first.slice(1).toLowerCase();
    if (!okSlug(slug)) return `<details class="lk-c"><summary>${esc(c.name)}<span>rename this folder: letters, numbers, spaces, hyphens</span></summary></details>`;
    return `<details class="lk-c" data-slug="${slug}" data-name="${esc(nice)}"><summary>${esc(c.name)}<span>${slug}</span></summary>
      <div class="lk-body">
        <div class="lk-row" data-kind="projects" data-path="/studio/${slug}"><b>All their projects</b></div>
        <div class="lk-row" data-kind="profile" data-path="/studio/${slug}/profile"><b>Profile form</b></div>
        <div class="lk-new"><b>New project</b><input placeholder="project name, e.g. classes" maxlength="40"><div class="lk-out"></div></div>
        <div class="lk-projs"><p class="st-empty">Loading projects…</p></div>
      </div></details>`;
  }).join('');
  return page('Links', `<div class="st-head"><h1>Links</h1><p class="st-meta">Open a client, copy a link or the whole message. ${clients.length} client${clients.length === 1 ? '' : 's'}.</p></div>
    <div class="lk-add"><input placeholder="New client, e.g. Rosamond Martin" maxlength="40"><button>Make folder</button><span class="lk-msg"></span></div>
    ${rows || '<p class="st-empty">No client folders yet.</p>'}
    <script>window.LK={origin:${JSON.stringify(url.origin)},msg:${JSON.stringify(MESSAGES)}};</script><script>${SCRIPT}</script>`, STYLE);
}

const STYLE = `<style>
.lk-login{max-width:320px;margin:20vh auto}.lk-login h1{font:500 18px/1.3 var(--cp-font);margin:0}
.lk-login input,.lk-add input,.lk-new input{font:inherit;font-size:15px;padding:9px 12px;border:1px solid #ddd;border-radius:6px;background:#fff;width:100%;box-sizing:border-box}
.lk-login button,.lk-add button,.lk-copy{font:inherit;font-size:13px;border:1px solid #ddd;background:#fff;border-radius:999px;padding:7px 14px;cursor:pointer;white-space:nowrap}
.lk-login button{margin-top:10px}.lk-login button:hover,.lk-add button:hover,.lk-copy:hover{border-color:var(--cp-ink)}
.lk-copy.done{background:var(--cp-ink);color:#fff;border-color:var(--cp-ink)}
.lk-add{display:flex;gap:8px;align-items:center;max-width:720px;margin:0 0 32px}.lk-add input{flex:1}.lk-msg{font-size:13px;color:var(--cp-dim)}
.lk-c{max-width:720px;border-bottom:1px solid #eee}.lk-c summary{display:flex;justify-content:space-between;gap:16px;padding:14px 0;cursor:pointer;list-style:none}
.lk-c summary::-webkit-details-marker{display:none}.lk-c summary span{color:var(--cp-dim);font-size:13px}.lk-c[open] summary{font-weight:500}
.lk-body{padding:0 0 20px 14px;border-left:2px solid var(--cp-soft,#eee)}
.lk-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:8px 0}.lk-row b{font-weight:400;min-width:150px}
.lk-row code{font-size:12px;color:var(--cp-dim);flex:1;min-width:200px;word-break:break-all}
.lk-new{padding:12px 0}.lk-new b{font-weight:400;display:block;margin:0 0 6px}.lk-new input{max-width:320px}
.lk-projs h3{font:500 12px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--cp-dim);margin:18px 0 4px}
</style>`;

const SCRIPT = `(()=>{const {origin,msg}=LK;
const fill=(t,o)=>t.replace(/\\{(\\w+)\\}/g,(m,k)=>o[k]??m);
function copy(btn,text){navigator.clipboard.writeText(text).then(()=>{const t=btn.textContent;btn.textContent='Copied';btn.classList.add('done');setTimeout(()=>{btn.textContent=t;btn.classList.remove('done')},1400)})}
function row(el){const c=el.closest('.lk-c'),link=origin+el.dataset.path,kind=el.dataset.kind;
  const text=fill(msg[kind]||'{link}',{name:c.dataset.name,link,project:el.dataset.project||''});
  el.insertAdjacentHTML('beforeend','<code></code><button class="lk-copy">Copy link</button><button class="lk-copy">Copy message</button>');
  el.querySelector('code').textContent=link;const [a,b]=el.querySelectorAll('.lk-copy');a.onclick=()=>copy(a,link);b.onclick=()=>copy(b,text)}
function make(kind,path,label,project){const d=document.createElement('div');d.className='lk-row';d.dataset.kind=kind;d.dataset.path=path;d.dataset.project=project||'';d.innerHTML='<b></b>';d.querySelector('b').textContent=label;return d}
document.querySelectorAll('.lk-row').forEach(row);
const nice=s=>s.replace(/-/g,' ').replace(/^./,c=>c.toUpperCase());
document.querySelectorAll('.lk-new').forEach(box=>{const c=box.closest('.lk-c'),out=box.querySelector('.lk-out'),inp=box.querySelector('input');
  inp.oninput=()=>{const p=inp.value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40);out.innerHTML='';
    if(!p)return;const r=make('brief','/studio/'+c.dataset.slug+'/'+p+'/brief','Brief: '+nice(p),nice(p));out.appendChild(r);row(r)}});
document.querySelectorAll('.lk-c[data-slug]').forEach(c=>c.addEventListener('toggle',async()=>{if(!c.open||c.dataset.loaded)return;c.dataset.loaded=1;
  const box=c.querySelector('.lk-projs');try{const r=await (await fetch('/studio/links?do=projects&c='+encodeURIComponent(c.dataset.slug))).json();
  box.innerHTML='';if(!r.projects||!r.projects.length){box.innerHTML='<p class="st-empty">No projects yet.</p>';return}
  for(const p of r.projects){const h=document.createElement('h3');h.textContent=p.folder+(p.when?' · '+p.when:'');box.appendChild(h);
    const base='/studio/'+c.dataset.slug+'/'+p.slug;[make('deliverables',base,'Deliverables page',nice(p.slug)),make('brief',base+'/brief','Another brief',nice(p.slug))].forEach(e=>{box.appendChild(e);row(e)})}}
  catch(e){box.innerHTML='<p class="st-empty">Could not load projects.</p>'}}));
const add=document.querySelector('.lk-add');if(add){const i=add.querySelector('input'),m=add.querySelector('.lk-msg');
  add.querySelector('button').onclick=async()=>{if(!i.value.trim())return;m.textContent='Making…';
    const r=await (await fetch('/studio/links?do=client',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:i.value})})).json();
    if(r.error){m.textContent=r.error;return}m.textContent=(r.existed?'Already there: ':'Made ')+r.name+'. Reloading…';setTimeout(()=>location.reload(),900)}}
})();`;
