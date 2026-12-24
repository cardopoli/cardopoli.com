// Contact sheet (6 Dec 2026): /studio/sheet - Enrico only (owner cookie), never clients or visitors.
// Every job in Dropbox /00_Images/00_Photos/COMMISSIONS/<year>/<job>, newest year first, with a sample of frames
// (thumbnails come straight from Dropbox through this worker - nothing is shared or made public).
// For each job Enrico picks: New post / Add frames (to the post already on the site) / Skip, and can click frames to
// mark them. "Save picks" writes his choices to Dropbox (PICKS below) so the next session can build the posts.

import { isOwner } from './owner.js';
import { dbx, list, page, esc } from './studio.js';
import { accessToken } from './inbox.js';
import { syncTasks,read,write } from './tasker.js';
import { projectPayload,validProjectId } from './project-picks.mjs';

const ROOT = '/00_Images/00_Photos/COMMISSIONS';
const PICKS = '/03_PROJECTS/ZZ_Websites/Cardopoli.com/Back end/portfolio-picks.json';   // website folder, not the photo folders (those get shared with clients)
const IMG = /\.(jpe?g|png|gif|webp|tiff?)$/i;
const SAMPLE = 50;
const PORTFOLIO = '/03_PROJECTS/ZZ_Websites/Cardopoli.com/Photos/Portfolio';   // the folder the build reads Portfolio/<name> from
const APPLY_MAX = 25 * 1024 * 1024;

// jobs already on cardopoli.com (folder name -> post), so the sheet can say "on the site"
const ON_SITE = [
  [/henry hudson/i, 'hendry-hudson-avant-arte'], [/elliot_dodd/i, 'eliot-dodd-avant-arte'], [/^unit( insta| interiors)?$/i, 'unit-london'],
  [/^ebe$/i, 'ebe-oke'], [/doe paoro/i, 'doe-paoro'], [/^fiorious$/i, 'fiorious'], [/pure reason/i, 'pure-reason-revolution'],
  [/minor fig|minof fig/i, 'minor-figures'], [/^lauwd$/i, 'lauwd'], [/^afterlife$/i, 'afterlife-anyma-life-and-death'],
  [/^bla$|blackhorse/i, 'blackhorse-lane-ateliers'], [/leonardo ulian/i, 'leonardo-ulian'], [/cork midsummer/i, 'cork-midsummer-festival-2026'],
  [/mcwilliams for b31/i, 'mcwilliams'], [/^borut/i, 'scuola-furano-tribute-ep-cover'], [/call super/i, 'fabric-records'], [/kimi/i, 'kimi-faux-naif'],
];
// shoots that look private or not portfolio material: listed apart, collapsed (Enrico decides)
const PRIVATE = /maya|rosamond|sunflower|wellbeing|eagles|airbnb|bookings models|e-com tests|export for video|^matt$|^ben$|^noah$|^max_|^javier$|^chloe_|greeners/i;

const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const safe = p => typeof p === 'string' && p.startsWith('/') && p.length <= 2000 && !/[\x00-\x1f\\]/.test(p) && !p.split('/').slice(1).some(s => !s || s === '.' || s === '..');
const asciiArg = o => JSON.stringify(o).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

// every job folder COMMISSIONS/<year>/<job>, newest year first (also used by the Clients page's Past clients)
export const COMMISSIONS = ROOT;
export async function commissionJobs(env) {
  const years = ((await list(env, ROOT, false)) || []).filter(e => e['.tag'] === 'folder' && /^\d{4}$/.test(e.name)).map(e => e.name).sort().reverse();
  const lists = await Promise.all(years.map(y => list(env, ROOT + '/' + y, false)));
  const jobs = [];
  years.forEach((y, i) => { for (const e of lists[i] || []) if (e['.tag'] === 'folder')
    jobs.push({ year: y, name: e.name, path: e.path_display, site: (ON_SITE.find(([re]) => re.test(e.name)) || [])[1] || '', priv: PRIVATE.test(e.name) }); });
  return jobs;
}

