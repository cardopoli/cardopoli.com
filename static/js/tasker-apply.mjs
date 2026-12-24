// Apply (24 Dec 2026): carry out an "add photos to a post" task without an assistant.
// 1. Enrico confirms (that is his approval). 2. The site copies the photos into Dropbox Photos/Portfolio.
// 3. The post's photo list and a SITE-KIT-LOG entry are saved to main in one commit, with his Sveltia sign-in
//    (the same way the Post Manager saves). 4. The page watches the live post until every photo is there.
// 5. He presses Record completion: the task goes through the usual review, approve and complete steps.
import {taskerFetch,requireOk,token} from './tasker-client.mjs';

const REPO='cardopoli/cardopoli.com', BRANCH='main', LOG='SITE-KIT-LOG.md';
const $=s=>document.querySelector(s);
const el=(tag,attrs={},text)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,v);if(text!=null)n.textContent=text;return n;};
const enc=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const dec=b=>new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g,'')),c=>c.charCodeAt(0)));

async function gh(path,opts={}){
  const t=token();if(!t)throw Error('Sign in to Sveltia first (it shares its sign-in with this page), then refresh.');
  const r=await fetch('https://api.github.com'+path,{cache:'no-store',...opts,headers:{Authorization:'Bearer '+t,Accept:'application/vnd.github+json',...(opts.body?{'content-type':'application/json'}:{})}});
  if(!r.ok){const j=await r.json().catch(()=>({}));const e=Error(j.message||('GitHub said '+r.status));e.status=r.status;throw e;}
  return r.json();
}
const file=async path=>dec((await gh('/repos/'+REPO+'/contents/'+encodeURI(path)+'?ref='+BRANCH)).content);

// photos already on the post: their original file name (without extension) appears in the post file
export function alreadyOn(text,frames){
  return frames.filter(f=>{const base=f.split('/').pop().replace(/\.[a-z]+$/i,'');return base.length>3&&text.includes(base.replace(/[^A-Za-z0-9._-]+/g,'-'))||text.includes(base);});
}

// add Portfolio/<name> entries to the post's one-line project_media list (the form every post uses)
export function addToPost(text,names){
  const m=text.match(/^project_media: (\[.*\])[ \t]*$/m);
  let items=[];
  if(!m&&/^project_media:/m.test(text))throw Error('This post\u2019s photo list is not in the usual form, so Apply cannot add to it safely.');
  if(m){try{items=JSON.parse(m[1]);}catch{throw Error('This post\u2019s photo list is not in the usual form, so Apply cannot add to it safely.');}}
  const have=new Set(items.map(i=>i.file)),add=names.map(n=>'Portfolio/'+n).filter(f=>!have.has(f));
  items=items.concat(add.map(f=>({file:f,url:'',title:''})));
  const line='project_media: '+JSON.stringify(items);
  if(m)return {text:text.slice(0,m.index)+line+text.slice(m.index+m[0].length),added:add.length};
  const end=text.indexOf('\n---',4);if(!text.startsWith('---\n')||end<0)throw Error('This post has no front matter.');
  return {text:text.slice(0,end)+'\n'+line+text.slice(end),added:add.length};
}

async function commit(site,names,task){
  for(let attempt=0;attempt<2;attempt++){
    const ref=await gh('/repos/'+REPO+'/git/ref/heads/'+BRANCH),head=ref.object.sha;
    const base=(await gh('/repos/'+REPO+'/git/commits/'+head)).tree.sha;
    const postPath='content/work/'+site+'/index.md';
    const post=addToPost(await file(postPath),names);
    if(!post.added)return {sha:head,already:true};
    const day=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/London'}).format(new Date());
    const log=(await file(LOG)).replace(/\s*$/,'\n')+'\n## '+day+' - Tasker Apply: '+post.added+' photo'+(post.added===1?'':'s')+' added to '+task.title+'\n\n'
      +'Task '+task.id+', revision '+task.revision+(task.batch?', batch '+task.batch:'')+'. Applied by Enrico from Tasker (his confirmation is the approval; no assistant). '
      +'Photos copied to Dropbox Photos/Portfolio as '+names[0]+(names.length>1?' to '+names[names.length-1]:'')+' (originals unchanged) and appended to '+postPath+' project_media. '
      +'Build and live check: recorded in Tasker when Enrico logs completion.\n';
    const blobs=await Promise.all([post.text,log].map(content=>gh('/repos/'+REPO+'/git/blobs',{method:'POST',body:JSON.stringify({content:enc(content),encoding:'base64'})})));
    const tree=await gh('/repos/'+REPO+'/git/trees',{method:'POST',body:JSON.stringify({base_tree:base,tree:[{path:postPath,mode:'100644',type:'blob',sha:blobs[0].sha},{path:LOG,mode:'100644',type:'blob',sha:blobs[1].sha}]})});
    const c=await gh('/repos/'+REPO+'/git/commits',{method:'POST',body:JSON.stringify({message:task.title+': add '+post.added+' selected photo'+(post.added===1?'':'s')+' (Tasker Apply, '+task.id.slice(10,16)+')',tree:tree.sha,parents:[head]})});
    try{await gh('/repos/'+REPO+'/git/refs/heads/'+BRANCH,{method:'PATCH',body:JSON.stringify({sha:c.sha,force:false})});return {sha:c.sha};}
    catch(e){if(e.status!==422||attempt)throw e;}   // main moved (someone saved meanwhile): read again and retry once
  }
}

