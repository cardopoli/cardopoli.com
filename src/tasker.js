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
  return Object.entries(d.notes).filter(([key,v])=>key.startsWith(host+'/')&&v&&typeof v.text==='string'&&v.text.trim()).map(([key,v])=>({key,title:String(v.title||key),text:v.text,updated:String(v.updated||'')})).sort((a,b)=>a.key.localeCompare(b.key));
}
export function markdown(host,tasks){
  const plain=s=>esc(s).replace(/[\r\n]+/g,' ').replace(/[\x60\\[\]*_]/g,c=>'\\'+c);
  return ['# '+host+' - open page notes','','Generated from site-notes.json. Review and approval required.','',...tasks.map(t=>'- [ ] '+plain(t.title)+' | '+plain(t.key)+' | '+plain(t.updated)),...(tasks.length?[]:['No open page notes.']),''].join('\n');
}
export async function syncTasks(env,host){
  const tasks=await readTasks(env,host);
  const r=await fetch('https://content.dropboxapi.com/2/files/upload',{method:'POST',headers:{authorization:'Bearer '+await accessToken(env),'content-type':'application/octet-stream','dropbox-api-arg':arg({path:folder(host)+'page-notes-TODO.md',mode:'overwrite',mute:true})},body:markdown(host,tasks)});
  if(!r.ok)throw new Error('Task index write failed ('+r.status+')');
  return tasks;
}
export async function taskPage(request,env,url){
  if(!(await isOwner(request,env)))return new Response('Not found',{status:404});
  const host=url.searchParams.get('site')||'cardopoli.com';
  if(!valid(host))return new Response('Unknown website',{status:400});
  if(request.method!=='GET')return new Response('Read only',{status:405});
  let tasks,error='';
  try{tasks=await readTasks(env,host);}catch{tasks=[];error='Could not read notes. Refresh to retry.';}
  const rows=tasks.map(t=>'<article><h2><a href="'+esc('https://'+t.key)+'">'+esc(t.title)+'</a></h2><small>'+esc(t.updated)+'</small><p>'+esc(t.text)+'</p><small>Awaiting review / approval</small></article>').join('');
  return new Response('<!doctype html><html lang="en-gb"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Tasks - '+esc(host)+'</title><style>body{font:14px/1.5 system-ui,sans-serif;max-width:700px;margin:32px auto;padding:0 18px;color:#111;background:#fcfcfc}h1{font-size:22px}h2{font-size:15px;margin-bottom:3px}a{color:inherit}article{border-top:1px solid #ddd;padding:12px 0}p{white-space:pre-wrap;overflow-wrap:anywhere}small{color:#666}nav{display:flex;gap:12px;flex-wrap:wrap}</style><nav><a href="https://'+host+'/">Website</a><a href="">Refresh</a></nav><h1>Tasks - '+esc(host)+'</h1><p>'+esc(error||tasks.length+' open page notes. Changes require your approval.')+'</p>'+rows+'</html>',{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer'}});
}
export async function dailyTasks(env){
  const sections=[],failures=[];
  for(const host of Object.keys(sites)){try{const tasks=await syncTasks(env,host);if(tasks.length)sections.push({host,tasks});}catch{failures.push(host);}}
  if(!sections.length&&!failures.length)return;
  if(!env.EMAIL||!env.ALERT_TO)throw new Error('Task digest email binding or recipient missing');
  const count=sections.reduce((n,s)=>n+s.tasks.length,0);
  const text=['Website maintenance - '+count+' open page notes','',...sections.flatMap(s=>[s.host+' ('+s.tasks.length+')','https://cardopoli.com/studio/tasks?site='+s.host,...s.tasks.map(t=>' - '+t.title+' | https://'+t.key),'']),...(failures.length?['Could not synchronise: '+failures.join(', ')]:[]),'Ask your assistant to check notes and propose changes. No website edits have been made.'].join('\n');
  await env.EMAIL.send({from:{email:env.ALERT_FROM||'info@cardopoli.com',name:'Website Tasker'},to:[env.ALERT_TO],subject:'Website tasks - '+count+' open'+(failures.length?' (sync warning)':''),text});
}
