// Shared Hugo Dropbox Tasker pilot. JSON notes remain authoritative.
import { isOwner } from './owner.js';
import { accessToken } from './inbox.js';
export const sites=Object.freeze({'cardopoli.com':'Cardopoli.com','enricopolicardo.com':'enricopolicardo.com','thiswastomorrow.co.uk':'thiswastomorrow.co.uk'});
const valid=h=>Object.hasOwn(sites,h);
const folder=h=>'/03_PROJECTS/ZZ_Websites/'+sites[h]+'/Back end/';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arg=o=>JSON.stringify(o).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));

const ROOT='/00_Images/00_Photos/COMMISSIONS/';
const headers={'cache-control':'no-store','x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer'};
const json=(b,status=200)=>new Response(JSON.stringify(b),{status,headers:{...headers,'content-type':'application/json'}});
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const now=()=>new Date().toISOString();
const terminal=s=>['completed','excluded','withdrawn'].includes(s);
const blank=()=>({version:1,tasks:{},batches:{}});
const path=h=>folder(h)+'tasker-registry.json';
async function read(env,p,fallback){
  const r=await fetch('https://content.dropboxapi.com/2/files/download',{method:'POST',headers:{authorization:'Bearer '+await accessToken(env),'dropbox-api-arg':arg({path:p})}});
  if(r.status===409){const e=await r.json();if(e.error?.['.tag']==='path'&&e.error.path?.['.tag']==='not_found')return {data:fallback,rev:null};}
  if(!r.ok)throw Error('Dropbox read failed ('+r.status+')');
  const rev=JSON.parse(r.headers.get('dropbox-api-result')||'{}').rev,data=await r.json();
  if(!rev||!obj(data))throw Error('Invalid Dropbox data');
  return {data,rev};
}
async function write(env,p,data,rev){
  const r=await fetch('https://content.dropboxapi.com/2/files/upload',{method:'POST',headers:{authorization:'Bearer '+await accessToken(env),'content-type':'application/octet-stream','dropbox-api-arg':arg({path:p,mode:rev?{'.tag':'update',update:rev}:'add',strict_conflict:true,autorename:false,mute:true})},body:JSON.stringify(data,null,2)});
  if(!r.ok)throw Error('Dropbox write conflict or failure ('+r.status+'). Refresh and retry.');
}
async function hash(v){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)));return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');}
async function source(kind,key,title,payload,legacy=null){return {id:kind+':'+await hash(key),kind,key,title,payload,revision:await hash(payload),legacy};}
async function sources(env,h){
  const n=(await read(env,folder(h)+'site-notes.json',{notes:{}})).data;
  if(!obj(n.notes))throw Error('Invalid notes file');
  const out=[];
  for(const [k,v] of Object.entries(n.notes)){
    if(!k.startsWith(h+'/')||!obj(v)||typeof v.text!=='string'||!v.text.trim())continue;
    out.push(await source('note',k,String(v.title||k),{text:v.text,title:String(v.title||k),updated:String(v.updated||'')},v.submitted?.updated===v.updated?v.submitted:null));
  }
  if(h==='cardopoli.com'){
    const p=(await read(env,folder(h)+'portfolio-picks.json',{jobs:{}})).data;
    if(!obj(p.jobs))throw Error('Invalid portfolio picks');
    for(const [k,v] of Object.entries(p.jobs)){
      if(!k.startsWith(ROOT)||!obj(v)||!['new','add','skip'].includes(v.choice))continue;
      const frames=Array.isArray(v.frames)?[...new Set(v.frames.filter(x=>typeof x==='string'&&x.startsWith(k+'/')&&!x.split('/').includes('..')))]:[];
      out.push(await source('portfolio',k,k.split('/').pop(),{choice:v.choice,site:String(v.site||''),frames}));
    }
  }
  return out;
}
function archive(t,event,extra={}){(t.history||=[]).push({event,at:now(),revision:t.revision,payload:t.payload,title:t.title,status:t.status,batch:t.batch||null,plan:t.plan||null,commit:t.commit||null,result:t.result||null,...extra});}
function reset(t,status='draft'){Object.assign(t,{status,batch:null,plan:null,approvedAt:null,commit:null,result:null});}
export function merge(reg,items){
  if(reg.version!==1||!obj(reg.tasks)||!obj(reg.batches))throw Error('Unsupported registry');
  const seen=new Set();
  for(const s of items){
    seen.add(s.id);let t=reg.tasks[s.id];const state=s.payload.choice==='skip'?'excluded':'draft';
    if(!t){
      t=reg.tasks[s.id]={id:s.id,kind:s.kind,key:s.key,title:s.title,payload:s.payload,revision:s.revision,status:state,history:[],batch:null};
      if(s.legacy&&typeof s.legacy.batch==='string'&&state==='draft'){
        const b=s.legacy.batch;t.status='prepared';t.batch=b;
        const batch=reg.batches[b]||={id:b,at:s.legacy.at||now(),items:[]};
        if(!batch.items.some(i=>i.id===t.id))batch.items.push({id:t.id,revision:t.revision});
      }
    }else if(t.revision!==s.revision||t.status==='withdrawn'){
      archive(t,'source changed');Object.assign(t,{title:s.title,payload:s.payload,revision:s.revision});reset(t,state);
    }
  }
  for(const t of Object.values(reg.tasks))if(['note','portfolio'].includes(t.kind)&&!seen.has(t.id)&&!terminal(t.status)){archive(t,'source withdrawn');reset(t,'withdrawn');}
  return reg;
}
async function load(env,h){
  const r=await read(env,path(h),blank());
  return {reg:merge(r.data,await sources(env,h)),rev:r.rev};
}
function find(reg,b){const t=reg.tasks[b.id];if(!t||t.revision!==b.revision)throw Error('Task changed. Refresh and review again.');return t;}
const nonempty=v=>typeof v==='string'&&v.trim();
export function act(reg,b,uuid=()=>crypto.randomUUID()){
  if(!obj(b))throw Error('Invalid request');
  if(b.action==='sync')return {};
  if(b.action==='prepare'){
    if(!Array.isArray(b.items)||!b.items.length||b.items.length>100)throw Error('Select tasks first');
    const ts=b.items.map(i=>find(reg,i));
    if(new Set(ts.map(t=>t.id)).size!==ts.length||ts.some(t=>t.status!=='draft'))throw Error('Only distinct inbox tasks can be prepared');
    const id=uuid();reg.batches[id]={id,at:now(),items:ts.map(t=>({id:t.id,revision:t.revision}))};
    for(const t of ts){t.status='prepared';t.batch=id;}
    return {batch:id};
  }
  if(b.action==='create'){
    if(!['development','media'].includes(b.kind)||!nonempty(b.title)||!nonempty(b.text))throw Error('Title and instructions required');
    const id=b.kind+':'+uuid();reg.tasks[id]={id,kind:b.kind,key:id,title:b.title.trim().slice(0,200),payload:{text:b.text.trim().slice(0,8000)},revision:uuid(),status:'draft',batch:null,history:[]};return {};
  }
  const t=find(reg,b);
  if(b.action==='review'&&t.status==='prepared'){
    if(!nonempty(b.result))throw Error('Reviewed plan required');
    t.plan=b.result.trim().slice(0,8000);t.status='reviewed';
  }else if(b.action==='approve'&&t.status==='reviewed'){t.status='approved';t.approvedAt=now();}
  else if(b.action==='complete'&&t.status==='approved'){
    if(!nonempty(b.result)||typeof b.commit!=='string'||!/^https:\/\/github\.com\/cardopoli\/[a-zA-Z0-9._-]+\/commit\/[a-f0-9]{40}$/i.test(b.commit))throw Error('Verified result and full GitHub commit URL required');
    t.result=b.result.trim().slice(0,8000);t.commit=b.commit;t.status='completed';t.completedAt=now();archive(t,'verified completion');
  }else if(b.action==='exclude'&&!terminal(t.status)){
    if(!nonempty(b.result))throw Error('Exclusion reason required');archive(t,'excluded',{reason:b.result.trim().slice(0,8000)});t.status='excluded';
  }else if(b.action==='reopen'&&['completed','excluded'].includes(t.status)){
    archive(t,'reopened');reset(t);
  }else if(b.action==='reset'&&['prepared','reviewed','approved'].includes(t.status)){
    archive(t,'returned to inbox');reset(t);
  }else throw Error('Invalid task transition');
  return {};
}
function handover(h,b){return 'Review prepared website tasks for '+h+'. Batch '+b+'. Read cardopoli/hugo-site-kit START-HERE.md, current handover and site docs/tasker.md. Read private Dropbox Back end/tasker-registry.json and current source files. Use only this batch and exact matching task revisions and active states. Check current main, propose a grouped plan and await explicit approval. No unselected photos or TIFF publication. Keep notes/picks intact. Verify and log each completed task separately; owner records review, approval and verified completion in Tasker.';}
export async function syncTasks(env,h){
  const {reg,rev}=await load(env,h);await write(env,path(h),reg,rev);return Object.values(reg.tasks);
}
const labels={draft:'Inbox',prepared:'Prepared for review',reviewed:'Reviewed',approved:'Approved',completed:'Completed',excluded:'Excluded',withdrawn:'Withdrawn'};
const kinds={note:'Page notes',portfolio:'Portfolio selections',media:'New media',development:'Development'};
function row(t){
  const p=t.payload;
  const detail=t.kind==='portfolio'?esc(p.choice+' | '+p.frames.length+' selections | '+p.frames.filter(f=>/\.tiff?$/i.test(f)).length+' TIFF excluded from publishing')+(p.site?' | '+esc(p.site):'')+'<details><summary>Files</summary><ul>'+p.frames.map(f=>'<li>'+esc(f.split('/').pop())+'</li>').join('')+'</ul></details>':'<p>'+esc(p.text||'')+'</p>';
  const btn=(a,l)=>'<button data-action="'+a+'">'+l+'</button>';
  return '<article data-id="'+esc(t.id)+'" data-revision="'+esc(t.revision)+'"><h3>'+esc(t.title)+'</h3><small>'+esc(labels[t.status])+(t.batch?' | '+esc(t.batch):'')+'</small>'+detail+(t.kind==='note'?'<a href="'+esc('https://'+t.key)+'">Open page</a>':'')+(t.plan?'<p>Plan: '+esc(t.plan)+'</p>':'')+(t.status==='completed'?'<p>'+esc(t.result)+'</p><a href="'+esc(t.commit)+'">Commit</a>':'')+'<div class="actions">'+(t.status==='draft'?'<label><input type="checkbox" class="pick"> Select</label>':'')+(t.status==='prepared'?btn('review','Record reviewed plan'):'')+(t.status==='reviewed'?btn('approve','Approve plan'):'')+(t.status==='approved'?btn('complete','Record verified completion'):'')+(['prepared','reviewed','approved'].includes(t.status)?btn('reset','Return to inbox'):'')+(!terminal(t.status)?btn('exclude','Exclude'):t.status!=='withdrawn'?btn('reopen','Reopen'):'')+'</div>'+(t.history?.length?'<details><summary>History ('+t.history.length+')</summary><pre>'+esc(JSON.stringify(t.history,null,2))+'</pre></details>':'')+'</article>';
}
export async function taskPage(request,env,url){
  if(!(await isOwner(request,env)))return new Response('<!doctype html><meta name="viewport" content="width=device-width"><p>Sign in to view your private tasks: <a href="/studio/links">Owner sign-in</a>, then return to Tasker.</p>',{status:403,headers:{...headers,'content-type':'text/html;charset=utf-8'}});
  const h=url.searchParams.get('site')||'cardopoli.com';if(!valid(h))return json({error:'Unknown website'},400);
  if(request.method==='POST'){
    if(request.headers.get('origin')!==url.origin)return json({error:'Invalid origin'},403);
    try{const b=await request.json(),{reg,rev}=await load(env,h),r=act(reg,b);await write(env,path(h),reg,rev);return json({ok:true,...r,prompt:r.batch?handover(h,r.batch):null});}catch(e){return json({error:String(e.message||e)},409);}
  }
  if(request.method!=='GET')return json({error:'Method'},405);
  let reg;try{({reg}=await load(env,h));}catch(e){return new Response('Could not read task sources. Nothing changed. '+e.message,{status:502,headers:{...headers,'content-type':'text/plain;charset=utf-8'}});}
  const all=Object.values(reg.tasks),tab=url.searchParams.get('tab')||'inbox',vis=all.filter(t=>tab==='history'?terminal(t.status):!terminal(t.status));
  const link=(v,l)=>'<a href="?site='+esc(h)+'&amp;tab='+v+'"'+(v===tab?' aria-current="page"':'')+'>'+l+'</a>';
  const batches=Object.values(reg.batches).reverse().map(b=>'<article><h3>Batch '+esc(b.id)+'</h3><small>'+esc(b.at)+'</small><ul>'+b.items.map(i=>{const t=reg.tasks[i.id];return '<li>'+esc(t?.title||i.id)+' - '+esc(t?.revision===i.revision&&t.batch===b.id?labels[t.status]:'Superseded / reassigned')+'</li>';}).join('')+'</ul><details><summary>AI handover</summary><textarea readonly>'+esc(handover(h,b.id))+'</textarea></details></article>').join('');
  const rows=Object.entries(kinds).map(([k,l])=>{const ts=vis.filter(t=>t.kind===k);return '<section><h2>'+l+' ('+ts.length+')</h2>'+ts.map(row).join('')+'</section>';}).join('');
  const html='<!doctype html><html lang="en-gb"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Tasker</title><link rel="stylesheet" href="/css/backend.css"><style>*{box-sizing:border-box}body{font:14px/1.5 var(--sans);margin:0;color:#111;background:#fcfcfc}header,main{max-width:860px;margin:auto;padding:26px 24px 0}main{padding:18px 24px 96px}h1{font:500 26px/1.2 var(--sans);margin:0}nav.tabs{gap:22px;margin-top:12px;border-bottom:1px solid #e6e6e6}nav.tabs a{font:500 11px/1.5 var(--mono);text-transform:uppercase;letter-spacing:.08em;padding:8px 0;text-decoration:none;color:#666;border-bottom:2px solid transparent}nav.tabs a[aria-current]{color:#111;border-color:#111}nav,.actions{display:flex;gap:12px;flex-wrap:wrap;align-items:center}article{border:1px solid #e6e6e6;border-radius:12px;background:#fff;padding:14px 16px;margin:8px 0}h3{margin:0 0 4px}p,pre{white-space:pre-wrap;overflow-wrap:anywhere}small{color:#555}a{color:inherit}button,input,textarea,select{font:inherit}button{border:1px solid #aaa;background:white;padding:8px 12px;border-radius:5px;cursor:pointer}textarea{width:100%;box-sizing:border-box;min-height:100px}input[type=text]{width:100%;box-sizing:border-box;padding:7px}section{margin:24px 0}h2{font-size:17px}li{overflow-wrap:anywhere}</style><body data-tool="tasker"><header><h1>Tasker - '+esc(h)+'</h1><nav class="tabs">'+link('inbox','Inbox ('+all.filter(t=>!terminal(t.status)).length+')')+link('batches','Batches')+link('history','History ('+all.filter(t=>terminal(t.status)).length+')')+'<a href="https://'+h+'/manage/">Overview</a><a href="https://'+h+'/manage/#workflow">Workflow</a>'+(h==='cardopoli.com'?'<a href="/studio/sheet">Contact sheet</a>':'')+'</nav></header><main><p>Preparation does not contact an AI or approve changes. Verify deployment before recording completion.</p><button id="sync">Sync queue</button><p id="msg" role="status"></p><section id="handover" hidden><textarea id="prompt" readonly></textarea><button id="copy">Copy handover</button> <a href="https://chatgpt.com/" target="_blank" rel="noopener">Open ChatGPT</a> <a href="">Refresh</a></section>'+(tab==='batches'?batches:tab==='history'?rows:'<button id="all">Select all drafts</button> <button id="prepare">Prepare AI batch</button><details><summary>Add development or media task</summary><select id="kind"><option value="development">Development</option><option value="media">New media</option></select><input id="title" type="text" placeholder="Title"><textarea id="text" placeholder="Instructions"></textarea><button id="create">Save task</button></details>'+rows)+'</main><script>const q=s=>document.querySelector(s),msg=q("#msg");let busy=false;async function send(b){if(busy)return;busy=true;try{const r=await fetch(location.href,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}),d=await r.json();if(!r.ok)throw Error(d.error);if(d.prompt){q("#prompt").value=d.prompt;q("#handover").hidden=false;msg.textContent="Batch prepared. Copy handover, then refresh.";document.querySelectorAll("button:not(#copy)").forEach(x=>x.disabled=true)}else location.reload()}catch(e){msg.textContent=e.message}finally{busy=false}}const picks=()=>Array.from(document.querySelectorAll(".pick"));q("#sync").onclick=()=>send({action:"sync"});q("#all")?.addEventListener("click",()=>{const v=picks().some(x=>!x.checked);picks().forEach(x=>x.checked=v)});q("#prepare")?.addEventListener("click",()=>send({action:"prepare",items:picks().filter(x=>x.checked).map(x=>({id:x.closest("article").dataset.id,revision:x.closest("article").dataset.revision}))}));q("#create")?.addEventListener("click",()=>send({action:"create",kind:q("#kind").value,title:q("#title").value,text:q("#text").value}));q("#copy").onclick=async()=>{try{await navigator.clipboard.writeText(q("#prompt").value);msg.textContent="Copied."}catch{q("#prompt").select();msg.textContent="Copy selected text."}};document.addEventListener("click",e=>{const b=e.target.closest("[data-action]");if(!b)return;const t=b.closest("article"),action=b.dataset.action,job={action,id:t.dataset.id,revision:t.dataset.revision};if(["review","exclude","complete"].includes(action)){job.result=prompt(action==="review"?"Paste reviewed plan":action==="exclude"?"Reason for exclusion":"Verified deployment and result");if(!job.result)return}if(action==="complete"){job.commit=prompt("Full GitHub commit URL");if(!job.commit||!confirm("Confirm deployment and task result verified?"))return}if(action==="approve"&&!confirm("Approve this exact reviewed plan?"))return;send(job)});</script></body></html>';
  return new Response(html,{headers:{...headers,'content-type':'text/html;charset=utf-8'}});
}
