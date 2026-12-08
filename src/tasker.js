// Shared Hugo Dropbox Tasker pilot. JSON notes remain authoritative.
import { isOwner } from './owner.js';
import { accessToken } from './inbox.js';
export const sites=Object.freeze({'cardopoli.com':'Cardopoli.com','enricopolicardo.com':'enricopolicardo.com','thiswastomorrow.co.uk':'thiswastomorrow.co.uk'});
const valid=h=>Object.hasOwn(sites,h);
const folder=h=>'/03_PROJECTS/ZZ_Websites/'+sites[h]+'/Back end/';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arg=o=>JSON.stringify(o).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
export async function readTasks(env,host){
  if(!valid(host))throw new Error('Unknown site');
  const r=await fetch('https://content.dropboxapi.com/2/files/download',{method:'POST',headers:{authorization:'Bearer '+await accessToken(env),'dropbox-api-arg':arg({path:folder(host)+'site-notes.json'})}});
  if(r.status===409){const e=await r.json();if(e.error?.['.tag']==='path'&&e.error.path?.['.tag']==='not_found')return [];throw new Error('Notes unavailable');}
  if(!r.ok)throw new Error('Notes unavailable ('+r.status+')');
  const d=await r.json();
  if(!d.notes||typeof d.notes!=='object'||Array.isArray(d.notes))throw new Error('Invalid notes file');
  return Object.entries(d.notes).filter(([key,v])=>key.startsWith(host+'/')&&v&&typeof v.text==='string'&&v.text.trim()).map(([key,v])=>({key,title:String(v.title||key),text:v.text,updated:String(v.updated||''),submitted:v.submitted||null})).sort((a,b)=>a.key.localeCompare(b.key));
}
export function markdown(host,tasks){
  const plain=s=>esc(s).replace(/[\r\n]+/g,' ').replace(/[\x60\\[\]*_]/g,c=>'\\'+c);
  return ['# '+host+' - open page notes','','Generated from site-notes.json. Review and approval required.','',...tasks.map(t=>'- [ ] '+(t.submitted?.updated===t.updated?'[Prepared for review] ':'[Draft] ')+plain(t.title)+' | '+plain(t.key)+' | '+plain(t.updated)),...(tasks.length?[]:['No open page notes.']),''].join('\n');
}
export async function syncTasks(env,host){
  const tasks=await readTasks(env,host);
  const r=await fetch('https://content.dropboxapi.com/2/files/upload',{method:'POST',headers:{authorization:'Bearer '+await accessToken(env),'content-type':'application/octet-stream','dropbox-api-arg':arg({path:folder(host)+'page-notes-TODO.md',mode:'overwrite',mute:true})},body:markdown(host,tasks)});
  if(!r.ok)throw new Error('Task index write failed ('+r.status+')');
  return tasks;
}

