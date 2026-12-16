import {channel,launch,transferId,validateFrames} from './studio-transfer.mjs';
import {loadPostCatalog,coverPath} from './post-catalog.mjs';
import {fingerprint,prepareRequest,recoverConflict} from './project-identity.mjs';
(() => {
'use strict';
const root=document.getElementById('project-app');if(!root)return;
const api='/admin/dropbox-picker-api', endpoint='/studio/sheet';
const storage='cp-project-builder-v1', pinsKey='cp-dropbox-picker-favourites';
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(text,fn)=>{const b=node('button',text);b.type='button';b.addEventListener('click',fn);return b;};
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
function save(key,v){try{localStorage.setItem(key,JSON.stringify(v));return true;}catch{return false;}}
let state=read(storage,null)||{id:crypto.randomUUID(),title:'',choice:'new',site:'',frames:[],cover:''};
let current='',query='',cursor=null,entries=[],generation=0,busy=false,submitting=false;
const layout=node('div',null,'pb-layout'), browse=node('section',null,'pb-browser'), basket=node('section',null,'pb-basket');
layout.append(browse,basket);root.append(layout);
const title=node('input');title.placeholder='Project title';title.value=state.title;title.maxLength=200;title.setAttribute('aria-label','Project title');
const choice=node('select');for(const [v,t] of [['new','Create new post'],['add','Add to existing post']]){const o=node('option',t);o.value=v;choice.append(o);}choice.value=state.choice;
const site=node('input');site.type='hidden';site.value=state.site;
const destination=node('section',null,'pb-destination'),postSearch=node('input'),postResults=node('div',null,'pb-post-results'),postStatus=node('p',null,'pb-result'),chosen=node('div',null,'pb-post-chosen');
postSearch.type='search';postSearch.placeholder='Search title, client, category…';postSearch.setAttribute('aria-label','Search existing posts');
let catalogue=null,catalogueLoading=false;
const reload=btn('Refresh posts',()=>loadCatalogue(true));
destination.append(node('h2','Existing post'),chosen,postSearch,postStatus,postResults,reload);
function choosePost(p){if(submitting)return;site.value=p.slug;title.value=p.title;state.cover='';persist();renderPosts();draw();}
function renderPosts(){
 const p=catalogue?.find(x=>x.slug===site.value);chosen.replaceChildren();
 if(p){
   const editor=node('a','Open existing post in Editor ↗');
   editor.href='/admin/editor/?post='+encodeURIComponent(p.slug);
   editor.target='_blank';editor.rel='noopener';
   chosen.append(editor,node('strong',p.title),node('small',[p.client,p.projects.join(', '),p.draft?'Draft':'Published',p.photos+' photos'].filter(Boolean).join(' · ')),btn('Change post',()=>{if(submitting)return;site.value='';persist();renderPosts();postSearch.focus();}));}
 else if(site.value)chosen.append(node('small','Previous destination not verified. Select a matching post below.'));
 const q=postSearch.value.trim().toLowerCase();postResults.replaceChildren();
 if(!catalogue)return;
 const matching=catalogue.filter(p=>[p.title,p.slug,p.client,...p.projects,...p.tags].join(' ').toLowerCase().includes(q));
 postStatus.textContent=matching.length+' matching posts'+(matching.length>30?' · refine your search to see more':'');
 for(const p of matching.slice(0,30)){
  const b=btn('',()=>choosePost(p));b.className='pb-post-row';b.setAttribute('aria-pressed',String(site.value===p.slug));
  const preview=node('span',null,'pb-post-cover');const url=coverPath(p);
  if(url){const img=node('img');img.src=url;img.loading='lazy';img.alt='';img.onerror=()=>{img.remove();preview.textContent='—';};preview.append(img);}else preview.textContent=p.draft?'Draft':'Post';
  const label=node('span',null,'pb-post-label');label.append(node('strong',p.title),node('small',[p.client,p.projects.join(', '),p.draft?'Draft':'Published',p.photos+' photos'].filter(Boolean).join(' · ')));b.append(preview,label);postResults.append(b);
 }
}
async function loadCatalogue(force=false){if(catalogueLoading||catalogue&&!force)return;catalogueLoading=true;postStatus.textContent='Loading posts…';reload.disabled=true;try{catalogue=await loadPostCatalog(window.POSTS);renderPosts();}catch(e){catalogue=null;postResults.replaceChildren();postStatus.replaceChildren(document.createTextNode(e.message+' '));const a=node('a','Open Sveltia');a.href='/admin/';a.target='_blank';a.rel='noopener';postStatus.append(a);}finally{catalogueLoading=false;reload.disabled=false;}}
postSearch.addEventListener('input',renderPosts);
const meta=node('fieldset',null,'pb-meta');meta.append(node('legend','Post details'));
const client=node('input');client.placeholder='Client';client.setAttribute('aria-label','Client');
const tags=node('input');tags.placeholder='Tags, comma-separated';tags.setAttribute('aria-label','Tags');
const date=node('input');date.type='date';date.setAttribute('aria-label','Project date');
const instructions=node('textarea');instructions.placeholder='Optional instructions';instructions.maxLength=4000;instructions.setAttribute('aria-label','Optional instructions');
const home=node('input');home.type='checkbox';
const label=(text,input)=>{const l=node('label',null,'pb-meta-field');l.append(node('span',text),input);return l;};
const categories=["commissions","personal","ecom","still-life","people","creative-direction","motion"],disciplines=["photography","motion","creative-direction","graphic-design","brand-strategy","marketing-strategy","digital-marketing","web-design","website-management","consultation"];
function checks(title,values){const box=node('div',null,'pb-checklist');box.append(node('p',title));const controls=values.map(v=>{const input=node('input');input.type='checkbox';input.value=v;box.append(label(v.replace(/-/g,' '),input));return input;});return {box,controls};}
const cat=checks('Categories / type of work',categories),disc=checks('Disciplines (optional)',disciplines);
meta.append(label('Client',client),cat.box,disc.box,label('Tags',tags),label('Project date (optional)',date),label('Show on homepage when published',home),label('Instructions',instructions),node('small','New posts are always created as drafts. Publication requires separate approval.'));
function loadMetadata(){const m=state.metadata||{};client.value=m.client||'';tags.value=(m.tags||[]).join(', ');date.value=m.date||'';home.checked=m.home!==false;instructions.value=m.instructions||'';cat.controls.forEach(x=>x.checked=(m.projects||[]).includes(x.value));disc.controls.forEach(x=>x.checked=(m.discipline||[]).includes(x.value));}
loadMetadata();
const search=node('input');search.type='search';search.placeholder='Search media';search.setAttribute('aria-label','Search media');
const searchBar=node('div',null,'pb-bar pb-search'), crumb=node('div',null,'pb-bar pb-crumb'), pins=node('div',null,'pb-bar pb-pins'), status=node('p',null,'pb-status'), folders=node('div',null,'pb-folders'), grid=node('div',null,'pb-grid'), more=btn('Load more',()=>open(current,query,true));
const footer=node('div',null,'pb-footer');footer.append(status,more);more.className='pb-more';
status.setAttribute('role','status');searchBar.append(search,btn('Search',()=>open('',search.value.trim())),btn('Clear',()=>{search.value='';open(current);}));
search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();open('',search.value.trim());}};
browse.append(node('h2','Media Library · Dropbox'),pins,searchBar,crumb,folders,grid,footer);
const summary=node('p'), selected=node('ol',null,'pb-selected'), result=node('p'), submit=btn('Request new post',send), fresh=btn('Start a new project',()=>{if(submitting)return;if(state.frames.length&&!confirm('Start a new selection? Submitted tasks remain in Tasker.'))return;state={id:crypto.randomUUID(),title:'',choice:'new',site:'',frames:[],cover:''};title.value='';choice.value='new';site.value='';postSearch.value='';loadMetadata();persist();renderPosts();draw();});
const pairedId=transferId(location.hash);
if(pairedId){
  const review=channel(pairedId);
  const strip=node('div',null,'pb-grid');
  const info=node('p','Review the open composition separately from your saved selection.');
  info.setAttribute('role','status');
  const request=btn('Review Editor sequence',()=>{
    review.postMessage({type:'request-previews'});
    info.textContent='Confirm preview sharing in the Editor tab.';
  });
  const apply=btn('Send order to Editor',()=>{
    review.postMessage({type:'review-order',positions:order});
    info.textContent='Confirm this order in Editor. The first item sets the cover.';
  });
  apply.hidden=true;
  let preview=[],order=[];
  function arrange(){
    strip.replaceChildren();
    order.forEach((index,position)=>{
      const item=preview[index];
      const card=node('div');
      const label=node('strong',(position+1)+' · '+item.kind);
      const move=to=>{
        order.splice(to,0,order.splice(position,1)[0]);
        arrange();
        strip.children[to].querySelector('button')?.focus();
      };
      if(item.image){
        const img=node('img');
        img.alt=item.label||item.kind;
        img.src=item.image;
        img.referrerPolicy='no-referrer';
        img.style.cssText='display:block;width:100%;height:130px;object-fit:contain';
        img.draggable=true;
        img.ondragstart=e=>e.dataTransfer.setData('application/x-cp-review',String(index));
        card.ondragover=e=>{if(e.dataTransfer.types.includes('application/x-cp-review'))e.preventDefault();};
        card.ondrop=e=>{
          const raw=e.dataTransfer.getData('application/x-cp-review');
          const from=order.indexOf(Number(raw));
          if(!raw||from<0||from===position)return;
          e.preventDefault();
          order.splice(position,0,order.splice(from,1)[0]);
          arrange();
        };
        card.append(img);
      }
      card.append(label);
      if(position)card.append(btn('Earlier',()=>move(position-1)));
      if(position+1<order.length)card.append(btn('Later',()=>move(position+1)));
      strip.append(card);
    });
  }
  review.onmessage=({data})=>{
    if(data?.type==='review-status'){info.textContent=data.message;return;}
    if(data?.type!=='previews')return;
    preview=data.items;
    order=preview.map((_,i)=>i);
    info.textContent='Rearrange these previews. Your saved Contact Sheet selection stays separate.';
    apply.hidden=order.length<2;
    arrange();
  };
  const area=node('section');
  area.append(request,info,strip,apply);
  root.prepend(area);
}
const sendSelection=btn(pairedId?'Send selection back to Editor':'Compose in Editor',offer);
const transferStatus=node('p',null,'pb-result');
transferStatus.setAttribute('role','status');
let bridge=null;
function offer(){
  if(submitting)return;
  let frames;
  try{frames=validateFrames(state.frames);}catch(error){transferStatus.textContent=error.message;return;}
  if(!confirm('Send '+frames.length+' selected files in this order to '+(pairedId?'the original Editor tab':'a new Editor composition')+'? This is separate from Tasker. Nothing will be saved or published.'))return;
  const message={type:'offer',frames,title:choice.value==='new'?title.value:''};
  transferStatus.textContent='Waiting for Editor. Keep this tab open. If no tab opens, check pop-up permissions.';
  bridge?.close();
  const connect=port=>{
    bridge=port;
    port.onmessage=({data})=>{
      if(data?.type==='ready')port.postMessage(message);
      if(data?.type==='received')transferStatus.textContent='Selection ready. Switch to Editor to review and add the files.';
      if(data?.type==='added')transferStatus.textContent='Added to the unsaved composition. Your selection is still here.';
      if(data?.type==='cancelled')transferStatus.textContent='Transfer cancelled. Your selection is unchanged.';
    };
  };
  if(pairedId){
    connect(channel(pairedId));
    bridge.postMessage(message);
  }else launch('/admin/editor/',connect);
}
const approvalHint=node('small','Requests go to Tasker for review and approval. Nothing is published automatically.','pb-result');submit.className='pb-primary';fresh.className='pb-secondary';result.className='pb-result';result.setAttribute('role','status');basket.append(node('h2','Project selection'),title,choice,site,destination,meta,summary,selected,sendSelection,transferStatus,submit,approvalHint,fresh,result);
function persist(){if(submitting)return;state.title=title.value;state.choice=choice.value;state.site=site.value;destination.hidden=choice.value!=='add';title.readOnly=choice.value==='add';if(choice.value==='add'){state.cover='';loadCatalogue();}meta.hidden=choice.value!=='new';if(choice.value==='new')state.metadata={client:client.value.trim(),projects:cat.controls.filter(x=>x.checked).map(x=>x.value),discipline:disc.controls.filter(x=>x.checked).map(x=>x.value),tags:tags.value.split(',').map(x=>x.trim()).filter(Boolean),date:date.value,draft:true,home:home.checked,instructions:instructions.value};else delete state.metadata;prepareRequest(state,()=>crypto.randomUUID());if(!save(storage,state))result.textContent='Browser storage unavailable; keep this tab open.';}
for(const e of [title,choice,site,client,tags,date,home,instructions,...cat.controls,...disc.controls])e.addEventListener('input',()=>{persist();if(e===choice)renderPosts();draw();});
function link(action,path){return api+'?'+new URLSearchParams({do:action,p:path});}
function isImage(path){return /\.(jpe?g|png|gif|webp|avif)$/i.test(path);}
function toggle(p){if(submitting)return;const i=state.frames.indexOf(p);if(i>=0){state.frames.splice(i,1);if(state.cover===p)state.cover='';}else if(state.frames.length<500)state.frames.push(p);persist();draw();}
function swap(i,j){if(j<0||j>=state.frames.length||submitting)return;[state.frames[i],state.frames[j]]=[state.frames[j],state.frames[i]];persist();draw();}
function draw(){
  summary.textContent=state.frames.length+' selected from '+new Set(state.frames.map(p=>p.slice(0,p.lastIndexOf('/')))).size+' folders';
  selected.replaceChildren();for(const [i,p] of state.frames.entries()){const li=node('li');const label=node('div',null,'pb-selection-name');label.append(node('strong',p.split('/').pop()),node('small',p.slice(0,p.lastIndexOf('/'))||'Dropbox'));li.append(label);const actions=node('div',null,'pb-bar pb-selection-actions');actions.append(btn('↑',()=>swap(i,i-1)),btn('↓',()=>swap(i,i+1)),btn('Remove',()=>toggle(p)));if(state.choice==='new'&&isImage(p))actions.append(btn(state.cover===p?'Cover selected':'Make cover',()=>{if(submitting)return;state.cover=p;persist();draw();}));li.append(actions);selected.append(li);}
  // Reuse existing thumbnail nodes while paging or selecting; no repeated image reloads.
  const sorted=[...entries].sort((a,b)=>Number(b.folder)-Number(a.folder)||a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'}));
  const wanted=new Set(sorted.map(e=>e.path));
  for(const parent of [folders,grid])for(const child of [...parent.children])if(!wanted.has(child.dataset.path))child.remove();
  const existing=new Map([...folders.children,...grid.children].map(c=>[c.dataset.path,c]));
  for(const e of sorted){
    let card=existing.get(e.path);
    if(!card){
      card=btn('',()=>e.folder?open(e.path):toggle(e.path));card.dataset.path=e.path;
      card.className=e.folder?'pb-folder':'pb-file';card.title=e.path;
      if(e.folder){const icon=node('span',null,'pb-folder-icon');icon.setAttribute('aria-hidden','true');card.append(icon);}
      else{const preview=node('span',null,'pb-preview');if(e.image){const img=node('img');img.loading='lazy';img.decoding='async';img.alt='';img.src=link('thumb',e.path);img.addEventListener('error',()=>{img.remove();preview.textContent='Image unavailable';},{once:true});preview.append(img);}else{preview.append(node('span',e.name.split('.').pop().toUpperCase(),'pb-type'));}card.append(preview);}
      card.append(node('span',e.name,'pb-filename'));
      if(!e.folder)card.append(node('span','✓','pb-check'));
    }
    if(!e.folder){const on=state.frames.includes(e.path);card.setAttribute('aria-pressed',String(on));card.classList.toggle('picked',on);}
    (e.folder?folders:grid).append(card);
  }
  folders.hidden=!folders.children.length;grid.hidden=!grid.children.length;
  more.hidden=!cursor;more.disabled=busy;more.textContent=busy?'Loading…':'Load more';footer.classList.toggle('loading',busy);browse.setAttribute('aria-busy',String(busy));const sent=state.sentFingerprint===fingerprint(state);sendSelection.disabled=submitting||!state.frames.length;submit.disabled=submitting||sent||!state.frames.length;submit.textContent=submitting?'Submitting request…':sent?'Request submitted':state.choice==='add'?'Request additions':'Request new post';for(const e of [title,choice,client,tags,date,home,instructions,...cat.controls,...disc.controls])e.disabled=submitting;fresh.disabled=submitting;
}
function navigation(){crumb.replaceChildren(btn('Dropbox',()=>open('')));let path='';for(const part of current.split('/').filter(Boolean)){path+='/'+part;const p=path;crumb.append(btn(part,()=>open(p)));}const list=read(pinsKey,[]);pins.replaceChildren(btn('All media',()=>open('')),btn(list.includes(current)?'Unpin folder':'Pin folder',()=>{save(pinsKey,list.includes(current)?list.filter(x=>x!==current):[current,...list]);navigation();}));for(const p of list)pins.append(btn(p.split('/').pop()||'Dropbox root',()=>open(p)));}
async function open(p='',q='',append=false){const n=++generation;busy=true;if(!append){current=p;query=q;cursor=null;entries=[];}navigation();status.textContent=append?'Loading more files…':'Opening folder…';draw();try{const params=new URLSearchParams({do:q?'search':'list',p});if(q)params.set('q',q);if(append&&cursor)params.set('cursor',cursor);const r=await fetch(api+'?'+params,{cache:'no-store'});const data=await r.json();if(!r.ok)throw Error(data.error);if(n!==generation)return;const seen=new Set(entries.map(e=>e.path));for(const e of data.entries||[])if(!seen.has(e.path)){entries.push(e);seen.add(e.path);}cursor=data.cursor;const nf=entries.filter(e=>e.folder).length,ni=entries.length-nf;status.textContent=[nf?nf+' folder'+(nf===1?'':'s'):'',ni?ni+' file'+(ni===1?'':'s'):''].filter(Boolean).join(' · ')||(cursor?'No supported files on this page':'Empty folder');if(cursor)status.textContent+=' · More available';}catch(e){if(n===generation){status.textContent=e.message;const retry=btn('Retry',()=>open(p,q,append));retry.className='pb-retry';status.append(' ',retry);}}finally{if(n===generation){busy=false;draw();}}}
async function send(){if(submitting)return;persist();if(state.sentFingerprint===fingerprint(state))return;if(state.choice==='new'&&!state.title.trim()){result.textContent='Enter a post title.';title.focus();return;}if(state.choice==='add'&&!catalogue?.some(p=>p.slug===state.site)){result.textContent='Select an existing post from the catalogue.';postSearch.focus();return;}if(state.choice==='new'&&!state.metadata.projects.length){result.textContent='Choose at least one category.';cat.controls[0].focus();return;}submitting=true;draw();const adding=state.choice==='add';result.textContent=adding?'Requesting additions…':'Requesting new post…';try{const r=await fetch(endpoint+'?do=submit-project',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(state)});const j=await r.json();if(r.status===409&&(j.code==='project_id_conflict'||j.error==='This project was already submitted. Start a new project to change the selection.')){result.replaceChildren(document.createTextNode('This selection uses an earlier request ID. Your photographs and details are safe. '));result.append(btn('Submit this selection as a new request',()=>{if(submitting)return;recoverConflict(state,()=>crypto.randomUUID());save(storage,state);send();}));return;}if(!r.ok||!j.ok)throw Error(j.error||'Task creation failed');state.sentFingerprint=fingerprint(state);state.sentTask=j.taskId;save(storage,state);result.replaceChildren(document.createTextNode((adding?'Additions requested.':'New post requested.')+' Saved for review. · '));const a=node('a','Open Tasker');a.href='/studio/tasks?site=cardopoli.com';result.append(a); }catch(e){result.textContent=e.message;}finally{submitting=false;draw();}}
persist();if(state.sentFingerprint===fingerprint(state)){result.textContent='This selection has already been submitted. Change the selection or start a new project to make another request.';}open('');
})();