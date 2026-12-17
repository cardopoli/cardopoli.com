// Shared Hugo Dropbox Tasker pilot. JSON notes remain authoritative.
import { isOwner } from './owner.js';
import { accessToken } from './inbox.js';
import { projectPayload,validProjectId } from './project-picks.mjs';
export const sites=Object.freeze({'cardopoli.com':'Cardopoli.com','enricopolicardo.com':'enricopolicardo.com','thiswastomorrow.co.uk':'thiswastomorrow.co.uk','desirelineseditions.co.uk':'desirelineseditions.co.uk'});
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
export async function read(env,p,fallback){
  const r=await fetch('https://content.dropboxapi.com/2/files/download',{method:'POST',headers:{authorization:'Bearer '+await accessToken(env),'dropbox-api-arg':arg({path:p})}});
  if(r.status===409){const e=await r.json();if(e.error?.['.tag']==='path'&&e.error.path?.['.tag']==='not_found')return {data:fallback,rev:null};}
  if(!r.ok)throw Error('Dropbox read failed ('+r.status+')');
  const rev=JSON.parse(r.headers.get('dropbox-api-result')||'{}').rev,data=await r.json();
  if(!rev||!obj(data))throw Error('Invalid Dropbox data');
  return {data,rev};
}
export async function write(env,p,data,rev){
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
      if(!k.startsWith('/')||k.length>2000||/[\x00-\x1f\\]/.test(k)||k.split('/').slice(1).some(s=>!s||s==='.'||s==='..')||!obj(v)||!['new','add','skip'].includes(v.choice))continue;
      const frames=Array.isArray(v.frames)?[...new Set(v.frames.filter(x=>typeof x==='string'&&x.startsWith(k+'/')&&!x.split('/').includes('..')))]:[];
      out.push(await source('portfolio',k,k.split('/').pop(),{choice:v.choice,site:String(v.site||''),frames}));
    }
    const projects=(await read(env,folder(h)+'project-picks.json',{projects:{}})).data;
    if(!obj(projects.projects))throw Error('Invalid project picks');
    for(const [id,v] of Object.entries(projects.projects)){
      if(!validProjectId(id))throw Error('Invalid project ID');
      const payload=projectPayload(v);
      out.push(await source('portfolio','project:'+id,payload.title,payload));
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
  if(b.action==='record-results'){
    if(!Array.isArray(b.items)||!b.items.length||b.items.length>100||b.confirmed!=='yes')throw Error('Select verified results and confirm prior approval');
    if(new Set(b.items.map(i=>i.id)).size!==b.items.length)throw Error('Duplicate tasks');
    for(const i of b.items){const t=find(reg,i);if(!batchActive(t)||t.batch!==i.batch||!reg.batches[i.batch]?.items.some(x=>x.id===i.id&&x.revision===i.revision))throw Error('Task no longer matches its active batch');if(!nonempty(i.result)||typeof i.commit!=='string'||!/^https:\/\/github\.com\/cardopoli\/[a-zA-Z0-9._-]+\/commit\/[a-f0-9]{40}$/i.test(i.commit))throw Error('Each result needs evidence and a full commit URL');}
    for(const i of b.items)act(reg,{...i,action:'reconcile',confirmed:'yes'},uuid);
    return {closed:b.items.length};
  }
  const t=find(reg,b);
  if(b.action==='review'&&t.status==='prepared'){
    if(!nonempty(b.result))throw Error('Reviewed plan required');
    t.plan=b.result.trim().slice(0,8000);t.status='reviewed';
  }else if(b.action==='approve'&&t.status==='reviewed'){t.status='approved';t.approvedAt=now();}
  else if((b.action==='complete'&&t.status==='approved')||(b.action==='reconcile'&&['prepared','reviewed','approved'].includes(t.status))){
    if(!nonempty(b.result)||typeof b.commit!=='string'||!/^https:\/\/github\.com\/cardopoli\/[a-zA-Z0-9._-]+\/commit\/[a-f0-9]{40}$/i.test(b.commit))throw Error('Verified result and full GitHub commit URL required');
    if(b.action==='reconcile'){if(b.confirmed!=='yes')throw Error('Confirm prior approval and verified result');archive(t,'owner reconciled previously completed work');}t.result=b.result.trim().slice(0,8000);t.commit=b.commit;t.status='completed';t.completedAt=now();archive(t,'verified completion');
  }else if(b.action==='exclude'&&!terminal(t.status)){
    if(!nonempty(b.result))throw Error('Exclusion reason required');archive(t,'excluded',{reason:b.result.trim().slice(0,8000)});t.status='excluded';
  }else if(b.action==='reopen'&&['completed','excluded'].includes(t.status)){
    archive(t,'reopened');reset(t);
  }else if(b.action==='reset'&&['prepared','reviewed','approved'].includes(t.status)){
    archive(t,'returned to inbox');reset(t);
  }else throw Error('Invalid task transition');
  return {};
}
function handover(h,b){return 'Review prepared website tasks for '+h+'. Batch '+b+'. Read cardopoli/hugo-site-kit START-HERE.md, current handover and site docs/tasker.md. Read private Dropbox Back end/tasker-registry.json and current source files. Use only this batch and exact matching task revisions and active states. Check current main, propose a grouped plan and await explicit approval. No unselected photos or TIFF publication. Keep notes/picks intact. Verify and log each completed task separately; owner records review, approval and verified completion in Tasker. For previously completed work, owner may reconcile with verified commit and result. After approved work, provide a JSON results receipt for Tasker Import verified results: {items:[{id,revision,batch,commit,result}]}. Include only actually verified completed tasks; no pending tasks. Owner confirms prior approval and verification once for the receipt.';}
export async function syncTasks(env,h){
  const {reg,rev}=await load(env,h);await write(env,path(h),reg,rev);return Object.values(reg.tasks);
}
const labels = {
  draft: 'New', prepared: 'Waiting for a plan', reviewed: 'Ready to approve',
  approved: 'Approved · verify when done', completed: 'Completed', excluded: 'Excluded', withdrawn: 'Withdrawn',
};
const kinds = { note: 'Page note', portfolio: 'Photo selection', media: 'New media', development: 'Development' };
const batchActive = t => t && !terminal(t.status) && t.status !== 'draft';
const button = (action, label, primary = false) =>
  '<button type="button" data-action="' + action + '"' + (primary ? ' class="primary"' : '') + '>' + label + '</button>';