const headers={'content-type':'text/html;charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer'};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,'content-type':'application/json'}});
export async function taskPage(request,env,url){
  if(!(await isOwner(request,env)))return new Response('Not found',{status:404});
  const host=url.searchParams.get('site')||'cardopoli.com';
  if(!valid(host))return new Response('Unknown website',{status:400});
  if(request.method==='POST'){
    if(request.headers.get('origin')!==url.origin)return json({error:'Invalid origin'},403);
    const b=await request.json().catch(()=>null);
    if(!b||!Array.isArray(b.items)||!b.items.length||b.items.length>100)return json({error:'Select tasks first'},400);
    const path=folder(host)+'site-notes.json',token=await accessToken(env);
    const r=await fetch('https://content.dropboxapi.com/2/files/download',{method:'POST',headers:{authorization:'Bearer '+token,'dropbox-api-arg':arg({path})}});
    if(!r.ok)return json({error:'Could not read notes'},502);
    const rev=JSON.parse(r.headers.get('dropbox-api-result')||'{}').rev;
    if(!rev)return json({error:'Missing revision; no changes made'},409);
    const data=await r.json();
    const unique=new Set();
    for(const item of b.items){
      if(!item||typeof item.key!=='string'||!item.key.startsWith(host+'/')||unique.has(item.key))return json({error:'Invalid selection'},400);
      unique.add(item.key);
      const n=data.notes?.[item.key];
      if(!n||n.updated!==item.updated)return json({error:'A note changed. Refresh and review again.'},409);
    }
    const batch=crypto.randomUUID(),at=new Date().toISOString();
    for(const item of b.items)data.notes[item.key].submitted={batch,at,updated:item.updated};
    const save=await fetch('https://content.dropboxapi.com/2/files/upload',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/octet-stream','dropbox-api-arg':arg({path,mode:{'.tag':'update',update:rev},mute:true})},body:JSON.stringify(data,null,1)});
    if(!save.ok)return json({error:'Could not register batch. Refresh and retry.'},409);
    let synced=true;try{await syncTasks(env,host);}catch{synced=false;}
    const prompt='Review submitted website tasks for '+host+'. Batch '+batch+'. Read cardopoli/hugo-site-kit START-HERE.md and the site Tasker documentation. Read the current private Dropbox site-notes.json; select only notes with this batch and matching updated timestamps. Check current main and outstanding conflicts. Present a grouped implementation plan and wait for explicit approval. Never treat submission as approval. Do not clear any note until its exact revision is verified and completion logged.';
    return json({ok:true,batch,prompt,synced});
  }
  if(request.method!=='GET')return new Response('Read only',{status:405});
  let tasks,error='';
  try{tasks=await readTasks(env,host);}catch{tasks=[];error='Could not read notes. Refresh to retry.';}
  const rows=tasks.map(t=>'<article><label><input type="checkbox" data-key="'+esc(t.key)+'" data-updated="'+esc(t.updated)+'"> Select</label><h2><a href="'+esc('https://'+t.key)+'">'+esc(t.title)+'</a></h2><small>'+esc(t.updated)+'</small><p>'+esc(t.text)+'</p><small>'+(t.submitted?.updated===t.updated?'Prepared for review - batch '+esc(t.submitted.batch)+'; awaiting review':'Draft - not prepared')+'</small></article>').join('');
  const html='<!doctype html><html lang="en-gb"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Tasks - '+esc(host)+'</title><style>body{font:14px/1.5 system-ui,sans-serif;max-width:700px;margin:32px auto;padding:0 18px;color:#111;background:#fcfcfc}h1{font-size:22px}h2{font-size:15px;margin-bottom:3px}a{color:inherit}article{border-top:1px solid #ddd;padding:12px 0}p{white-space:pre-wrap;overflow-wrap:anywhere}small{color:#666}nav{display:flex;gap:12px;flex-wrap:wrap}button{font:inherit;padding:8px 12px;margin:4px;border:1px solid #bbb;border-radius:5px;background:white;cursor:pointer}button:disabled{opacity:.5}textarea{width:100%;box-sizing:border-box;min-height:130px}</style><nav><a href="https://'+host+'/">Website</a><a href="">Refresh</a></nav><h1>Tasks - '+esc(host)+'</h1><p>'+esc(error||tasks.length+' open page notes. Preparing a batch does not contact an AI or approve changes.')+'</p><button id="all">Select all</button><button id="submit">Prepare AI batch</button><p id="status" role="status"></p><section id="handover" hidden><label for="prompt">AI handover</label><textarea id="prompt" readonly></textarea><button id="copy">Copy handover</button><a href="https://chatgpt.com/" target="_blank" rel="noopener">Open ChatGPT</a><p>Paste the handover into your assistant. It has not been sent automatically.</p></section>'+rows+'<script>const q=s=>document.querySelector(s),boxes=()=>Array.from(document.querySelectorAll("input[type=checkbox]"));q("#all").onclick=()=>{const v=boxes().some(b=>!b.checked);boxes().forEach(b=>b.checked=v)};q("#submit").onclick=async()=>{const items=boxes().filter(b=>b.checked).map(b=>({key:b.dataset.key,updated:b.dataset.updated}));if(!items.length){q("#status").textContent="Select tasks first.";return;}q("#submit").disabled=true;try{const r=await fetch(location.href,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({items})}),d=await r.json();if(!r.ok)throw Error(d.error);q("#prompt").value=d.prompt;q("#handover").hidden=false;q("#status").textContent="Batch prepared. Copy the handover to your assistant."+(d.synced?"":" Markdown sync needs retry.");boxes().filter(b=>b.checked).forEach(b=>{b.closest("article").querySelector("small:last-child").textContent="Prepared for review - batch "+d.batch+"; awaiting review";b.checked=false;});}catch(e){q("#status").textContent=e.message;}finally{q("#submit").disabled=false;}};q("#copy").onclick=async()=>{try{await navigator.clipboard.writeText(q("#prompt").value);q("#status").textContent="Handover copied.";}catch{q("#prompt").select();q("#status").textContent="Copy the selected text manually.";}};</script></html>';
  return new Response(html,{headers});
}
