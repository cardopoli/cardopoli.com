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
const site=node('input');site.placeholder='Existing post slug (e.g. bags)';site.value=state.site;site.setAttribute('aria-label','Existing post slug');
const search=node('input');search.type='search';search.placeholder='Search Dropbox';search.setAttribute('aria-label','Search Dropbox');
const searchBar=node('div',null,'pb-bar'), crumb=node('div',null,'pb-bar'), pins=node('div',null,'pb-bar'), status=node('p'), grid=node('div',null,'pb-grid'), more=btn('Load next 50',()=>open(current,query,true));
status.setAttribute('role','status');searchBar.append(search,btn('Search',()=>open('',search.value.trim())),btn('Clear',()=>{search.value='';open(current);}));
search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();open('',search.value.trim());}};
browse.append(node('h2','Dropbox'),pins,searchBar,crumb,status,grid,more);
const summary=node('p'), selected=node('ol',null,'pb-selected'), result=node('p'), submit=btn('Send project to Tasker',send), fresh=btn('Start a new project',()=>{if(submitting)return;if(state.frames.length&&!confirm('Start a new selection? Submitted tasks remain in Tasker.'))return;state={id:crypto.randomUUID(),title:'',choice:'new',site:'',frames:[],cover:''};title.value='';choice.value='new';site.value='';persist();draw();});
result.setAttribute('role','status');basket.append(node('h2','Project selection'),title,choice,site,summary,selected,submit,fresh,result);
function persist(){state.title=title.value;state.choice=choice.value;state.site=site.value;site.hidden=choice.value!=='add';if(!save(storage,state))result.textContent='Browser storage unavailable; keep this tab open.';}
for(const e of [title,choice,site])e.addEventListener('input',persist);
function link(action,path){return api+'?'+new URLSearchParams({do:action,p:path});}
function isImage(path){return /\.(jpe?g|png|gif|webp|avif)$/i.test(path);}
function toggle(p){if(submitting)return;const i=state.frames.indexOf(p);if(i>=0){state.frames.splice(i,1);if(state.cover===p)state.cover='';}else if(state.frames.length<500)state.frames.push(p);persist();draw();}
function swap(i,j){if(j<0||j>=state.frames.length||submitting)return;[state.frames[i],state.frames[j]]=[state.frames[j],state.frames[i]];persist();draw();}
function draw(){
  summary.textContent=state.frames.length+' selected from '+new Set(state.frames.map(p=>p.slice(0,p.lastIndexOf('/')))).size+' folders';
  selected.replaceChildren();for(const [i,p] of state.frames.entries()){const li=node('li');li.append(node('span',p));const actions=node('div',null,'pb-bar');actions.append(btn('↑',()=>swap(i,i-1)),btn('↓',()=>swap(i,i+1)),btn('Remove',()=>toggle(p)));if(isImage(p))actions.append(btn(state.cover===p?'Cover selected':'Make cover',()=>{state.cover=p;persist();draw();}));li.append(actions);selected.append(li);}
  grid.replaceChildren();for(const e of entries){const card=btn(e.folder?'Folder: '+e.name:e.name,()=>e.folder?open(e.path):toggle(e.path));card.className='pb-file';if(e.image&&!e.folder){const img=node('img');img.loading='lazy';img.alt='';img.src=link('thumb',e.path);card.prepend(img);}if(!e.folder){card.setAttribute('aria-pressed',String(state.frames.includes(e.path)));if(state.frames.includes(e.path))card.classList.add('picked');}grid.append(card);}
  more.hidden=!cursor;more.disabled=busy;submit.disabled=submitting||!state.frames.length;
}
function navigation(){crumb.replaceChildren(btn('Dropbox',()=>open('')));let path='';for(const part of current.split('/').filter(Boolean)){path+='/'+part;const p=path;crumb.append(btn(part,()=>open(p)));}const list=read(pinsKey,[]);pins.replaceChildren(btn('All Dropbox',()=>open('')),btn(list.includes(current)?'Unpin folder':'Pin folder',()=>{save(pinsKey,list.includes(current)?list.filter(x=>x!==current):[current,...list]);navigation();}));for(const p of list)pins.append(btn(p.split('/').pop()||'Dropbox root',()=>open(p)));}
async function open(p='',q='',append=false){const n=++generation;busy=true;if(!append){current=p;query=q;cursor=null;entries=[];}navigation();status.textContent='Loading…';draw();try{const params=new URLSearchParams({do:q?'search':'list',p});if(q)params.set('q',q);if(append&&cursor)params.set('cursor',cursor);const r=await fetch(api+'?'+params,{cache:'no-store'});const data=await r.json();if(!r.ok)throw Error(data.error);if(n!==generation)return;const seen=new Set(entries.map(e=>e.path));for(const e of data.entries||[])if(!seen.has(e.path)){entries.push(e);seen.add(e.path);}cursor=data.cursor;status.textContent=entries.length+' entries loaded';}catch(e){if(n===generation)status.textContent=e.message;}finally{if(n===generation){busy=false;draw();}}}
async function send(){if(submitting)return;persist();if(!state.title.trim()){result.textContent='Enter a project title.';title.focus();return;}if(state.choice==='add'&&!state.site.trim()){result.textContent='Enter the existing post slug.';site.focus();return;}submitting=true;draw();result.textContent='Saving selection and creating Tasker request…';try{const r=await fetch(endpoint+'?do=submit-project',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(state)});const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'Task creation failed');result.replaceChildren(document.createTextNode('Task saved: '+j.status+' · '));const a=node('a','Open Tasker');a.href='/studio/tasks?site=cardopoli.com';result.append(a); }catch(e){result.textContent=e.message;}finally{submitting=false;draw();}}
persist();open('');
})();