function row(t) {
  const p = t.payload;
  const detail = t.kind === 'portfolio'
    ? '<p>' + esc(({new:'New project',add:'Add to project',skip:'Skip'})[p.choice] || p.choice)
      + ' · ' + p.frames.length + ' selected · ' + p.frames.filter(f => /\\.tiff?$/i.test(f)).length
      + ' TIFF excluded from publishing' + (p.site ? ' · ' + esc(p.site) : '') + '</p>'
      + '<ul>' + p.frames.map(f => '<li>' + esc(t.key.startsWith('project:')?f:f.split('/').pop()) + '</li>').join('') + '</ul>'
    : '<p>' + esc(p.text || '') + '</p>';
  const classification=p.metadata?'<p><strong>Post details</strong></p><pre>'+esc(JSON.stringify(p.metadata,null,2))+'</pre>':'';
  const next = {
    prepared: button('review', 'Save reviewed plan', true),
    reviewed: button('approve', 'Approve this task', true),
    approved: button('complete', 'Log verified completion', true),
  }[t.status] || '';
  const more = (batchActive(t) ? button('reset', 'Return to Inbox') : '')
    + (!terminal(t.status) ? button('exclude', 'Exclude task') : t.status !== 'withdrawn' ? button('reopen', 'Reopen task') : '');
  const title = '<span class="task-title">' + esc(t.title) + '</span>';
  return '<article class="task" data-id="' + esc(t.id) + '" data-revision="' + esc(t.revision) + '">'
    + '<div class="task-head">' + (t.status === 'draft' ? '<label><input type="checkbox" class="pick"> ' + title + '</label>' : '<h3>' + title + '</h3>')
    + '<span class="meta">' + esc(kinds[t.kind]) + (t.status !== 'draft' ? ' · ' + esc(labels[t.status]) : '') + '</span></div>'
    + (t.status === 'draft' && p.text ? '<p class="excerpt">' + esc(p.text) + '</p>' : '')
    + (t.plan && batchActive(t) ? '<div class="plan"><strong>Reviewed plan</strong><p>' + esc(t.plan) + '</p></div>' : '')
    + (t.status === 'completed' ? '<p>' + esc(t.result) + '</p><a href="' + esc(t.commit) + '">View commit</a>' : '')
    + next
    + '<details class="task-details"><summary>Task details</summary>' + detail + classification
    + (t.kind === 'note' ? '<a href="' + esc('https://' + t.key) + '">Open page</a>' : '')
    + (t.plan && !batchActive(t) ? '<p>' + esc(t.plan) + '</p>' : '')
    + (batchActive(t) ? '<div class="actions">'+button('reconcile','Close previously completed work')+'</div>' : '')
    + (more ? '<div class="actions">' + more + '</div>' : '')
    + (t.history?.length ? '<details><summary>Revision history (' + t.history.length + ')</summary><pre>'
      + esc(JSON.stringify(t.history,null,2)) + '</pre></details>' : '')
    + '</details></article>';
}