async function live(site,names,show){
  const want=names.map(n=>n.replace(/\.[a-z]+$/i,'')),start=Date.now();
  while(Date.now()-start<15*60*1000){
    try{const html=await (await fetch('/work/'+site+'/?v='+Date.now(),{cache:'no-store'})).text();const got=want.filter(w=>html.includes(w)).length;
      if(got===want.length)return true;show('Waiting for the site to rebuild: '+got+' of '+want.length+' photos live ('+Math.round((Date.now()-start)/1000)+' s).');}
    catch{show('Waiting for the site to rebuild…');}
    await new Promise(r=>setTimeout(r,15000));
  }
  return false;
}

async function record(task,status,result,commitUrl){
  const step=async body=>{const r=await requireOk(await taskerFetch('view',{id:task.id,revision:task.revision,...body}));const j=await r.json();if(j.error)throw Error(j.error);};
  if(status==='prepared')await step({action:'review',result:'Tasker Apply: '+result});
  if(status!=='approved')await step({action:'approve'});
  await step({action:'complete',result,commit:commitUrl});
}

function dialog(){
  let d=$('#apply-dialog');if(d)return d;
  d=el('dialog',{id:'apply-dialog','aria-labelledby':'apply-title'});
  d.innerHTML='<h2 id="apply-title"></h2><div id="apply-body"></div><p id="apply-status" role="status"></p><p class="apply-error" id="apply-error" role="alert"></p><div class="actions"><button type="button" id="apply-go" class="primary"></button><button type="button" id="apply-close">Close</button></div>';
  document.body.append(d);return d;
}