export async function sheet(request, env, url) {
  if (!(await isOwner(request, env))) return new Response('Not found', { status: 404 });
  const d = url.searchParams.get('do');

  // Apply (24 Dec 2026): copy an approved task's photos into the site's Photos/Portfolio folder, named
  // <post>-<task tag>-NN-<original>.jpg. Originals are never touched. Re-running finds the copies already made.
  // Very large files are refused (shrink them first): the build has to process every photo it uses.
  if(d==='apply-copy'){
    if(request.method!=='POST'||request.headers.get('origin')!==url.origin)return json({error:'Invalid request origin or method'},403);
    let b;try{b=await request.json();}catch{return json({error:'Bad request'},400);}
    const site=String(b.site||''),tag=String(b.tag||''),frames=Array.isArray(b.frames)?b.frames:[];
    if(!/^[a-z0-9][a-z0-9-]{0,80}$/.test(site)||!/^[a-f0-9]{6,12}$/.test(tag))return json({error:'Bad post or task'},400);
    if(!frames.length||frames.length>100||frames.some(f=>!safe(f)||!/\.(jpe?g|png|gif|webp)$/i.test(f)))return json({error:'Only JPEG, PNG, GIF or WebP photos (no TIFF)'},400);
    const metas=await Promise.all(frames.map(async f=>{const r=await dbx(env,'files/get_metadata',{path:f});return r.ok?r.json():null;}));
    const missing=frames.filter((f,i)=>!metas[i]||metas[i]['.tag']!=='file');
    if(missing.length)return json({error:'Not found in Dropbox',missing},400);
    const tooBig=frames.filter((f,i)=>metas[i].size>APPLY_MAX);
    if(tooBig.length)return json({error:'Too large to add as they are (over 25 MB): shrink them first',tooBig},400);
    const files=[];
    for(let i=0;i<frames.length;i++){
      const base=frames[i].split('/').pop().replace(/[^A-Za-z0-9._-]+/g,'-').replace(/-+/g,'-');
      const name=site+'-'+tag+'-'+String(i+1).padStart(2,'0')+'-'+base,to=PORTFOLIO+'/'+name;
      const r=await dbx(env,'files/copy_v2',{from_path:frames[i],to_path:to,autorename:false});
      if(!r.ok){
        const have=await dbx(env,'files/get_metadata',{path:to});const h=have.ok?await have.json():null;
        if(!h||h.size!==metas[i].size)return json({error:'Dropbox would not copy '+frames[i].split('/').pop(),done:files},502);
      }
      files.push(name);
    }
    return json({ok:true,files});
  }

  const projectFile='/03_PROJECTS/ZZ_Websites/Cardopoli.com/Back end/project-picks.json';
  if(d==='projects'){
    if(request.method!=='GET')return json({error:'Read only'},405);
    try{const r=await read(env,projectFile,{projects:{}});return json({projects:r.data.projects});}catch(e){return json({error:e.message},502);}
  }
  if(d==='submit-project'){
    if(request.method!=='POST'||request.headers.get('origin')!==url.origin)return json({error:'Invalid request origin or method'},403);
    try{
      const b=await request.json();if(!validProjectId(b.id))throw Error('Invalid project ID');
      const payload=projectPayload(b);
      if(b.choice==='new'&&!b.metadata)throw Error('Post classification required');
      const r=await read(env,projectFile,{projects:{}});
      if(!r.data.projects||typeof r.data.projects!=='object'||Array.isArray(r.data.projects))throw Error('Invalid project picks');
      const existing=r.data.projects[b.id];
      if(existing&&JSON.stringify(projectPayload(existing))!==JSON.stringify(payload))return json({code:'project_id_conflict',error:'This project was already submitted. Your current selection is safe; submit it as a new request.'},409);
      if(!existing){r.data.projects[b.id]=payload;await write(env,projectFile,r.data,r.rev);}
      try{const tasks=await syncTasks(env,'cardopoli.com');const t=tasks.find(t=>t.key==='project:'+b.id);if(!t)throw Error('Project was saved but no task was returned');return json({ok:true,taskId:t.id,status:t.status});}
      catch(e){return json({error:'Selection saved. Tasker sync failed: '+e.message+'. Retry with the same project.'},502);}
    }catch(e){return json({error:e.message},409);}
  }
  if(!d&&!url.searchParams.has('legacy')){
    return page('New post from Contact Sheet', '<div id="project-builder"><h1>New post from Contact Sheet</h1><p><a href="/admin/editor/" target="_blank" rel="noopener">Open Editor without transferring selections</a></p><p>Arrange files, then compose in Editor or submit a separate request for Tasker approval. Neither action publishes your selection.</p><p><a href="/studio/sheet?legacy=1">Previous Contact Sheet and saved selections</a> · <a href="/manage/tasker/">Tasker</a></p><div id="project-app"></div></div><script src="/admin/manage/settings.js"></script><script type="module" src="/js/project-builder.js?v=11"></script>', '<link rel="stylesheet" href="/css/project-builder.css?v=6">');
  }
  // a sample of frames from one job
  if (d === 'job') {
    const p = url.searchParams.get('p');
    if (!safe(p)) return json({ error: 'bad path' }, 400);
    const all = (await list(env, p, true) || []).filter(e => e['.tag'] === 'file' && IMG.test(e.name) && !/_hu_|thumb/i.test(e.name))
      .sort((a, b) => a.path_display.localeCompare(b.path_display));
    const rawOffset = Number(url.searchParams.get('offset') || 0);
    if (!Number.isSafeInteger(rawOffset) || rawOffset < 0) return json({error:'Invalid offset'},400);
    const pick = all.slice(rawOffset, rawOffset + SAMPLE);
    return json({total:all.length, next:rawOffset+pick.length<all.length?rawOffset+pick.length:null, frames:pick.map(e=>({path:e.path_display,name:e.name}))});
  }
  // one thumbnail
  if (d === 't') {
    const p = url.searchParams.get('p');
    if (!safe(p)) return new Response('', { status: 400 });
    const r = await fetch('https://content.dropboxapi.com/2/files/get_thumbnail_v2', { method: 'POST', headers: {
      authorization: 'Bearer ' + await accessToken(env),
      'dropbox-api-arg': asciiArg({ resource: { '.tag': 'path', path: p }, format: 'jpeg', size: url.searchParams.get('s') === 'big' ? 'w2048h1536' : 'w480h320', mode: 'fitone_bestfit' }) } });
    if (!r.ok) return new Response('', { status: 404 });
    return new Response(r.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400' } });
  }
  // save the picks to Dropbox
  if (d === 'save' && request.method === 'POST') {
    if(request.headers.get('origin')!==url.origin)return json({error:'Invalid origin'},403);
    const body = await request.text();
    try { JSON.parse(body); } catch { return json({ error: 'not JSON' }, 400); }
    const r = await fetch('https://content.dropboxapi.com/2/files/upload', { method: 'POST', headers: {
      authorization: 'Bearer ' + await accessToken(env), 'content-type': 'application/octet-stream',
      'dropbox-api-arg': asciiArg({ path: PICKS, mode: 'overwrite', mute: true }) }, body });
    if(!r.ok)return json({error:'Dropbox said '+r.status},502);
    let taskSync=true;try{await syncTasks(env,'cardopoli.com')}catch{taskSync=false;}
    return json({ok:true,saved:PICKS,taskSync});
  }

  // ---- the page: every year, every job
  const jobs = await commissionJobs(env);
  let saved = {};
  try {
    const r = await fetch('https://content.dropboxapi.com/2/files/download', { method: 'POST', headers: {
      authorization: 'Bearer ' + await accessToken(env), 'dropbox-api-arg': asciiArg({ path: PICKS }) } });
    if (r.ok) saved = await r.json();
  } catch {}
  const card = j => `<section class="sh-job" data-path="${esc(j.path)}" data-site="${esc(j.site)}">
    <h2><span>${esc(j.name)} <small>${esc(j.year)}</small></span>${j.site ? `<a class="sh-on" href="/work/${esc(j.site)}/" target="_blank" rel="noopener">On the site ↗</a>` : '<span class="sh-new">Not on the site</span>'}</h2>
    <ul class="sh-frames"><li class="sh-wait">Loading frames…</li></ul>
    <p class="sh-acts"><button data-v="new">New post</button>${j.site ? '<button data-v="add">Add frames</button>' : ''}<button data-v="skip">Skip</button><span class="sh-n"></span></p></section>`;
  const body = `<div class="st-head"><p class="st-crumb"><a href="/admin/manage/">Posts</a> / Contact Sheet</p><h1>Contact Sheet</h1><p><a href="/admin/editor/" target="_blank" rel="noopener">Open Editor separately</a> · <a href="/admin/dropbox-media/">Media Library</a></p><p class="st-meta">Browse any Dropbox folder below, or use the existing commissions overview (${jobs.length} folders). ${SAMPLE} photographs per folder page, in filename order. Load more to see the rest.
  Choose New post, Add frames or Skip; click frames to mark the ones you want. Then <b>Save picks</b> (it goes to Dropbox, ${esc(PICKS.split('/').pop())}). Only you can see this page.</p></div>
  <p class="sh-top"><button id="sh-save" class="sh-primary">Save picks</button><span id="sh-msg"></span> <a href="/manage/tasker/">Tasker</a>
  <label><input type="checkbox" id="sh-hide"> Hide jobs already decided</label></p>
  <section id="sh-browser" aria-label="All Dropbox" style="margin:20px 0 35px">
  <h2>All Dropbox</h2><p>Open a folder, mark individual photographs, choose a Tasker action and save picks. The commissions overview remains below.</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap"><button id="sh-root" type="button">Dropbox root</button><button id="sh-up" type="button">Up</button><input id="sh-search" type="search" placeholder="Search Dropbox" aria-label="Search Dropbox"><button id="sh-search-go" type="button">Search</button><button id="sh-browse-folder" type="button">Show folder</button></div>
  <p id="sh-crumb" style="overflow-wrap:anywhere"></p><p id="sh-browse-msg" role="status"></p><div id="sh-folders" style="display:flex;gap:8px;flex-wrap:wrap"></div><div id="sh-current-job"></div><button id="sh-more" type="button" hidden>Load more</button></section>
  <h2>Commissions overview</h2>
  ${jobs.filter(j => !j.priv).map(card).join('')}
  <details class="sh-priv"><summary>Possibly private or not portfolio material (${jobs.filter(j => j.priv).length})</summary>${jobs.filter(j => j.priv).map(card).join('')}</details>`;
  const head = `<style>
.st-wrap{max-width:1500px}.sh-top{position:sticky;top:0;z-index:20;display:flex;gap:16px;align-items:center;flex-wrap:wrap;background:var(--cp-paper);padding:10px 0;margin:-20px 0 20px;border-bottom:1px solid #eee}
.sh-top label{margin-left:auto;font-size:13px;color:var(--cp-dim)}
.sh-job{margin:0 0 40px;padding-top:14px;border-top:1px solid #eee}.sh-job h2{display:flex;justify-content:space-between;gap:12px;font:500 14px/1.3 var(--cp-font);margin:0 0 10px}
.sh-job h2 small{color:var(--cp-dim);font-weight:400;margin-left:6px}.sh-on,.sh-new{font-size:12px;color:var(--cp-dim);font-weight:400}.sh-on:hover{color:var(--cp-ink)}
.sh-frames{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px}
.sh-frames li{aspect-ratio:1;background:var(--cp-soft);border-radius:3px;overflow:hidden;position:relative}.sh-frames li.sh-wait{aspect-ratio:auto;background:none;color:var(--cp-dim);font-size:13px;grid-column:1/-1;padding:8px 0}.sh-wait button{margin-top:6px;padding:6px 12px;cursor:pointer}
.sh-frames img{width:100%;height:100%;object-fit:cover;display:block;cursor:pointer}.sh-frames li.on{outline:3px solid #111;outline-offset:-3px}
.sh-frames li.on::after{content:"✓";position:absolute;top:4px;right:6px;color:#fff;background:#111;border-radius:50%;width:20px;height:20px;font-size:12px;display:grid;place-items:center}
.sh-acts{display:flex;gap:8px;align-items:center;margin:10px 0 0}.sh-acts button,.sh-top button{font:inherit;font-size:13px;padding:7px 14px;border-radius:999px;border:1px solid #ccc;background:#fff;cursor:pointer}
.sh-acts button.sel{background:#111;color:#fff;border-color:#111}.sh-primary{background:#111!important;color:#fff;border-color:#111!important}.sh-n{font-size:12px;color:var(--cp-dim)}
.sh-priv{margin:40px 0}.sh-priv summary{cursor:pointer;color:var(--cp-dim);margin:0 0 20px}
body.sh-hide .sh-job.done{display:none}
</style>`;
  const script = `<script>(()=>{const S=${JSON.stringify(saved).replace(/</g, '\\u003c')};const P=S.jobs||{};const enc=encodeURIComponent;
const msg=t=>document.getElementById('sh-msg').textContent=t;
const mark=sec=>{const j=P[sec.dataset.path]||{};sec.querySelectorAll('.sh-acts button').forEach(b=>b.classList.toggle('sel',b.dataset.v===j.choice));sec.classList.toggle('done',!!j.choice);
  const n=(j.frames||[]).length;sec.querySelector('.sh-n').textContent=n?n+' frame'+(n>1?'s':'')+' marked':''};
const load=async(sec,offset=0)=>{
  if(sec.dataset.loading==='1')return;
  sec.dataset.loading='1';
  const ul=sec.querySelector('.sh-frames');
  const old=ul.querySelector('.sh-wait');if(old)old.remove();
  const wait=document.createElement('li');wait.className='sh-wait';wait.textContent='Loading photographs…';ul.append(wait);
  try{
    const res=await fetch('/studio/sheet?do=job&p='+enc(sec.dataset.path)+'&offset='+offset,{cache:'no-store'});
    const r=await res.json();if(!res.ok||!Array.isArray(r.frames))throw Error(r.error||'Could not load folder');
    wait.remove();if(offset===0)ul.replaceChildren();
    const j=P[sec.dataset.path]||{},seen=new Set([...ul.querySelectorAll('li[data-p]')].map(x=>x.dataset.p));
    for(const f of r.frames){if(seen.has(f.path))continue;const li=document.createElement('li');li.dataset.p=f.path;li.classList.toggle('on',(j.frames||[]).includes(f.path));const img=document.createElement('img');img.loading='lazy';img.alt=f.name;img.title=f.name+' - click to mark';img.src='?do=t&p='+enc(f.path);li.append(img);ul.append(li);seen.add(f.path);}
    const end=document.createElement('li');end.className='sh-wait';
    const count=document.createElement('span');count.textContent=seen.size+' / '+r.total+' photographs';end.append(count);
    if(r.next!==null){const more=document.createElement('button');more.type='button';more.textContent='Load next 50';more.onclick=()=>load(sec,r.next);end.append(document.createElement('br'),more);}
    ul.append(end);
  }catch(e){wait.replaceChildren(document.createTextNode(e.message+' '));const retry=document.createElement('button');retry.type='button';retry.textContent='Retry';retry.onclick=()=>load(sec,offset);wait.append(retry);}
  finally{delete sec.dataset.loading;}
};
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);load(e.target)}}),{rootMargin:'600px'});
document.querySelectorAll('.sh-job').forEach(s=>{mark(s);io.observe(s)});
document.addEventListener('click',e=>{const b=e.target.closest('.sh-acts button');if(b){const s=b.closest('.sh-job'),j=P[s.dataset.path]=P[s.dataset.path]||{};j.choice=j.choice===b.dataset.v?'':b.dataset.v;j.site=s.dataset.site||undefined;document.querySelectorAll('.sh-job').forEach(other=>{if(other.dataset.path===s.dataset.path){mark(other);other.querySelectorAll('li[data-p]').forEach(li=>li.classList.toggle('on',(j.frames||[]).includes(li.dataset.p)));}});msg('Not saved yet');return}
  const li=e.target.closest('.sh-frames li[data-p]');if(li){const s=li.closest('.sh-job'),j=P[s.dataset.path]=P[s.dataset.path]||{};j.frames=j.frames||[];const p=li.dataset.p,i=j.frames.indexOf(p);
    if(i<0)j.frames.push(p);else j.frames.splice(i,1);li.classList.toggle('on',i<0);if(!j.choice&&j.frames.length)j.choice=s.dataset.site?'add':'new';document.querySelectorAll('.sh-job').forEach(other=>{if(other.dataset.path===s.dataset.path){mark(other);other.querySelectorAll('li[data-p]').forEach(li=>li.classList.toggle('on',(j.frames||[]).includes(li.dataset.p)));}});msg('Not saved yet')}});
document.addEventListener('dblclick',e=>{const li=e.target.closest('.sh-frames li[data-p]');if(li)window.open('?do=t&s=big&p='+enc(li.dataset.p),'_blank')});
document.getElementById('sh-hide').onchange=e=>document.body.classList.toggle('sh-hide',e.target.checked);
document.getElementById('sh-save').onclick=async()=>{msg('Saving…');const r=await (await fetch('/studio/sheet?do=save',{method:'POST',body:JSON.stringify({saved:new Date().toISOString(),jobs:P},null,1)})).json();msg(r.ok?(r.taskSync?'Saved to Dropbox / Tasker':'Saved to Dropbox; Tasker sync needed'):'Not saved: '+r.error)};
addEventListener('beforeunload',e=>{if(document.getElementById('sh-msg').textContent==='Not saved yet'){e.preventDefault();e.returnValue=''}});

const el=id=>document.getElementById(id), bmsg=t=>el('sh-browse-msg').textContent=t;
const api='/admin/dropbox-picker-api';
let current='',query='',cursor=null,rows=[],generation=0;
const parent=p=>p.slice(0,p.lastIndexOf('/'));
function make(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function btn(text,fn){const b=make('button',text);b.type='button';b.onclick=fn;return b;}
function renderBrowser(){
  const folders=el('sh-folders'), jobs=el('sh-current-job');folders.replaceChildren();jobs.replaceChildren();
  el('sh-crumb').textContent='Dropbox'+current+(query?' / Search: '+query:'');
  el('sh-up').disabled=!current;el('sh-more').hidden=!cursor;el('sh-more').textContent='Load next 50 entries';
  const groups=new Map();
  for(const e of rows){
    if(e.folder){folders.append(btn(e.name,()=>browse(e.path)));continue;}
    if(!e.image||!/\\.(jpe?g|png|gif|webp|avif)$/i.test(e.name))continue;
    const key=parent(e.path);if(!key)continue;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(e);
  }
  // Root files are intentionally not a portfolio job; open their Dropbox folder first.
  if(current&&!query&&!groups.has(current))groups.set(current,[]);
  for(const [key,images] of groups){
    const sec=make('section');sec.className='sh-job';sec.dataset.path=key;
    const existing=[...document.querySelectorAll('.sh-job')].find(s=>s.dataset.path===key&&s.dataset.site);
    sec.dataset.site=P[key]?.site||existing?.dataset.site||'';
    sec.append(make('h2',key));
    const ul=make('ul');ul.className='sh-frames';
    for(const e of images){const li=make('li');li.dataset.p=e.path;li.classList.toggle('on',(P[key]?.frames||[]).includes(e.path));const img=make('img');img.loading='lazy';img.alt=e.name;img.title=e.name;img.src=api+'?'+new URLSearchParams({do:'thumb',p:e.path});li.append(img);ul.append(li);}
    sec.append(ul);
    const actions=make('p');actions.className='sh-acts';
    for(const [value,label] of [['new','New post'],...(sec.dataset.site?[['add','Add frames']]:[]),['skip','Skip']]){const b=make('button',label);b.type='button';b.dataset.v=value;actions.append(b);}
    const n=make('span');n.className='sh-n';actions.append(n);sec.append(actions);jobs.append(sec);mark(sec);
  }
}
async function browse(p='',q='',append=false){
  const n=++generation;if(!append){current=p;query=q;cursor=null;rows=[];}
  bmsg(query?'Searching Dropbox…':'Loading Dropbox…');
  try{const params=new URLSearchParams({do:query?'search':'list',p:current});if(query)params.set('q',query);if(append&&cursor)params.set('cursor',cursor);
    const res=await fetch(api+'?'+params,{credentials:'same-origin',cache:'no-store'});const data=await res.json();if(!res.ok)throw Error(data.error||'Dropbox request failed');if(n!==generation)return;
    const seen=new Set(rows.map(e=>e.path));for(const e of data.entries||[])if(!seen.has(e.path)){rows.push(e);seen.add(e.path);}cursor=data.cursor||null;renderBrowser();bmsg(rows.length+' files and folders loaded.');
  }catch(e){if(n===generation)bmsg(e.message);}
}
el('sh-root').onclick=()=>browse('');el('sh-up').onclick=()=>browse(parent(current));el('sh-browse-folder').onclick=()=>browse(current);
el('sh-search-go').onclick=()=>{const q=el('sh-search').value.trim();q?browse('',q):browse(current);};
el('sh-search').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el('sh-search-go').click();}};
el('sh-more').onclick=()=>browse(current,query,true);
browse('');
})();</script>`;
  return page('Contact Sheet', body + script, head);
}