function batchCard(reg, h, b, open) {
  const items = b.items.map(i => ({ task: reg.tasks[i.id], item: i }));
  const matches = ({task,item}) => task?.revision === item.revision && task.batch === b.id;
  const live = items.filter(x => matches(x) && batchActive(x.task));
  const title = items[0]?.task?.title || 'Task batch';
  const date = new Date(b.at);
  const when = Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-GB', {dateStyle:'medium',timeStyle:'short',timeZone:'Europe/London'}).format(date);
  return '<details class="batch"' + (open ? ' open' : '') + '><summary><strong>' + esc(title)
    + (items.length > 1 ? ' + ' + (items.length - 1) + ' more' : '') + '</strong><span class="meta">'
    + live.length + ' open · ' + esc(when) + '</span></summary><div class="batch-body">'
    + (live.some(x => x.task.status === 'prepared') ? '<div class="handover"><p>Copy the brief into ChatGPT. Save the proposed plan against each task below.</p>'
      + '<button class="primary" type="button" data-copy>Copy brief</button> <a href="https://chatgpt.com/" target="_blank" rel="noopener">Open ChatGPT ↗</a></div>' : '')
    + live.map(x => row(x.task)).join('')
    + '<details class="task-details"><summary>Batch details</summary><p>Batch ID ' + esc(b.id) + '</p>'
    + '<ul>' + items.map(x => '<li>' + esc(x.task?.title || x.item.id) + ' · '
      + esc(matches(x) ? labels[x.task.status] : 'Superseded or reassigned') + '</li>').join('') + '</ul>'
    + '<label>ChatGPT brief<textarea readonly data-brief>' + esc(handover(h,b.id)) + '</textarea></label>'
    + '<button type="button" data-copy>Copy brief</button></details></div></details>';
}

