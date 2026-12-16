import {KEY,initial,apply} from './studio-sandbox-core.mjs';
const n=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
const b=(label,fn)=>{const e=n('button',label);e.type='button';e.onclick=fn;return e;};
let state=initial();try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s?.version===1)state=s;}catch{}
export function sandbox(section,main,refresh){
 const panel=n('section');panel.className='panel sandbox';panel.append(n('h2','Local test workspace'),n('p','Fictional test records only. Nothing is sent to Dropbox, GitHub or clients. Do not enter confidential information.'));
 const status=n('p');status.setAttribute('role','status');panel.append(status);
 function act(action){try{const next=apply(state,action);localStorage.setItem(KEY,JSON.stringify(next));state=next;refresh();}catch(e){status.textContent=e.message;}}
 function input(label,type='text',value=''){const l=n('label',label),i=n('input');i.type=type;i.value=value;l.append(i);panel.append(l);return i;}
 function select(label,options){const l=n('label',label),s=n('select');for(const [v,t] of options){const o=n('option',t);o.value=v;s.append(o);}l.append(s);panel.append(l);return s;}
 const id=()=>crypto.randomUUID();
 function row(name,actions=[]){const d=n('div');d.className='sandbox-row';d.append(n('span',name),...actions);panel.append(d);}
 if(section==='Clients'){
  const name=input('Test client');panel.append(b('Add client',()=>act({type:'client',id:id(),name:name.value})));
  for(const c of state.clients)row(c.name);
  if(state.clients.length){const client=select('Client',state.clients.map(c=>[c.id,c.name])),project=input('Test project');panel.append(b('Create project',()=>act({type:'project',id:id(),name:project.value,client:client.value})));}
  for(const p of state.projects)row(p.name+' · '+p.status,[b(p.status==='active'?'Archive':'Restore',()=>act({type:p.status==='active'?'archive-project':'restore-project',id:p.id}))]);
 }else if(section==='Tasker'){
  const title=input('Test task');panel.append(b('Add request',()=>act({type:'task',id:id(),name:title.value})));
  for(const t of state.tasks){const next={prepared:'reviewed',reviewed:'approved',approved:'completed'}[t.status];row(t.name+' · '+t.status,next?[b({reviewed:'Review',approved:'Approve',completed:'Complete'}[next],()=>act({type:'transition',id:t.id,status:next}))]:[]);}
 }else if(section==='Media'){
  const name=input('Test filename');panel.append(b('Add media reference',()=>act({type:'media',id:id(),name:name.value})));
  for(const m of state.media)row(m.name,[b(m.selected?'Selected':'Select',()=>act({type:'select',id:m.id}))]);
  panel.append(n('p',state.media.filter(m=>m.selected).length+' selected'));
  panel.append(b('Create test task from selection',()=>{const files=state.media.filter(m=>m.selected);if(!files.length){status.textContent='Select media first';return;}act({type:'task',id:id(),name:'Review '+files.map(m=>m.name).join(', ')});}));
 }else if(section==='Design'){
  const layout=select('Gallery layout',['overview','masonry','slide','carousel','1','2','3'].map(x=>[x,x])),bg=input('Background','color',state.design.background),ink=input('Text','color',state.design.ink);layout.value=state.design.layout;
  const preview=n('div','Cardopoli / project preview');preview.className='sandbox-design';preview.style.background=bg.value;preview.style.color=ink.value;
  const update=()=>{preview.style.background=bg.value;preview.style.color=ink.value;};bg.oninput=ink.oninput=update;panel.append(preview,b('Save test design',()=>act({type:'design',layout:layout.value,background:bg.value,ink:ink.value})));
 }else if(section==='Settings'){
  panel.append(n('p','Local fixture storage: '+state.clients.length+' clients, '+state.projects.length+' projects, '+state.tasks.length+' tasks, '+state.media.length+' media references.'));
  panel.append(b('Export test records',()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=n('a');a.href=url;a.download='studio-test-records.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}));
 }
 main.append(panel);
}
