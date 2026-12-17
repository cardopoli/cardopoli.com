// Page notes (8 Dec 2026): Enrico leaves directions on any page of any of his sites ("Note" in the owner pill);
// they're saved per site in Dropbox ZZ_Websites/<site>/Back end/site-notes.json, keyed by site + page address (e.g. "enricopolicardo.com/work/x/"), for the next
// assistant to act on ("do the notes"). cardopoli saves in place; the other sites open /studio/note in a small window.
// Owner only (same cookie as /studio/links); visitors get 404. Never touches the repo, so saving doesn't rebuild the site.
import { isOwner } from './owner.js';
import { accessToken } from './inbox.js';
import { syncTasks, sites } from './tasker.js';

// Rule (8 Dec 2026): website back-end files live in Dropbox /03_PROJECTS/ZZ_Websites/<site folder>/Back end/ -
// never in photo or client folders (those get shared). One notes file per site.
const WEB = '/03_PROJECTS/ZZ_Websites';
const FOLDERS = { ...sites, localhost: 'Cardopoli.com' };
const SITES = Object.keys(FOLDERS);
const fileFor = host => `${WEB}/${FOLDERS[host]}/Back end/site-notes.json`;
const hostOf = key => key.split('/')[0];
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const arg = o => JSON.stringify(o).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

async function load(env, host) {
  const r = await fetch('https://content.dropboxapi.com/2/files/download', { method: 'POST', headers: {
    authorization: 'Bearer ' + await accessToken(env), 'dropbox-api-arg': arg({ path: fileFor(host) }) } });
  if(r.status===409){const e=await r.json();if(e.error?.['.tag']==='path'&&e.error.path?.['.tag']==='not_found')return {notes:{},rev:null};throw Error('Notes unavailable');}
  if (!r.ok) throw new Error('Dropbox said ' + r.status);
  const d=await r.json(),rev=JSON.parse(r.headers.get('dropbox-api-result')||'{}').rev;if(!rev||!d.notes||typeof d.notes!=='object'||Array.isArray(d.notes))throw Error('Invalid notes');return {...d,rev};
}

export async function notes(request, env, url, {authorised=false,scope=null,origin=url.origin}={}) {
  if (!authorised && !(await isOwner(request, env))) return new Response('Not found', { status: 404 });
  try {
    if (request.method === 'GET') {
      const p = url.searchParams.get('p');
      if (p) { if (!SITES.includes(hostOf(p))||(scope&&hostOf(p)!==scope)) return json({ error: 'bad page' }, 400); return json({ page: p, note: (await load(env, hostOf(p))).notes[p] || null }); }
      if(scope)return json({error:'Page required'},400);
      const all = {}; for (const h of SITES) if (h !== 'localhost') all[h] = (await load(env, h)).notes;
      return json({ notes: all });
    }
    if (request.method === 'POST') {
      if(request.headers.get('origin')!==origin)return json({error:'Invalid origin'},403);
      const b = await request.json().catch(() => null);
      if (!b || typeof b.p !== 'string' || b.p.length > 300 || (!SITES.includes(hostOf(b.p))||(scope&&hostOf(b.p)!==scope))) return json({ error: 'bad page' }, 400);
      const data = await load(env, hostOf(b.p)); const rev=data.rev; delete data.rev;
      const text = String(b.text || '').trim().slice(0, 4000);
      if(!text&&data.notes[b.p]&&hostOf(b.p)!=='localhost')await syncTasks(env,hostOf(b.p));
      if (text) data.notes[b.p] = { text, title: String(b.title || '').slice(0, 200), updated: new Date().toISOString() };
      else delete data.notes[b.p];
      data.about = 'Directions Enrico left on his websites, keyed by site and page. Tasker retains exact source revisions and completion history; do not clear automatically.';
      const r = await fetch('https://content.dropboxapi.com/2/files/upload', { method: 'POST', headers: {
        authorization: 'Bearer ' + await accessToken(env), 'content-type': 'application/octet-stream',
        'dropbox-api-arg': arg({ path: fileFor(hostOf(b.p)), mode: rev?{'.tag':'update',update:rev}:'add',strict_conflict:true,autorename:false,mute:true }) }, body: JSON.stringify(data, null, 1) });
      if (!r.ok) return json({ error: 'Dropbox said ' + r.status }, 502);
      let taskSync = true;
      if (hostOf(b.p) !== 'localhost') { try { await syncTasks(env, hostOf(b.p)); } catch { taskSync = false; } }
      return json({ ok: true, count: Object.keys(data.notes).length, taskSync });
    }
    return json({ error: 'method' }, 405);
  } catch (e) { return json({ error: String(e.message || e) }, 502); }
}

// /studio/note?u=<full page address> - the small window the other sites open from their Note button
export async function notePage(request, env, url) {
  if (!(await isOwner(request, env))) return new Response('<!doctype html><meta name="viewport" content="width=device-width"><body style="font:15px system-ui;padding:24px">Sign in first: open <a href="/studio/links" target="_blank">cardopoli.com/studio/links</a> once in this browser, then press Note again.</body>', { status: 403, headers: { 'content-type': 'text/html;charset=utf-8' } });
  let u; try { u = new URL(url.searchParams.get('u') || ''); } catch { return new Response('Bad address', { status: 400 }); }
  const host = u.hostname.replace(/^www\./, ''), key = host + u.pathname;
  if (!SITES.includes(host)) return new Response('Not one of the sites', { status: 400 });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const title = (url.searchParams.get('t') || '').slice(0, 200);
  return new Response(`<!doctype html><html lang="en-gb"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Note · ${esc(key)}</title><style>body{margin:0;padding:16px;font:14px/1.45 -apple-system,Helvetica,Arial,sans-serif;background:#fcfcfc;color:#111}p{margin:0 0 8px;color:#6b6b6b;font-size:12px;word-break:break-all}
textarea{width:100%;box-sizing:border-box;font:inherit;border:1px solid #ddd;border-radius:4px;padding:8px;min-height:150px}div{display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap}
button{font:inherit;font-size:13px;border:1px solid #ccc;background:#fff;border-radius:999px;padding:6px 12px;cursor:pointer}.save{background:#111;color:#fff;border-color:#111}#m{font-size:12px;color:#6b6b6b}</style>
<p>Note on <b>${esc(key)}</b></p><textarea id="t" placeholder="What should be done here?"></textarea>
<div><button class="save" id="s">Save</button><button id="c">Clear note</button><button id="x">Close</button><a href="/studio/tasks?site=${esc(host)}" target="_blank" rel="noopener">Tasks</a><span id="m" role="status"></span></div>
<script>const K=${JSON.stringify(key)},T=${JSON.stringify(title)},t=document.getElementById('t'),m=document.getElementById('m');
fetch('/studio/notes?p='+encodeURIComponent(K)).then(r=>r.json()).then(r=>{if(r.note)t.value=r.note.text});t.focus();
const save=v=>{m.textContent='Saving…';fetch('/studio/notes',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({p:K,title:T,text:v})}).then(r=>r.json()).then(r=>{m.textContent=r.ok?(v?'Saved ✓':'Cleared ✓'):'Not saved: '+r.error;if(r.ok&&window.opener)try{window.opener.postMessage({cpNote:K,has:!!v},'*')}catch(e){}})};
document.getElementById('s').onclick=()=>save(t.value.trim());document.getElementById('c').onclick=()=>{t.value='';save('')};document.getElementById('x').onclick=()=>window.close();
t.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey))save(t.value.trim())});</script></html>`, { headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store' } });
}