export function renderTasker(reg, h, params) {
  const all = Object.values(reg.tasks);
  const drafts = all.filter(t => t.status === 'draft');
  const done = all.filter(t => terminal(t.status)).reverse();
  const batches = Object.values(reg.batches).reverse();
  const active = batches.filter(b => b.items.some(i => {
    const t = reg.tasks[i.id];
    return t?.revision === i.revision && t.batch === b.id && batchActive(t);
  }));
  const inactive = batches.filter(b => !active.includes(b));
  const requested = params.get('tab');
  const tab = requested === 'batches' || requested === 'history' ? requested : 'inbox';
  const link = (id, name, count) => '<a href="?site=' + esc(h) + '&amp;tab=' + id + '"'
    + (tab === id ? ' aria-current="page"' : '') + '>' + name + ' <span>' + count + '</span></a>';
  const empty = text => '<p class="empty">' + text + '</p>';
  const inbox = '<div class="intro"><div><h2>Inbox</h2><p>Choose what you want to work on together.</p></div>'
    + '<button type="button" data-action="create">Add task</button></div>'
    + (drafts.length ? '<div class="toolbar"><label><input type="checkbox" id="select-all"> Select all</label>'
      + '<button class="primary" type="button" id="prepare" disabled>Prepare for review</button></div>'
      + drafts.map(row).join('') : empty('You’re all caught up. Page notes and photo selections will appear here.'));
  return '<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<meta name="robots" content="noindex,nofollow"><title>Tasker · ' + esc(h) + '</title>'
    + '<link rel="stylesheet" href="/css/backend.css"><link rel="stylesheet" href="/css/tasker.css"><script src="/js/tasker.js?v=3" defer></script></head>'
    + '<body data-tool="tasker"><header class="tasker-header"><h1>Tasker <span>' + esc(h) + '</span></h1>'
    + '<nav class="tasker-tabs" aria-label="Task views">' + link('inbox','Inbox',drafts.length)
    + link('batches','In progress',all.filter(batchActive).length) + link('history','History',done.length)
    + '</nav></header><main class="tasker-main"><p id="tasker-status" role="status" class="status"></p>'
    + (tab === 'inbox' ? inbox : tab === 'batches'
      ? '<div class="intro"><div><h2>In progress</h2><p>Review and approve new work. For work already implemented and verified, use Close previously completed work under Task details.</p></div></div>'
        + (active.length ? active.map((b,i) => batchCard(reg,h,b,params.has('batch') ? b.id === params.get('batch') : i === 0)).join('')
          : empty('Nothing in progress. Prepare a batch from your Inbox to get started.'))
      : '<div class="intro"><div><h2>History</h2><p>Completed, excluded and withdrawn tasks.</p></div></div>'
        + (done.length ? done.map(row).join('') : empty('Closed tasks will appear here.'))
        + (inactive.length ? '<details class="past"><summary>Past batches</summary>' + inactive.map(b => batchCard(reg,h,b,false)).join('') + '</details>' : ''))
    + '<details class="utilities"><summary>Tasker tools</summary><div class="actions"><button type="button" id="sync">Sync Dropbox queue</button>'
    + '<a href="https://' + h + '/manage/">Overview</a><a href="https://' + h + '/manage/#workflow">Workflow guide</a>'
    + (h === 'cardopoli.com' ? '<a href="/studio/sheet">Contact sheet</a>' : '')
    + button('record-results','Import verified results') + '</div></details>'
    + '<dialog id="tasker-dialog" aria-labelledby="dialog-title"><form id="tasker-form">'
    + '<h2 id="dialog-title"></h2><div id="tasker-fields"></div><p id="tasker-error" role="alert"></p>'
    + '<div class="actions"><button type="button" id="cancel">Cancel</button><button class="primary" type="submit" id="save">Save</button></div>'
    + '</form></dialog></main></body></html>';
}
export async function taskPage(request,env,url,{authorised=false,scope=null,origin=url.origin}={}){
  if(!authorised&&!(await isOwner(request,env)))return new Response('<!doctype html><meta name="viewport" content="width=device-width"><p>Sign in to view your private tasks: <a href="/studio/links">Owner sign-in</a>, then return to Tasker.</p>',{status:403,headers:{...headers,'content-type':'text/html;charset=utf-8'}});
  const h=scope||url.searchParams.get('site')||'cardopoli.com';if(!valid(h))return json({error:'Unknown website'},400);
  if(request.method==='POST'){
    if(request.headers.get('origin')!==origin)return json({error:'Invalid origin'},403);
    try{const b=await request.json(),{reg,rev}=await load(env,h),r=act(reg,b);await write(env,path(h),reg,rev);return json({ok:true,...r,prompt:r.batch?handover(h,r.batch):null});}catch(e){return json({error:String(e.message||e)},409);}
  }
  if(request.method!=='GET')return json({error:'Method'},405);
  let reg;try{({reg}=await load(env,h));}catch(e){return new Response('Could not read task sources. Nothing changed. '+e.message,{status:502,headers:{...headers,'content-type':'text/plain;charset=utf-8'}});}
  return new Response(renderTasker(reg,h,url.searchParams),{headers:{...headers,'content-type':'text/html;charset=utf-8'}});
}
