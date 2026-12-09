// Contact sheet (6 Dec 2026): /studio/sheet - Enrico only (owner cookie), never clients or visitors.
// Every job in Dropbox /00_Images/00_Photos/COMMISSIONS/<year>/<job>, newest year first, with a sample of frames
// (thumbnails come straight from Dropbox through this worker - nothing is shared or made public).
// For each job Enrico picks: New post / Add frames (to the post already on the site) / Skip, and can click frames to
// mark them. "Save picks" writes his choices to Dropbox (PICKS below) so the next session can build the posts.

import { isOwner } from './owner.js';
import { dbx, list, page, esc } from './studio.js';
import { accessToken } from './inbox.js';
import { syncTasks } from './tasker.js';

const ROOT = '/00_Images/00_Photos/COMMISSIONS';
const PICKS = '/03_PROJECTS/ZZ_Websites/Cardopoli.com/Back end/portfolio-picks.json';   // website folder, not the photo folders (those get shared with clients)
const IMG = /\.(jpe?g|png|gif|webp|tiff?)$/i;
const SAMPLE = 10;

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
const safe = p => typeof p === 'string' && p.startsWith(ROOT + '/') && !p.split('/').some(s => s === '..');
const asciiArg = o => JSON.stringify(o).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

export async function sheet(request, env, url) {
  if (!(await isOwner(request, env))) return new Response('Not found', { status: 404 });
  const d = url.searchParams.get('do');

  // a sample of frames from one job
  if (d === 'job') {
    const p = url.searchParams.get('p');
    if (!safe(p)) return json({ error: 'bad path' }, 400);
    const all = (await list(env, p, true) || []).filter(e => e['.tag'] === 'file' && IMG.test(e.name) && !/_hu_|thumb/i.test(e.name))
      .sort((a, b) => a.path_display.localeCompare(b.path_display));
    const step = Math.max(1, all.length / SAMPLE), pick = [];
    for (let i = 0; i < all.length && pick.length < SAMPLE; i += step) pick.push(all[Math.floor(i)]);
    return json({ total: all.length, frames: pick.map(e => ({ path: e.path_display, name: e.name })) });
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
  const years = ((await list(env, ROOT, false)) || []).filter(e => e['.tag'] === 'folder' && /^\d{4}$/.test(e.name)).map(e => e.name).sort().reverse();
  const jobs = [];
  for (const y of years) for (const e of (await list(env, ROOT + '/' + y, false)) || [])
    if (e['.tag'] === 'folder') jobs.push({ year: y, name: e.name, path: e.path_display, site: (ON_SITE.find(([re]) => re.test(e.name)) || [])[1] || '', priv: PRIVATE.test(e.name) });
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
  const body = `<div class="st-head"><p class="st-crumb"><a href="/admin/manage/">Posts</a> / Contact sheet</p><h1>Contact sheet</h1><p class="st-meta">Every job in Dropbox › COMMISSIONS, newest first, ${jobs.length} folders. Up to ${SAMPLE} frames each, spread across the folder.
  Choose New post, Add frames or Skip; click frames to mark the ones you want. Then <b>Save picks</b> (it goes to Dropbox, ${esc(PICKS.split('/').pop())}). Only you can see this page.</p></div>
  <p class="sh-top"><button id="sh-save" class="sh-primary">Save picks</button><span id="sh-msg"></span> <a href="/studio/tasks?site=cardopoli.com">Tasker</a>
  <label><input type="checkbox" id="sh-hide"> Hide jobs already decided</label></p>
  ${jobs.filter(j => !j.priv).map(card).join('')}
  <details class="sh-priv"><summary>Possibly private or not portfolio material (${jobs.filter(j => j.priv).length})</summary>${jobs.filter(j => j.priv).map(card).join('')}</details>`;
  const head = `<style>
.st-wrap{max-width:1500px}.sh-top{position:sticky;top:0;z-index:20;display:flex;gap:16px;align-items:center;flex-wrap:wrap;background:var(--cp-paper);padding:10px 0;margin:-20px 0 20px;border-bottom:1px solid #eee}
.sh-top label{margin-left:auto;font-size:13px;color:var(--cp-dim)}
.sh-job{margin:0 0 40px;padding-top:14px;border-top:1px solid #eee}.sh-job h2{display:flex;justify-content:space-between;gap:12px;font:500 14px/1.3 var(--cp-font);margin:0 0 10px}
.sh-job h2 small{color:var(--cp-dim);font-weight:400;margin-left:6px}.sh-on,.sh-new{font-size:12px;color:var(--cp-dim);font-weight:400}.sh-on:hover{color:var(--cp-ink)}
.sh-frames{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px}
.sh-frames li{aspect-ratio:1;background:var(--cp-soft);border-radius:3px;overflow:hidden;position:relative}.sh-frames li.sh-wait{aspect-ratio:auto;background:none;color:var(--cp-dim);font-size:13px}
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
const load=async sec=>{const ul=sec.querySelector('.sh-frames');const r=await (await fetch('?do=job&p='+enc(sec.dataset.path))).json();
  if(!r.frames||!r.frames.length){ul.innerHTML='<li class="sh-wait">No pictures in this folder.</li>';return}
  const j=P[sec.dataset.path]||{};ul.innerHTML=r.frames.map(f=>'<li data-p="'+f.path.replace(/"/g,'&quot;')+'"'+((j.frames||[]).includes(f.path)?' class="on"':'')+'><img loading="lazy" alt="" src="?do=t&p='+enc(f.path)+'" title="'+f.name.replace(/"/g,'&quot;')+' - click to mark, double-click to see it large"></li>').join('')
   +(r.total>r.frames.length?'<li class="sh-wait">+'+(r.total-r.frames.length)+' more in Dropbox</li>':'')};
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);load(e.target)}}),{rootMargin:'600px'});
document.querySelectorAll('.sh-job').forEach(s=>{mark(s);io.observe(s)});
document.addEventListener('click',e=>{const b=e.target.closest('.sh-acts button');if(b){const s=b.closest('.sh-job'),j=P[s.dataset.path]=P[s.dataset.path]||{};j.choice=j.choice===b.dataset.v?'':b.dataset.v;j.site=s.dataset.site||undefined;mark(s);msg('Not saved yet');return}
  const li=e.target.closest('.sh-frames li[data-p]');if(li){const s=li.closest('.sh-job'),j=P[s.dataset.path]=P[s.dataset.path]||{};j.frames=j.frames||[];const p=li.dataset.p,i=j.frames.indexOf(p);
    if(i<0)j.frames.push(p);else j.frames.splice(i,1);li.classList.toggle('on',i<0);if(!j.choice&&j.frames.length)j.choice=s.dataset.site?'add':'new';mark(s);msg('Not saved yet')}});
document.addEventListener('dblclick',e=>{const li=e.target.closest('.sh-frames li[data-p]');if(li)window.open('?do=t&s=big&p='+enc(li.dataset.p),'_blank')});
document.getElementById('sh-hide').onchange=e=>document.body.classList.toggle('sh-hide',e.target.checked);
document.getElementById('sh-save').onclick=async()=>{msg('Saving…');const r=await (await fetch('?do=save',{method:'POST',body:JSON.stringify({saved:new Date().toISOString(),jobs:P},null,1)})).json();msg(r.ok?(r.taskSync?'Saved to Dropbox / Tasker':'Saved to Dropbox; Tasker sync needed'):'Not saved: '+r.error)};
addEventListener('beforeunload',e=>{if(document.getElementById('sh-msg').textContent==='Not saved yet'){e.preventDefault();e.returnValue=''}});
})();</script>`;
  return page('Contact sheet', body + script, head);
}