function start(row,data){
  const status=Object.entries({prepared:'Waiting for a plan',reviewed:'Ready to approve',approved:'Approved'}).find(([,l])=>row.querySelector('.meta')?.textContent.includes(l))?.[0];
  const batchId=(row.closest('.batch')?.querySelector('.batch-body > .task-details p')?.textContent.match(/[0-9a-f-]{36}/)||[])[0]||'';
  const task={id:row.dataset.id,revision:row.dataset.revision,title:data.title,batch:batchId};
  const d=dialog(),go=$('#apply-go'),say=t=>{$('#apply-status').textContent=t},fail=t=>{$('#apply-error').textContent=t;go.disabled=false;busy=false};
  let busy=false,phase='confirm',result='',commitUrl='';
  $('#apply-title').textContent='Add '+data.frames.length+' photo'+(data.frames.length===1?'':'s')+' to '+data.title+'?';
  $('#apply-body').innerHTML='';
  $('#apply-body').append(el('p',{},'They go on the live post /work/'+data.site+'/ after the photos already there. Pressing Apply is your approval of this task. Originals stay where they are; nothing is written in your voice.'));
  const ul=el('ul',{class:'apply-list'});data.frames.forEach(f=>ul.append(el('li',{},f.split('/').pop())));$('#apply-body').append(ul);
  say('Checking the post for photos already there…');$('#apply-error').textContent='';go.textContent='Apply';go.disabled=true;go.hidden=false;
  let todo=data.frames;
  file('content/work/'+data.site+'/index.md').then(text=>{
    const dup=new Set(alreadyOn(text,data.frames));todo=data.frames.filter(f=>!dup.has(f));
    [...ul.children].forEach((li,i)=>{if(dup.has(data.frames[i])){li.textContent+=' (already on the post, skipped)';li.style.opacity='.6';}});
    if(!todo.length){say('All of these are already on the post, so there is nothing to add. If this task was done earlier, close it with Close previously completed work and the commit that added them.');return;}
    $('#apply-title').textContent='Add '+todo.length+' photo'+(todo.length===1?'':'s')+' to '+data.title+'?';
    say(dup.size?dup.size+' already on the post will be skipped.':'');go.disabled=false;
  }).catch(e=>{say('');fail(e.status===404?'There is no post at /work/'+data.site+'/ on the site, so Apply cannot add to it.':e.message);go.disabled=true;});
  $('#apply-close').onclick=()=>{if(!busy)d.close();};
  d.oncancel=e=>{if(busy)e.preventDefault();};
  go.onclick=async()=>{
    if(busy)return;busy=true;go.disabled=true;$('#apply-error').textContent='';
    try{
      if(phase==='confirm'){
        if(!status)throw Error('Refresh the page: this task has moved on.');
        say('Copying the photos in Dropbox…');
        const r=await fetch('/studio/sheet?do=apply-copy',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({site:data.site,tag:task.id.slice(10,18),frames:todo})});
        const j=await r.json().catch(()=>({error:'The site did not answer. Check you are signed in to the Clients page.'}));
        if(!r.ok)throw Error(j.error+(j.tooBig?': '+j.tooBig.map(f=>f.split('/').pop()).join(', '):'')+(j.missing?': '+j.missing.map(f=>f.split('/').pop()).join(', '):''));
        say('Saving the post…');
        const c=await commit(data.site,j.files,task);
        commitUrl='https://github.com/'+REPO+'/commit/'+c.sha;
        say(c.already?'These photos were already on the post. Checking the live page…':'Saved. Waiting for the site to rebuild (usually 3 to 4 minutes)…');
        const ok=await live(data.site,j.files,say);
        if(!ok)throw Error('The photos are not live after 15 minutes. Check the build, then use Log verified completion by hand. Commit: '+commitUrl);
        result=j.files.length+' photo'+(j.files.length===1?'':'s')+' added to /work/'+data.site+'/ ('+j.files[0]+(j.files.length>1?' to '+j.files[j.files.length-1]:'')+'); all live on the page after the build';
        say('Live: all '+j.files.length+' photos are on /work/'+data.site+'/. Have a look, then record it.');
        phase='record';go.textContent='Record completion';busy=false;go.disabled=false;
        const a=el('a',{href:'/work/'+data.site+'/',target:'_blank',rel:'noopener'},'Open the post ↗');$('#apply-body').append(el('p'));$('#apply-body').lastChild.append(a);
      }else{
        say('Recording in Tasker…');
        await record(task,status,result,commitUrl);
        say('Done. The task is in History.');go.hidden=true;busy=false;setTimeout(()=>location.reload(),1200);
      }
    }catch(e){fail(e.message);}
  };
  d.showModal();go.focus();
}

if(typeof document!=='undefined'){
  const css=el('style');css.textContent='#apply-dialog{max-width:560px;width:calc(100% - 32px);border:1px solid currentColor;padding:20px}#apply-dialog h2{margin:0 0 12px;font-size:20px}.apply-list{max-height:220px;overflow:auto;font-size:13px;padding-left:18px}#apply-status{min-height:1.4em}.apply-error{color:#b00020}.apply-btn{margin:8px 0}#apply-dialog .actions{display:flex;gap:8px;flex-wrap:wrap}';
  document.head.append(css);
  for(const row of document.querySelectorAll('.task[data-apply]')){
    let data;try{data=JSON.parse(row.dataset.apply);}catch{continue;}
    if(!data||!/^[a-z0-9][a-z0-9-]{0,80}$/.test(data.site||'')||!Array.isArray(data.frames)||!data.frames.length)continue;
    const b=el('button',{type:'button',class:'primary apply-btn'},'Apply: add '+data.frames.length+' photo'+(data.frames.length===1?'':'s')+' to the post');
    b.onclick=()=>start(row,data);
    const head=row.querySelector('.task-head');if(head)head.after(b);else row.prepend(b);
  }
}
